package com.bank.model;

import java.time.LocalDateTime;

public class AuditLog {
    private int id;
    private int userId;
    private String eventType;
    private String severity;
    private String details;
    private int riskScore;
    private LocalDateTime createdAt;

    public AuditLog() {}

    public AuditLog(int id, int userId, String eventType, String severity, String details, int riskScore, LocalDateTime createdAt) {
        this.id = id;
        this.userId = userId;
        this.eventType = eventType;
        this.severity = severity;
        this.details = details;
        this.riskScore = riskScore;
        this.createdAt = createdAt;
    }

    public int getId() { return id; }
    public void setId(int id) { this.id = id; }

    public int getUserId() { return userId; }
    public void setUserId(int userId) { this.userId = userId; }

    public String getEventType() { return eventType; }
    public void setEventType(String eventType) { this.eventType = eventType; }

    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }

    public String getDetails() { return details; }
    public void setDetails(String details) { this.details = details; }

    public int getRiskScore() { return riskScore; }
    public void setRiskScore(int riskScore) { this.riskScore = riskScore; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
