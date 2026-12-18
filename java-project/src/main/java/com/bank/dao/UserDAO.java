package com.bank.dao;

import com.bank.model.Account;
import com.bank.model.AuditLog;
import com.bank.model.Beneficiary;
import com.bank.model.User;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class UserDAO {

    public Optional<User> findByEmail(String email) {
        String sql = "SELECT * FROM users WHERE LOWER(email) = LOWER(?)";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, email.trim());
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) return Optional.of(mapUser(rs));
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Error querying user by email", e);
        }
        return Optional.empty();
    }

    public Optional<User> findById(int userId) {
        String sql = "SELECT * FROM users WHERE id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, userId);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) return Optional.of(mapUser(rs));
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Error querying user by id", e);
        }
        return Optional.empty();
    }

    public User createUserWithAccount(String fullName, String email, String passwordHash, String salt,
                                      String pin, String accountNumber, String cardNumber, String cvv) {
        LocalDateTime now = LocalDateTime.now();
        try (Connection conn = DatabaseManager.getConnection()) {
            conn.setAutoCommit(false);
            try {
                String userSql = """
                    INSERT INTO users(full_name, email, password_hash, salt, role, security_pin, created_at)
                    VALUES (?, ?, ?, ?, 'CUSTOMER', ?, ?)
                """;
                int userId;
                try (PreparedStatement ps = conn.prepareStatement(userSql, Statement.RETURN_GENERATED_KEYS)) {
                    ps.setString(1, fullName.trim());
                    ps.setString(2, email.trim().toLowerCase());
                    ps.setString(3, passwordHash);
                    ps.setString(4, salt);
                    ps.setString(5, pin);
                    ps.setString(6, now.format(DatabaseManager.ISO_FMT));
                    ps.executeUpdate();
                    try (ResultSet keys = ps.getGeneratedKeys()) {
                        if (!keys.next()) throw new SQLException("User ID not generated");
                        userId = keys.getInt(1);
                    }
                }

                String accSql = """
                    INSERT INTO accounts(user_id, account_number, account_type, balance, card_number, card_expiry,
                                         card_cvv, card_frozen, daily_limit, monthly_limit, created_at)
                    VALUES (?, ?, 'Primary Checking', 15000.00, ?, '12/29', ?, 0, 50000.0, 250000.0, ?)
                """;
                int accId;
                try (PreparedStatement ps = conn.prepareStatement(accSql, Statement.RETURN_GENERATED_KEYS)) {
                    ps.setInt(1, userId);
                    ps.setString(2, accountNumber);
                    ps.setString(3, cardNumber);
                    ps.setString(4, cvv);
                    ps.setString(5, now.format(DatabaseManager.ISO_FMT));
                    ps.executeUpdate();
                    try (ResultSet keys = ps.getGeneratedKeys()) {
                        if (!keys.next()) throw new SQLException("Account ID not generated");
                        accId = keys.getInt(1);
                    }
                }

                // Seed welcome deposit ledger entry & default beneficiary
                String txSql = """
                    INSERT INTO transactions(account_id, counterparty_account, counterparty_name, type, category,
                                             amount, balance_after, description, risk_score, flagged, step_up_verified, created_at)
                    VALUES (?, 'PESBANK-OPEN', 'PES BANK Welcome Bonus', 'CREDIT', 'Deposit',
                            15000.00, 15000.00, 'Account Opening Deposit', 0, 0, 0, ?)
                """;
                try (PreparedStatement ps = conn.prepareStatement(txSql)) {
                    ps.setInt(1, accId);
                    ps.setString(2, now.format(DatabaseManager.ISO_FMT));
                    ps.executeUpdate();
                }

                String benSql = "INSERT INTO beneficiaries(user_id, name, account_number, bank_name, initials) VALUES (?, 'Rahul Sharma', '1002948571', 'PES BANK', 'RS')";
                try (PreparedStatement ps = conn.prepareStatement(benSql)) {
                    ps.setInt(1, userId);
                    ps.executeUpdate();
                }

                conn.commit();
                return new User(userId, fullName.trim(), email.trim().toLowerCase(), passwordHash, salt, "CUSTOMER", pin, now);
            } catch (SQLException e) {
                conn.rollback();
                throw e;
            } finally {
                conn.setAutoCommit(true);
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Failed to create user account", e);
        }
    }

    public Optional<Account> getAccountByUserId(int userId) {
        String sql = "SELECT * FROM accounts WHERE user_id = ? LIMIT 1";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, userId);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) return Optional.of(mapAccount(rs));
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Error querying account by userId", e);
        }
        return Optional.empty();
    }

    public Optional<Account> getAccountByNumber(String accountNumber) {
        String sql = "SELECT * FROM accounts WHERE account_number = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, accountNumber.trim());
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) return Optional.of(mapAccount(rs));
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Error querying account by number", e);
        }
        return Optional.empty();
    }

    public void updateBalance(Connection conn, int accountId, double newBalance) throws SQLException {
        String sql = "UPDATE accounts SET balance = ? WHERE id = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setDouble(1, Math.round(newBalance * 100.0) / 100.0);
            ps.setInt(2, accountId);
            ps.executeUpdate();
        }
    }

    public void updateCardSettings(int accountId, boolean frozen, double dailyLimit, double monthlyLimit) {
        String sql = "UPDATE accounts SET card_frozen = ?, daily_limit = ?, monthly_limit = ? WHERE id = ?";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, frozen ? 1 : 0);
            ps.setDouble(2, dailyLimit);
            ps.setDouble(3, monthlyLimit);
            ps.setInt(4, accountId);
            ps.executeUpdate();
        } catch (SQLException e) {
            throw new IllegalStateException("Error updating card settings", e);
        }
    }

    public List<Beneficiary> listBeneficiaries(int userId) {
        String sql = "SELECT * FROM beneficiaries WHERE user_id = ? ORDER BY id ASC";
        List<Beneficiary> list = new ArrayList<>();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, userId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    list.add(new Beneficiary(
                            rs.getInt("id"),
                            rs.getInt("user_id"),
                            rs.getString("name"),
                            rs.getString("account_number"),
                            rs.getString("bank_name"),
                            rs.getString("initials")
                    ));
                }
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Error listing beneficiaries", e);
        }
        return list;
    }

    public void addAuditLog(int userId, String eventType, String severity, String details, int riskScore) {
        String sql = "INSERT INTO audit_logs(user_id, event_type, severity, details, risk_score, created_at) VALUES (?, ?, ?, ?, ?, ?)";
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, userId);
            ps.setString(2, eventType);
            ps.setString(3, severity);
            ps.setString(4, details);
            ps.setInt(5, riskScore);
            ps.setString(6, LocalDateTime.now().format(DatabaseManager.ISO_FMT));
            ps.executeUpdate();
        } catch (SQLException e) {
            throw new IllegalStateException("Error recording audit log", e);
        }
    }

    public List<AuditLog> listAuditLogs(int userId) {
        String sql = "SELECT * FROM audit_logs WHERE user_id = ? ORDER BY created_at DESC, id DESC";
        List<AuditLog> logs = new ArrayList<>();
        try (Connection conn = DatabaseManager.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, userId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    logs.add(new AuditLog(
                            rs.getInt("id"),
                            rs.getInt("user_id"),
                            rs.getString("event_type"),
                            rs.getString("severity"),
                            rs.getString("details"),
                            rs.getInt("risk_score"),
                            LocalDateTime.parse(rs.getString("created_at"), DatabaseManager.ISO_FMT)
                    ));
                }
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Error loading audit logs", e);
        }
        return logs;
    }

    private User mapUser(ResultSet rs) throws SQLException {
        return new User(
                rs.getInt("id"),
                rs.getString("full_name"),
                rs.getString("email"),
                rs.getString("password_hash"),
                rs.getString("salt"),
                rs.getString("role"),
                rs.getString("security_pin"),
                LocalDateTime.parse(rs.getString("created_at"), DatabaseManager.ISO_FMT)
        );
    }

    private Account mapAccount(ResultSet rs) throws SQLException {
        return new Account(
                rs.getInt("id"),
                rs.getInt("user_id"),
                rs.getString("account_number"),
                rs.getString("account_type"),
                rs.getDouble("balance"),
                rs.getString("card_number"),
                rs.getString("card_expiry"),
                rs.getString("card_cvv"),
                rs.getInt("card_frozen") == 1,
                rs.getDouble("daily_limit"),
                rs.getDouble("monthly_limit"),
                LocalDateTime.parse(rs.getString("created_at"), DatabaseManager.ISO_FMT)
        );
    }
}
