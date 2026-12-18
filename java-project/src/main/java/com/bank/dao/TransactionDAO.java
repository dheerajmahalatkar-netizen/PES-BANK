package com.bank.dao;

import com.bank.model.Transaction;

import java.io.BufferedWriter;
import java.io.File;
import java.io.FileWriter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

public class TransactionDAO {

    public void insertTransaction(Connection conn, Transaction tx) throws SQLException {
        String sql = """
            INSERT INTO transactions(account_id, counterparty_account, counterparty_name, type, category,
                                     amount, balance_after, description, risk_score, flagged, step_up_verified, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, tx.getAccountId());
            ps.setString(2, tx.getCounterpartyAccount());
            ps.setString(3, tx.getCounterpartyName());
            ps.setString(4, tx.getType().name());
            ps.setString(5, tx.getCategory());
            ps.setDouble(6, Math.round(tx.getAmount() * 100.0) / 100.0);
            ps.setDouble(7, Math.round(tx.getBalanceAfter() * 100.0) / 100.0);
            ps.setString(8, tx.getDescription());
            ps.setInt(9, tx.getRiskScore());
            ps.setInt(10, tx.isFlagged() ? 1 : 0);
            ps.setInt(11, tx.isStepUpVerified() ? 1 : 0);
            ps.setString(12, tx.getCreatedAt().format(DatabaseManager.ISO_FMT));
            ps.executeUpdate();
        }
    }

    public List<Transaction> findByAccountId(int accountId) {
        String sql = "SELECT * FROM transactions WHERE account_id = ? ORDER BY created_at DESC, id DESC";
        List<Transaction> list = new ArrayList<>();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, accountId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) list.add(mapTx(rs));
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Error loading transactions", e);
        }
        return list;
    }

    public List<Transaction> findFiltered(int accountId, String keyword, String filterType,
                                          LocalDate startDate, LocalDate endDate) {
        StringBuilder sql = new StringBuilder("SELECT * FROM transactions WHERE account_id = ?");
        List<Object> params = new ArrayList<>();
        params.add(accountId);

        if (keyword != null && !keyword.isBlank()) {
            sql.append(" AND (LOWER(counterparty_name) LIKE ? OR LOWER(description) LIKE ? OR LOWER(category) LIKE ? OR counterparty_account LIKE ?)");
            String like = "%" + keyword.trim().toLowerCase() + "%";
            params.add(like);
            params.add(like);
            params.add(like);
            params.add(like);
        }

        if (filterType != null) {
            switch (filterType.toUpperCase()) {
                case "CREDIT" -> sql.append(" AND type = 'CREDIT'");
                case "DEBIT" -> sql.append(" AND type = 'DEBIT'");
                case "FLAGGED" -> sql.append(" AND flagged = 1");
                default -> {}
            }
        }

        if (startDate != null) {
            sql.append(" AND created_at >= ?");
            params.add(startDate.atStartOfDay().format(DatabaseManager.ISO_FMT));
        }

        if (endDate != null) {
            sql.append(" AND created_at <= ?");
            params.add(endDate.plusDays(1).atStartOfDay().format(DatabaseManager.ISO_FMT));
        }

        sql.append(" ORDER BY created_at DESC, id DESC");

        List<Transaction> list = new ArrayList<>();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql.toString())) {
            for (int i = 0; i < params.size(); i++) {
                ps.setObject(i + 1, params.get(i));
            }
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) list.add(mapTx(rs));
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Error filtering transactions", e);
        }
        return list;
    }

    public int countRecentOutgoingMinutes(int accountId, int minutes) {
        String cutoff = LocalDateTime.now().minusMinutes(minutes).format(DatabaseManager.ISO_FMT);
        String sql = "SELECT COUNT(*) FROM transactions WHERE account_id = ? AND type = 'DEBIT' AND created_at >= ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, accountId);
            ps.setString(2, cutoff);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) return rs.getInt(1);
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Error checking velocity", e);
        }
        return 0;
    }

    public List<Double> getOutgoingAmounts(int accountId) {
        String sql = "SELECT amount FROM transactions WHERE account_id = ? AND type = 'DEBIT'";
        List<Double> amounts = new ArrayList<>();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, accountId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) amounts.add(rs.getDouble(1));
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Error computing debit statistics", e);
        }
        return amounts;
    }

    public boolean hasPriorTransferToAccount(int accountId, String counterpartyAccount) {
        if (counterpartyAccount == null || counterpartyAccount.isBlank()) return false;
        String sql = "SELECT COUNT(*) FROM transactions WHERE account_id = ? AND counterparty_account = ? AND type = 'DEBIT'";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, accountId);
            ps.setString(2, counterpartyAccount.trim());
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) return rs.getInt(1) > 0;
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Error checking beneficiary history", e);
        }
        return false;
    }

    public double getTodayDebitTotal(int accountId) {
        String todayStart = LocalDate.now().atStartOfDay().format(DatabaseManager.ISO_FMT);
        String sql = "SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE account_id = ? AND type = 'DEBIT' AND created_at >= ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, accountId);
            ps.setString(2, todayStart);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) return rs.getDouble(1);
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Error calculating today debit total", e);
        }
        return 0.0;
    }

    public void exportToCsv(List<Transaction> transactions, File targetFile) throws IOException {
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
        try (BufferedWriter writer = new BufferedWriter(new FileWriter(targetFile, StandardCharsets.UTF_8))) {
            writer.write("ID,Timestamp,Type,Category,Counterparty,Account,Description,Amount,BalanceAfter,RiskScore,Flagged,StepUpVerified\n");
            for (Transaction tx : transactions) {
                writer.write(String.format("%d,%s,%s,%s,\"%s\",%s,\"%s\",%.2f,%.2f,%d,%s,%s%n",
                        tx.getId(),
                        tx.getCreatedAt().format(fmt),
                        tx.getType().name(),
                        tx.getCategory(),
                        tx.getCounterpartyName().replace("\"", "\"\""),
                        tx.getCounterpartyAccount(),
                        tx.getDescription().replace("\"", "\"\""),
                        tx.getAmount(),
                        tx.getBalanceAfter(),
                        tx.getRiskScore(),
                        tx.isFlagged() ? "YES" : "NO",
                        tx.isStepUpVerified() ? "YES" : "NO"
                ));
            }
        }
    }

    private Transaction mapTx(ResultSet rs) throws SQLException {
        return new Transaction(
                rs.getInt("id"),
                rs.getInt("account_id"),
                rs.getString("counterparty_account"),
                rs.getString("counterparty_name"),
                Transaction.Type.valueOf(rs.getString("type")),
                rs.getString("category"),
                rs.getDouble("amount"),
                rs.getDouble("balance_after"),
                rs.getString("description"),
                rs.getInt("risk_score"),
                rs.getInt("flagged") == 1,
                rs.getInt("step_up_verified") == 1,
                LocalDateTime.parse(rs.getString("created_at"), DatabaseManager.ISO_FMT)
        );
    }
}
