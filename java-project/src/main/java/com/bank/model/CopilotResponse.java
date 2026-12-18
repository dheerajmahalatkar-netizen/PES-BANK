package com.bank.model;

import java.util.LinkedHashMap;
import java.util.Map;

public class CopilotResponse {
    public enum Intent {
        SPEND_CATEGORY,
        AFFORDABILITY_CHECK,
        TRANSFER_COMMAND,
        RUNWAY_FORECAST,
        RISK_SUMMARY,
        GENERAL_HELP
    }

    private final Intent intent;
    private final String headline;
    private final String answer;
    private final String highlightLabel;
    private final String highlightValue;
    private final Map<String, Double> chartSeries;
    private final boolean hasTransferDraft;
    private final double draftAmount;
    private final String draftRecipientName;
    private final String draftRecipientAccount;

    public CopilotResponse(Intent intent, String headline, String answer, String highlightLabel,
                           String highlightValue, Map<String, Double> chartSeries,
                           boolean hasTransferDraft, double draftAmount,
                           String draftRecipientName, String draftRecipientAccount) {
        this.intent = intent;
        this.headline = headline;
        this.answer = answer;
        this.highlightLabel = highlightLabel;
        this.highlightValue = highlightValue;
        this.chartSeries = chartSeries != null ? chartSeries : new LinkedHashMap<>();
        this.hasTransferDraft = hasTransferDraft;
        this.draftAmount = draftAmount;
        this.draftRecipientName = draftRecipientName;
        this.draftRecipientAccount = draftRecipientAccount;
    }

    public Intent getIntent() { return intent; }
    public String getHeadline() { return headline; }
    public String getAnswer() { return answer; }
    public String getHighlightLabel() { return highlightLabel; }
    public String getHighlightValue() { return highlightValue; }
    public Map<String, Double> getChartSeries() { return chartSeries; }
    public boolean isHasTransferDraft() { return hasTransferDraft; }
    public double getDraftAmount() { return draftAmount; }
    public String getDraftRecipientName() { return draftRecipientName; }
    public String getDraftRecipientAccount() { return draftRecipientAccount; }
}
