package com.bank.model;

import java.time.LocalDateTime;

public class Transaction {
    public enum Type {
        CREDIT, DEBIT
    }

    private int id;
    private int accountId;
    private String counterpartyAccount;
    private String counterpartyName;
    private Type type;
    private String category;
    private double amount;
    private double balanceAfter;
    private String description;
    private int riskScore;
    private boolean flagged;
    private boolean stepUpVerified;
    private LocalDateTime createdAt;

    public Transaction() {}

    public Transaction(int id, int accountId, String counterpartyAccount, String counterpartyName,
                       Type type, String category, double amount, double balanceAfter,
                       String description, int riskScore, boolean flagged, boolean stepUpVerified,
                       LocalDateTime createdAt) {
        this.id = id;
        this.accountId = accountId;
        this.counterpartyAccount = counterpartyAccount;
        this.counterpartyName = counterpartyName;
        this.type = type;
        this.category = category;
        this.amount = amount;
        this.balanceAfter = balanceAfter;
        this.description = description;
        this.riskScore = riskScore;
        this.flagged = flagged;
        this.stepUpVerified = stepUpVerified;
        this.createdAt = createdAt;
    }

    public int getId() { return id; }
    public void setId(int id) { this.id = id; }

    public int getAccountId() { return accountId; }
    public void setAccountId(int accountId) { this.accountId = accountId; }

    public String getCounterpartyAccount() { return counterpartyAccount; }
    public void setCounterpartyAccount(String counterpartyAccount) { this.counterpartyAccount = counterpartyAccount; }

    public String getCounterpartyName() { return counterpartyName; }
    public void setCounterpartyName(String counterpartyName) { this.counterpartyName = counterpartyName; }

    public Type getType() { return type; }
    public void setType(Type type) { this.type = type; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public double getAmount() { return amount; }
    public void setAmount(double amount) { this.amount = amount; }

    public double getBalanceAfter() { return balanceAfter; }
    public void setBalanceAfter(double balanceAfter) { this.balanceAfter = balanceAfter; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public int getRiskScore() { return riskScore; }
    public void setRiskScore(int riskScore) { this.riskScore = riskScore; }

    public boolean isFlagged() { return flagged; }
    public void setFlagged(boolean flagged) { this.flagged = flagged; }

    public boolean isStepUpVerified() { return stepUpVerified; }
    public void setStepUpVerified(boolean stepUpVerified) { this.stepUpVerified = stepUpVerified; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
