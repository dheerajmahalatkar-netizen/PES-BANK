package com.bank.model;

import java.util.LinkedHashMap;
import java.util.Map;

public class ForecastProjection {
    private final Map<String, Double> historicalDailyBalances;
    private final Map<String, Double> projectedDailyBalances;
    private final double avgDailyBurn;
    private final double regressionSlope;
    private final int estimatedRunwayDays;
    private final double projected30DayBalance;
    private final boolean safeThresholdBreached;
    private final double safeThreshold;
    private final String warningMessage;

    public ForecastProjection(Map<String, Double> historicalDailyBalances,
                              Map<String, Double> projectedDailyBalances,
                              double avgDailyBurn,
                              double regressionSlope,
                              int estimatedRunwayDays,
                              double projected30DayBalance,
                              boolean safeThresholdBreached,
                              double safeThreshold,
                              String warningMessage) {
        this.historicalDailyBalances = historicalDailyBalances != null ? historicalDailyBalances : new LinkedHashMap<>();
        this.projectedDailyBalances = projectedDailyBalances != null ? projectedDailyBalances : new LinkedHashMap<>();
        this.avgDailyBurn = avgDailyBurn;
        this.regressionSlope = regressionSlope;
        this.estimatedRunwayDays = estimatedRunwayDays;
        this.projected30DayBalance = projected30DayBalance;
        this.safeThresholdBreached = safeThresholdBreached;
        this.safeThreshold = safeThreshold;
        this.warningMessage = warningMessage;
    }

    public Map<String, Double> getHistoricalDailyBalances() { return historicalDailyBalances; }
    public Map<String, Double> getProjectedDailyBalances() { return projectedDailyBalances; }
    public double getAvgDailyBurn() { return avgDailyBurn; }
    public double getRegressionSlope() { return regressionSlope; }
    public int getEstimatedRunwayDays() { return estimatedRunwayDays; }
    public double getProjected30DayBalance() { return projected30DayBalance; }
    public boolean isSafeThresholdBreached() { return safeThresholdBreached; }
    public double getSafeThreshold() { return safeThreshold; }
    public String getWarningMessage() { return warningMessage; }
}
