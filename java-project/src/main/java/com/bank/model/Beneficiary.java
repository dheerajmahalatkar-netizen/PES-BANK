package com.bank.model;

public class Beneficiary {
    private int id;
    private int userId;
    private String name;
    private String accountNumber;
    private String bankName;
    private String initials;

    public Beneficiary() {}

    public Beneficiary(int id, int userId, String name, String accountNumber, String bankName, String initials) {
        this.id = id;
        this.userId = userId;
        this.name = name;
        this.accountNumber = accountNumber;
        this.bankName = bankName;
        this.initials = initials;
    }

    public int getId() { return id; }
    public void setId(int id) { this.id = id; }

    public int getUserId() { return userId; }
    public void setUserId(int userId) { this.userId = userId; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getAccountNumber() { return accountNumber; }
    public void setAccountNumber(String accountNumber) { this.accountNumber = accountNumber; }

    public String getBankName() { return bankName; }
    public void setBankName(String bankName) { this.bankName = bankName; }

    public String getInitials() { return initials; }
    public void setInitials(String initials) { this.initials = initials; }
}
