package com.bank.service;

import com.bank.dao.TransactionDAO;
import com.bank.model.Account;
import com.bank.model.RiskAssessment;

import java.util.ArrayList;
import java.util.List;

public class FraudDetectionService {
    private static final int STEP_UP_THRESHOLD = 65;
    private static final double HIGH_VALUE_NEW_BENEFICIARY_MIN = 5000.0;

    private final TransactionDAO transactionDAO;

    public FraudDetectionService(TransactionDAO transactionDAO) {
        this.transactionDAO = transactionDAO;
    }

    public RiskAssessment evaluateTransfer(Account sourceAccount, String targetAccountNumber, double amount) {
        if (sourceAccount == null || amount <= 0) {
            return new RiskAssessment(0, RiskAssessment.Level.LOW, false, false, 0.0, false, false, List.of("Enter a valid transfer amount"));
        }

        int score = 0;
        List<String> reasons = new ArrayList<>();

        // 1. Velocity Check: rapid consecutive outgoing transfers within 2 minutes
        int recentTwoMinCount = transactionDAO.countRecentOutgoingMinutes(sourceAccount.getId(), 2);
        boolean velocityTriggered = false;
        if (recentTwoMinCount >= 2) {
            score += 35;
            velocityTriggered = true;
            reasons.add("High velocity: " + recentTwoMinCount + " outgoing transfers within 2 minutes (+35 risk)");
        } else if (recentTwoMinCount == 1) {
            score += 18;
            velocityTriggered = true;
            reasons.add("Rapid sequence: 1 outgoing transfer in the last 2 minutes (+18 risk)");
        }

        // 2. Amount Z-Score Deviation against historical debits
        List<Double> debits = transactionDAO.getOutgoingAmounts(sourceAccount.getId());
        double zScore = 0.0;
        boolean zScoreTriggered = false;

        if (debits.size() >= 3) {
            double sum = 0.0;
            for (double d : debits) sum += d;
            double mean = sum / debits.size();

            double varianceSum = 0.0;
            for (double d : debits) varianceSum += Math.pow(d - mean, 2);
            double stdDev = Math.sqrt(varianceSum / (debits.size() - 1));

            if (stdDev > 0.01) {
                zScore = (amount - mean) / stdDev;
            }

            if (amount >= mean * 2.5 || zScore >= 2.5) {
                score += 40;
                zScoreTriggered = true;
                reasons.add(String.format("Amount anomaly: %.1fx your %.0f avg (Z = %.2f) (+40 risk)",
                        mean > 0 ? amount / mean : 1.0, mean, zScore));
            } else if (zScore >= 1.5 || amount >= mean * 1.8) {
                score += 22;
                zScoreTriggered = true;
                reasons.add(String.format("Elevated amount: Z-score %.2f above baseline (+22 risk)", zScore));
            }
        } else if (amount >= 15000.0) {
            score += 35;
            zScoreTriggered = true;
            reasons.add("Large initial transfer above ₹15,000 baseline (+35 risk)");
        }

        // 3. New Beneficiary + High Value Check
        boolean knownBeneficiary = transactionDAO.hasPriorTransferToAccount(sourceAccount.getId(), targetAccountNumber);
        boolean newBeneficiaryHighValue = false;
        if (!knownBeneficiary && targetAccountNumber != null && !targetAccountNumber.isBlank()) {
            if (amount >= HIGH_VALUE_NEW_BENEFICIARY_MIN) {
                score += 30;
                newBeneficiaryHighValue = true;
                reasons.add("First-time recipient receiving >= ₹5,000 (+30 risk)");
            } else {
                score += 12;
                reasons.add("First-time recipient account (+12 risk)");
            }
        }

        // 4. Daily Limit Proximity Signal
        if (sourceAccount.getDailyLimit() > 0 && amount >= sourceAccount.getDailyLimit() * 0.8) {
            score += 10;
            reasons.add("Exceeds 80% of configured daily card/transfer limit (+10 risk)");
        }

        int finalScore = Math.min(100, Math.max(0, score));
        RiskAssessment.Level level;
        if (finalScore > STEP_UP_THRESHOLD) {
            level = RiskAssessment.Level.HIGH;
        } else if (finalScore >= 35) {
            level = RiskAssessment.Level.MEDIUM;
        } else {
            level = RiskAssessment.Level.LOW;
        }

        if (reasons.isEmpty()) {
            reasons.add("Behavior matches normal historical spending pattern");
        }

        boolean stepUpRequired = finalScore > STEP_UP_THRESHOLD;
        return new RiskAssessment(
                finalScore,
                level,
                stepUpRequired,
                velocityTriggered,
                Math.round(zScore * 100.0) / 100.0,
                zScoreTriggered,
                newBeneficiaryHighValue,
                reasons
        );
    }
}
