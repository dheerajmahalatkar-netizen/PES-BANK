package com.bank.service;

import com.bank.dao.DatabaseManager;
import com.bank.dao.TransactionDAO;
import com.bank.dao.UserDAO;
import com.bank.model.Account;
import com.bank.model.AuditLog;
import com.bank.model.Beneficiary;
import com.bank.model.RiskAssessment;
import com.bank.model.Transaction;
import com.bank.model.User;

import java.sql.Connection;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public class BankingService {
    private final UserDAO userDAO;
    private final TransactionDAO transactionDAO;
    private final FraudDetectionService fraudDetectionService;
    private final CashflowCopilotService copilotService;

    public BankingService() {
        this.userDAO = new UserDAO();
        this.transactionDAO = new TransactionDAO();
        this.fraudDetectionService = new FraudDetectionService(transactionDAO);
        this.copilotService = new CashflowCopilotService();
    }

    public Optional<User> login(String email, String rawPassword) {
        Optional<User> opt = userDAO.findByEmail(email);
        if (opt.isPresent() && SecurityUtil.verifyPassword(rawPassword, opt.get().getSalt(), opt.get().getPasswordHash())) {
            userDAO.addAuditLog(opt.get().getId(), "LOGIN_SUCCESS", "INFO",
                    "Authenticated session opened for " + opt.get().getEmail(), 0);
            return opt;
        }
        return Optional.empty();
    }

    public User quickDemoLogin() {
        Optional<User> demo = userDAO.findByEmail("arjun@pesbank.io");
        User user = demo.orElseThrow(() -> new IllegalStateException("Demo user missing from database"));
        userDAO.addAuditLog(user.getId(), "DEMO_LOGIN", "INFO",
                "Quick Demo session initialized with 30-day transaction history.", 0);
        return user;
    }

    public User register(String fullName, String email, String rawPassword, String pin) {
        if (userDAO.findByEmail(email).isPresent()) {
            throw new IllegalArgumentException("An account with this email already exists.");
        }
        String salt = SecurityUtil.generateSalt();
        String hash = SecurityUtil.hashPassword(rawPassword, salt);
        String accNum = SecurityUtil.generateAccountNumber();
        String cardNum = SecurityUtil.generateCardNumber();
        String cvv = SecurityUtil.generateCvv();

        User created = userDAO.createUserWithAccount(fullName, email, hash, salt, pin, accNum, cardNum, cvv);
        userDAO.addAuditLog(created.getId(), "ACCOUNT_CREATED", "INFO",
                "New customer registered with auto-generated account " + accNum, 0);
        return created;
    }

    public Account getAccount(int userId) {
        return userDAO.getAccountByUserId(userId)
                .orElseThrow(() -> new IllegalStateException("Primary account not found for user"));
    }

    public List<Beneficiary> getBeneficiaries(int userId) {
        return userDAO.listBeneficiaries(userId);
    }

    public List<Transaction> getTransactions(int accountId) {
        return transactionDAO.findByAccountId(accountId);
    }

    public List<Transaction> filterTransactions(int accountId, String keyword, String filterType, LocalDate start, LocalDate end) {
        return transactionDAO.findFiltered(accountId, keyword, filterType, start, end);
    }

    public List<AuditLog> getAuditLogs(int userId) {
        return userDAO.listAuditLogs(userId);
    }

    public RiskAssessment previewTransferRisk(Account source, String targetAccountNumber, double amount) {
        return fraudDetectionService.evaluateTransfer(source, targetAccountNumber, amount);
    }

    public Transaction deposit(User user, double amount, String description) {
        if (amount <= 0) throw new IllegalArgumentException("Deposit amount must be positive.");
        Account account = getAccount(user.getId());
        double newBalance = account.getBalance() + amount;
        LocalDateTime now = LocalDateTime.now();

        Transaction tx = new Transaction(
                0, account.getId(), "EXT-CASH-DEP", "Cash / ACH Deposit",
                Transaction.Type.CREDIT, "Deposit", amount, newBalance,
                description == null || description.isBlank() ? "Instant Account Deposit" : description.trim(),
                0, false, false, now
        );

        try (Connection conn = DatabaseManager.getConnection()) {
            conn.setAutoCommit(false);
            try {
                userDAO.updateBalance(conn, account.getId(), newBalance);
                transactionDAO.insertTransaction(conn, tx);
                conn.commit();
            } catch (SQLException e) {
                conn.rollback();
                throw e;
            } finally {
                conn.setAutoCommit(true);
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Deposit failed", e);
        }

        userDAO.addAuditLog(user.getId(), "DEPOSIT_CREDITED", "INFO",
                "Credited " + SecurityUtil.formatCurrency(amount) + " (" + tx.getDescription() + ")", 0);
        return tx;
    }

    public Transaction withdraw(User user, double amount, String description) {
        if (amount <= 0) throw new IllegalArgumentException("Withdrawal amount must be positive.");
        Account account = getAccount(user.getId());
        if (account.isCardFrozen()) {
            throw new IllegalStateException("Virtual card is frozen. Unfreeze card before withdrawing.");
        }
        if (amount > account.getBalance()) {
            throw new IllegalArgumentException("Insufficient balance for withdrawal.");
        }
        double todayTotal = transactionDAO.getTodayDebitTotal(account.getId());
        if (todayTotal + amount > account.getDailyLimit()) {
            throw new IllegalArgumentException("Exceeds daily spending limit of " + SecurityUtil.formatCurrency(account.getDailyLimit()));
        }

        double newBalance = account.getBalance() - amount;
        LocalDateTime now = LocalDateTime.now();
        Transaction tx = new Transaction(
                0, account.getId(), "ATM-CASH-WD", "ATM / Card Withdrawal",
                Transaction.Type.DEBIT, "Withdrawal", amount, newBalance,
                description == null || description.isBlank() ? "Cash Withdrawal Simulator" : description.trim(),
                8, false, false, now
        );

        try (Connection conn = DatabaseManager.getConnection()) {
            conn.setAutoCommit(false);
            try {
                userDAO.updateBalance(conn, account.getId(), newBalance);
                transactionDAO.insertTransaction(conn, tx);
                conn.commit();
            } catch (SQLException e) {
                conn.rollback();
                throw e;
            } finally {
                conn.setAutoCommit(true);
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Withdrawal failed", e);
        }

        userDAO.addAuditLog(user.getId(), "WITHDRAWAL_DEBITED", "INFO",
                "Withdrew " + SecurityUtil.formatCurrency(amount), 8);
        return tx;
    }

    public Transaction executeTransfer(User user, String targetAccountNumber, String recipientName,
                                       double amount, String category, String description,
                                       RiskAssessment assessment, boolean stepUpPassed) {
        if (amount <= 0) throw new IllegalArgumentException("Transfer amount must be positive.");
        Account source = getAccount(user.getId());
        if (source.isCardFrozen()) {
            throw new IllegalStateException("Outbound transfers are paused while your card is frozen.");
        }
        if (targetAccountNumber.equals(source.getAccountNumber())) {
            throw new IllegalArgumentException("Cannot transfer to your own source account.");
        }
        if (amount > source.getBalance()) {
            throw new IllegalArgumentException("Insufficient available balance.");
        }
        double todayTotal = transactionDAO.getTodayDebitTotal(source.getId());
        if (todayTotal + amount > source.getDailyLimit()) {
            throw new IllegalArgumentException("Transfer exceeds daily limit (" + SecurityUtil.formatCurrency(source.getDailyLimit()) + ").");
        }
        if (assessment.isStepUpRequired() && !stepUpPassed) {
            userDAO.addAuditLog(user.getId(), "TRANSFER_BLOCKED_RISK", "CRITICAL",
                    "Blocked transfer of " + SecurityUtil.formatCurrency(amount) + " to " + targetAccountNumber + " (Step-Up not completed)",
                    assessment.getScore());
            throw new SecurityException("Step-up verification required for high-risk transfer.");
        }

        double newSourceBalance = source.getBalance() - amount;
        LocalDateTime now = LocalDateTime.now();
        boolean flagged = assessment.isStepUpRequired();
        String safeName = (recipientName == null || recipientName.isBlank()) ? "External Account" : recipientName.trim();
        String safeDesc = (description == null || description.isBlank()) ? "Instant Fund Transfer" : description.trim();
        String safeCat = (category == null || category.isBlank()) ? "Transfer" : category;

        Transaction debitTx = new Transaction(
                0, source.getId(), targetAccountNumber, safeName,
                Transaction.Type.DEBIT, safeCat, amount, newSourceBalance,
                safeDesc, assessment.getScore(), flagged, stepUpPassed, now
        );

        Optional<Account> internalTarget = userDAO.getAccountByNumber(targetAccountNumber);

        try (Connection conn = DatabaseManager.getConnection()) {
            conn.setAutoCommit(false);
            try {
                userDAO.updateBalance(conn, source.getId(), newSourceBalance);
                transactionDAO.insertTransaction(conn, debitTx);

                // Double-entry credit if recipient is an internal PES BANK account
                if (internalTarget.isPresent()) {
                    Account target = internalTarget.get();
                    double newTargetBal = target.getBalance() + amount;
                    userDAO.updateBalance(conn, target.getId(), newTargetBal);
                    Transaction creditTx = new Transaction(
                            0, target.getId(), source.getAccountNumber(), user.getFullName(),
                            Transaction.Type.CREDIT, "Transfer", amount, newTargetBal,
                            "Incoming Transfer: " + safeDesc, 0, false, false, now
                    );
                    transactionDAO.insertTransaction(conn, creditTx);
                }

                conn.commit();
            } catch (SQLException e) {
                conn.rollback();
                throw e;
            } finally {
                conn.setAutoCommit(true);
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Transfer settlement failed", e);
        }

        if (flagged) {
            userDAO.addAuditLog(user.getId(), "FRAUD_STEP_UP_VERIFIED", "WARNING",
                    String.format("High-risk transfer %s to %s (%s) verified via Step-Up PIN/OTP. Signals: %s",
                            SecurityUtil.formatCurrency(amount), safeName, targetAccountNumber,
                            String.join("; ", assessment.getReasons())),
                    assessment.getScore());
        } else {
            userDAO.addAuditLog(user.getId(), "TRANSFER_SETTLED", "INFO",
                    String.format("Transferred %s to %s (%s)", SecurityUtil.formatCurrency(amount), safeName, targetAccountNumber),
                    assessment.getScore());
        }

        return debitTx;
    }

    public void logStepUpRejected(User user, String targetAccount, double amount, int riskScore) {
        userDAO.addAuditLog(user.getId(), "STEP_UP_REJECTED", "CRITICAL",
                String.format("User failed or cancelled Step-Up verification for %s transfer to %s.",
                        SecurityUtil.formatCurrency(amount), targetAccount),
                riskScore);
    }

    public void updateCardControls(User user, Account account, boolean frozen, double dailyLimit, double monthlyLimit) {
        userDAO.updateCardSettings(account.getId(), frozen, dailyLimit, monthlyLimit);
        userDAO.addAuditLog(user.getId(), frozen ? "CARD_FROZEN" : "CARD_CONTROLS_UPDATED",
                frozen ? "WARNING" : "INFO",
                String.format("Card state: %s | Daily Limit: %s | Monthly Limit: %s",
                        frozen ? "FROZEN" : "ACTIVE",
                        SecurityUtil.formatCurrency(dailyLimit),
                        SecurityUtil.formatCurrency(monthlyLimit)),
                0);
    }

    public TransactionDAO getTransactionDAO() {
        return transactionDAO;
    }

    public FraudDetectionService getFraudDetectionService() {
        return fraudDetectionService;
    }

    public CashflowCopilotService getCopilotService() {
        return copilotService;
    }
}
