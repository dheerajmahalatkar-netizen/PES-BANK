package com.bank.model;

import java.util.ArrayList;
import java.util.List;

public class RiskAssessment {
    public enum Level {
        LOW, MEDIUM, HIGH
    }

    private final int score;
    private final Level level;
    private final boolean stepUpRequired;
    private final boolean velocityTriggered;
    private final double zScore;
    private final boolean zScoreTriggered;
    private final boolean newBeneficiaryHighValue;
    private final List<String> reasons;

    public RiskAssessment(int score, Level level, boolean stepUpRequired,
                          boolean velocityTriggered, double zScore, boolean zScoreTriggered,
                          boolean newBeneficiaryHighValue, List<String> reasons) {
        this.score = score;
        this.level = level;
        this.stepUpRequired = stepUpRequired;
        this.velocityTriggered = velocityTriggered;
        this.zScore = zScore;
        this.zScoreTriggered = zScoreTriggered;
        this.newBeneficiaryHighValue = newBeneficiaryHighValue;
        this.reasons = reasons != null ? reasons : new ArrayList<>();
    }

    public int getScore() { return score; }
    public Level getLevel() { return level; }
    public boolean isStepUpRequired() { return stepUpRequired; }
    public boolean isVelocityTriggered() { return velocityTriggered; }
    public double getzScore() { return zScore; }
    public boolean iszScoreTriggered() { return zScoreTriggered; }
    public boolean isNewBeneficiaryHighValue() { return newBeneficiaryHighValue; }
    public List<String> getReasons() { return reasons; }
}
