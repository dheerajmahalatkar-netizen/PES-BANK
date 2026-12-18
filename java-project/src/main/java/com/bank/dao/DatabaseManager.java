package com.bank.dao;

import com.bank.service.SecurityUtil;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

public final class DatabaseManager {
    private static final String DB_URL = "jdbc:sqlite:pesbank_vault.db";
    public static final DateTimeFormatter ISO_FMT = DateTimeFormatter.ISO_LOCAL_DATE_TIME;

    private DatabaseManager() {}

    public static Connection getConnection() throws SQLException {
        Connection conn = DriverManager.getConnection(DB_URL);
        try (Statement st = conn.createStatement()) {
            st.execute("PRAGMA foreign_keys = ON;");
        }
        return conn;
    }

    public static void initializeSchemaAndSeed() {
        try (Connection conn = getConnection(); Statement st = conn.createStatement()) {
            st.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    full_name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    salt TEXT NOT NULL,
                    role TEXT NOT NULL DEFAULT 'CUSTOMER',
                    security_pin TEXT NOT NULL DEFAULT '1234',
                    created_at TEXT NOT NULL
                );
            """);

            st.execute("""
                CREATE TABLE IF NOT EXISTS accounts (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    account_number TEXT NOT NULL UNIQUE,
                    account_type TEXT NOT NULL DEFAULT 'Checking',
                    balance REAL NOT NULL DEFAULT 0.0,
                    card_number TEXT NOT NULL,
                    card_expiry TEXT NOT NULL,
                    card_cvv TEXT NOT NULL,
                    card_frozen INTEGER NOT NULL DEFAULT 0,
                    daily_limit REAL NOT NULL DEFAULT 50000.0,
                    monthly_limit REAL NOT NULL DEFAULT 250000.0,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                );
            """);

            st.execute("""
                CREATE TABLE IF NOT EXISTS transactions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    account_id INTEGER NOT NULL,
                    counterparty_account TEXT NOT NULL,
                    counterparty_name TEXT NOT NULL,
                    type TEXT NOT NULL,
                    category TEXT NOT NULL,
                    amount REAL NOT NULL,
                    balance_after REAL NOT NULL,
                    description TEXT NOT NULL,
                    risk_score INTEGER NOT NULL DEFAULT 0,
                    flagged INTEGER NOT NULL DEFAULT 0,
                    step_up_verified INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
                );
            """);

            st.execute("""
                CREATE TABLE IF NOT EXISTS beneficiaries (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    name TEXT NOT NULL,
                    account_number TEXT NOT NULL,
                    bank_name TEXT NOT NULL,
                    initials TEXT NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                );
            """);

            st.execute("""
                CREATE TABLE IF NOT EXISTS audit_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    event_type TEXT NOT NULL,
                    severity TEXT NOT NULL,
                    details TEXT NOT NULL,
                    risk_score INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                );
            """);

            seedDemoDataIfEmpty(conn);
        } catch (SQLException e) {
            throw new IllegalStateException("Failed to initialize SQLite database", e);
        }
    }

    private static void seedDemoDataIfEmpty(Connection conn) throws SQLException {
        try (PreparedStatement check = conn.prepareStatement("SELECT COUNT(*) FROM users");
             ResultSet rs = check.executeQuery()) {
            if (rs.next() && rs.getInt(1) > 0) {
                return;
            }
        }

        conn.setAutoCommit(false);
        try {
            LocalDateTime now = LocalDateTime.now();

            // 1. Primary Demo User: Arjun Mehta
            int arjunId = insertUser(conn, "Arjun Mehta", "arjun@pesbank.io", "Demo@1234", "CUSTOMER", "1234", now.minusDays(45));
            int arjunAccId = insertAccount(conn, arjunId, "1001849205", "Primary Checking", 48650.00,
                    "4532891044219842", "09/28", "741", false, 50000.0, 250000.0, now.minusDays(45));

            // 2. Internal Recipient Users so internal transfers resolve to real accounts
            int rahulId = insertUser(conn, "Rahul Sharma", "rahul@pesbank.io", "Rahul@1234", "CUSTOMER", "4321", now.minusDays(60));
            insertAccount(conn, rahulId, "1002948571", "Checking", 31200.00,
                    "4532771029384412", "11/28", "318", false, 40000.0, 200000.0, now.minusDays(60));

            int priyaId = insertUser(conn, "Priya Nair", "priya@pesbank.io", "Priya@1234", "CUSTOMER", "5678", now.minusDays(50));
            insertAccount(conn, priyaId, "1003849201", "Checking", 64500.00,
                    "4532998172635104", "04/29", "882", false, 60000.0, 300000.0, now.minusDays(50));

            int vikramId = insertUser(conn, "Vikram Rao", "vikram@pesbank.io", "Vikram@1234", "ADMIN", "9999", now.minusDays(90));
            insertAccount(conn, vikramId, "1004519820", "Treasury", 125000.00,
                    "4532110928374651", "01/29", "604", false, 100000.0, 500000.0, now.minusDays(90));

            // Beneficiaries for Arjun
            insertBeneficiary(conn, arjunId, "Rahul Sharma", "1002948571", "PES BANK", "RS");
            insertBeneficiary(conn, arjunId, "Priya Nair", "1003849201", "PES BANK", "PN");
            insertBeneficiary(conn, arjunId, "Vikram Rao", "1004519820", "PES BANK", "VR");

            // Seed realistic 30-day transaction history for Arjun (chronological)
            Object[][] ledger = new Object[][]{
                {29, "EXT-PAY-001", "TechCorp Payroll", "CREDIT", "Salary", 85000.00, "Monthly Salary Deposit", 4, false},
                {28, "1004519820", "Urban Nest Realty", "DEBIT", "Housing", 22000.00, "Monthly Apartment Rent", 12, false},
                {26, "MER-BLR-102", "FreshBasket Market", "DEBIT", "Food", 2450.00, "Weekly Groceries & Produce", 6, false},
                {24, "MER-BLR-204", "BESCOM Power Grid", "DEBIT", "Utilities", 1840.00, "Electricity Bill AutoPay", 5, false},
                {23, "MER-BLR-311", "Third Wave Coffee", "DEBIT", "Food", 640.00, "Coffee & Bakery", 3, false},
                {21, "1002948571", "Rahul Sharma", "DEBIT", "Transfer", 1500.00, "Dinner Split Settlement", 10, false},
                {19, "MER-BLR-419", "Metro Rail Transit", "DEBIT", "Travel", 920.00, "Commute Smart Card Top-up", 5, false},
                {17, "MER-BLR-505", "Zomato Dining", "DEBIT", "Food", 1380.00, "Weekend Dinner Order", 7, false},
                {15, "EXT-DIV-012", "Nifty Index Dividend", "CREDIT", "Investment", 4200.00, "Quarterly Dividend Payout", 2, false},
                {14, "MER-BLR-618", "FiberNet Broadband", "DEBIT", "Utilities", 1199.00, "Gigabit Fiber Internet", 4, false},
                {12, "MER-BLR-702", "Decathlon Sports", "DEBIT", "Shopping", 3290.00, "Running Shoes & Gear", 14, false},
                {10, "1003849201", "Priya Nair", "CREDIT", "Transfer", 2600.00, "Shared Trip Reimbursement", 5, false},
                {9, "MER-BLR-815", "FreshBasket Market", "DEBIT", "Food", 2180.00, "Pantry & Fresh Produce", 6, false},
                {7, "MER-BLR-921", "IndiGo Airlines", "DEBIT", "Travel", 6450.00, "Bengaluru-Mumbai Return Flight", 24, false},
                {5, "MER-BLR-955", "Swiggy Instamart", "DEBIT", "Food", 1120.00, "Quick Grocery Delivery", 5, false},
                {4, "MER-BLR-970", "CloudStack Hosting", "DEBIT", "Software", 1490.00, "Developer Cloud Subscription", 8, false},
                {3, "1002948571", "Rahul Sharma", "DEBIT", "Transfer", 1200.00, "Concert Ticket Share", 9, false},
                {2, "MER-BLR-988", "Brew & Crust Bistro", "DEBIT", "Food", 1680.00, "Team Lunch", 6, false},
                {1, "EXT-REF-044", "Amazon Pay Refund", "CREDIT", "Shopping", 1850.00, "Returned Electronics Adapter", 3, false},
                {0, "MER-BLR-999", "Airtel Mobile Postpaid", "DEBIT", "Utilities", 799.00, "Monthly Mobile Plan", 4, false}
            };

            double running = 0.0;
            // Recompute forward from opening balance 13,288.00 so ending balance equals 48,650.00
            double net = 0.0;
            for (Object[] row : ledger) {
                double amt = (double) row[5];
                if ("CREDIT".equals(row[3])) net += amt;
                else net -= amt;
            }
            running = 48650.00 - net;

            String txSql = """
                INSERT INTO transactions(account_id, counterparty_account, counterparty_name, type, category,
                                         amount, balance_after, description, risk_score, flagged, step_up_verified, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """;
            try (PreparedStatement ps = conn.prepareStatement(txSql)) {
                for (Object[] row : ledger) {
                    int daysAgo = (int) row[0];
                    String cpAcc = (String) row[1];
                    String cpName = (String) row[2];
                    String type = (String) row[3];
                    String cat = (String) row[4];
                    double amt = (double) row[5];
                    String desc = (String) row[6];
                    int risk = (int) row[7];
                    boolean flagged = (boolean) row[8];

                    if ("CREDIT".equals(type)) running += amt;
                    else running -= amt;

                    ps.setInt(1, arjunAccId);
                    ps.setString(2, cpAcc);
                    ps.setString(3, cpName);
                    ps.setString(4, type);
                    ps.setString(5, cat);
                    ps.setDouble(6, amt);
                    ps.setDouble(7, Math.round(running * 100.0) / 100.0);
                    ps.setString(8, desc);
                    ps.setInt(9, risk);
                    ps.setInt(10, flagged ? 1 : 0);
                    ps.setInt(11, 0);
                    ps.setString(12, now.minusDays(daysAgo).withHour(11).withMinute(30).format(ISO_FMT));
                    ps.addBatch();
                }
                ps.executeBatch();
            }

            // Initial Audit Logs
            insertAudit(conn, arjunId, "ACCOUNT_PROVISIONED", "INFO",
                    "Primary Checking 1001849205 initialized with Fraud Shield active.", 0, now.minusDays(30));
            insertAudit(conn, arjunId, "HIGH_VALUE_FLIGHT_CHECK", "INFO",
                    "Cleared ₹6,450.00 payment to IndiGo Airlines (Risk Score: 24/100).", 24, now.minusDays(7));

            conn.commit();
        } catch (SQLException e) {
            conn.rollback();
            throw e;
        } finally {
            conn.setAutoCommit(true);
        }
    }

    private static int insertUser(Connection conn, String name, String email, String rawPass,
                                  String role, String pin, LocalDateTime created) throws SQLException {
        String salt = SecurityUtil.generateSalt();
        String hash = SecurityUtil.hashPassword(rawPass, salt);
        String sql = "INSERT INTO users(full_name, email, password_hash, salt, role, security_pin, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, name);
            ps.setString(2, email);
            ps.setString(3, hash);
            ps.setString(4, salt);
            ps.setString(5, role);
            ps.setString(6, pin);
            ps.setString(7, created.format(ISO_FMT));
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                if (keys.next()) return keys.getInt(1);
            }
        }
        throw new SQLException("Failed to insert seed user: " + email);
    }

    private static int insertAccount(Connection conn, int userId, String accNum, String type, double balance,
                                     String cardNum, String expiry, String cvv, boolean frozen,
                                     double dailyLimit, double monthlyLimit, LocalDateTime created) throws SQLException {
        String sql = """
            INSERT INTO accounts(user_id, account_number, account_type, balance, card_number, card_expiry,
                                 card_cvv, card_frozen, daily_limit, monthly_limit, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """;
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setInt(1, userId);
            ps.setString(2, accNum);
            ps.setString(3, type);
            ps.setDouble(4, balance);
            ps.setString(5, cardNum);
            ps.setString(6, expiry);
            ps.setString(7, cvv);
            ps.setInt(8, frozen ? 1 : 0);
            ps.setDouble(9, dailyLimit);
            ps.setDouble(10, monthlyLimit);
            ps.setString(11, created.format(ISO_FMT));
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                if (keys.next()) return keys.getInt(1);
            }
        }
        throw new SQLException("Failed to insert seed account: " + accNum);
    }

    private static void insertBeneficiary(Connection conn, int userId, String name, String accNum,
                                          String bank, String initials) throws SQLException {
        String sql = "INSERT INTO beneficiaries(user_id, name, account_number, bank_name, initials) VALUES (?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, userId);
            ps.setString(2, name);
            ps.setString(3, accNum);
            ps.setString(4, bank);
            ps.setString(5, initials);
            ps.executeUpdate();
        }
    }

    private static void insertAudit(Connection conn, int userId, String eventType, String severity,
                                    String details, int riskScore, LocalDateTime created) throws SQLException {
        String sql = "INSERT INTO audit_logs(user_id, event_type, severity, details, risk_score, created_at) VALUES (?, ?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, userId);
            ps.setString(2, eventType);
            ps.setString(3, severity);
            ps.setString(4, details);
            ps.setInt(5, riskScore);
            ps.setString(6, created.format(ISO_FMT));
            ps.executeUpdate();
        }
    }
}
