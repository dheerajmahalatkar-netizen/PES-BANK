package com.bank.model;

import java.time.LocalDateTime;

public class Account {
    private int id;
    private int userId;
    private String accountNumber;
    private String accountType;
    private double balance;
    private String cardNumber;
    private String cardExpiry;
    private String cardCvv;
    private boolean cardFrozen;
    private double dailyLimit;
    private double monthlyLimit;
    private LocalDateTime createdAt;

    public Account() {}

    public Account(int id, int userId, String accountNumber, String accountType, double balance,
                   String cardNumber, String cardExpiry, String cardCvv, boolean cardFrozen,
                   double dailyLimit, double monthlyLimit, LocalDateTime createdAt) {
        this.id = id;
        this.userId = userId;
        this.accountNumber = accountNumber;
        this.accountType = accountType;
        this.balance = balance;
        this.cardNumber = cardNumber;
        this.cardExpiry = cardExpiry;
        this.cardCvv = cardCvv;
        this.cardFrozen = cardFrozen;
        this.dailyLimit = dailyLimit;
        this.monthlyLimit = monthlyLimit;
        this.createdAt = createdAt;
    }

    public int getId() { return id; }
    public void setId(int id) { this.id = id; }

    public int getUserId() { return userId; }
    public void setUserId(int userId) { this.userId = userId; }

    public String getAccountNumber() { return accountNumber; }
    public void setAccountNumber(String accountNumber) { this.accountNumber = accountNumber; }

    public String getAccountType() { return accountType; }
    public void setAccountType(String accountType) { this.accountType = accountType; }

    public double getBalance() { return balance; }
    public void setBalance(double balance) { this.balance = balance; }

    public String getCardNumber() { return cardNumber; }
    public void setCardNumber(String cardNumber) { this.cardNumber = cardNumber; }

    public String getCardExpiry() { return cardExpiry; }
    public void setCardExpiry(String cardExpiry) { this.cardExpiry = cardExpiry; }

    public String getCardCvv() { return cardCvv; }
    public void setCardCvv(String cardCvv) { this.cardCvv = cardCvv; }

    public boolean isCardFrozen() { return cardFrozen; }
    public void setCardFrozen(boolean cardFrozen) { this.cardFrozen = cardFrozen; }

    public double getDailyLimit() { return dailyLimit; }
    public void setDailyLimit(double dailyLimit) { this.dailyLimit = dailyLimit; }

    public double getMonthlyLimit() { return monthlyLimit; }
    public void setMonthlyLimit(double monthlyLimit) { this.monthlyLimit = monthlyLimit; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public String getMaskedAccountNumber() {
        if (accountNumber == null || accountNumber.length() < 4) return "••••";
        return "•••• ••" + accountNumber.substring(accountNumber.length() - 4);
    }

    public String getMaskedCardNumber() {
        if (cardNumber == null || cardNumber.length() < 4) return "•••• •••• •••• ••••";
        return "•••• •••• •••• " + cardNumber.substring(cardNumber.length() - 4);
    }
}
