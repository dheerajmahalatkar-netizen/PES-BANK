package com.bank.view;

import com.bank.model.Account;
import com.bank.model.Beneficiary;
import com.bank.model.CopilotResponse;
import com.bank.model.ForecastProjection;
import com.bank.model.RiskAssessment;
import com.bank.model.Transaction;
import com.bank.model.User;
import com.bank.service.BankingService;
import com.bank.service.SecurityUtil;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.chart.BarChart;
import javafx.scene.chart.CategoryAxis;
import javafx.scene.chart.NumberAxis;
import javafx.scene.chart.XYChart;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.ScrollPane;
import javafx.scene.control.TextField;
import javafx.scene.layout.FlowPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;

import java.util.List;
import java.util.Map;

public class InsightsView extends ScrollPane {
    private final BankingService bankingService;
    private final User user;
    private final StackPane toastOverlay;
    private final Runnable onDataChanged;

    private final TextField queryField = new TextField();
    private final VBox chatFeed = new VBox(12);
    private final VBox forecastBox = new VBox(10);

    public InsightsView(BankingService bankingService, User user,
                        StackPane toastOverlay, Runnable onDataChanged) {
        this.bankingService = bankingService;
        this.user = user;
        this.toastOverlay = toastOverlay;
        this.onDataChanged = onDataChanged;

        setFitToWidth(true);
        getStyleClass().add("scroll-pane");
        buildUI();
        refresh();
    }

    private void buildUI() {
        VBox root = new VBox(20);
        root.setPadding(new Insets(24));

        // Conversational Banking Copilot Card
        VBox copilotCard = new VBox(14);
        copilotCard.getStyleClass().add("card");
        copilotCard.setPadding(new Insets(24));

        Label title = new Label("Natural-Language Cashflow Copilot");
        title.getStyleClass().add("section-title");
        Label sub = new Label("Ask spending questions, test purchase affordability, or trigger transfers via natural-language commands.");
        sub.getStyleClass().add("muted-text");

        FlowPane quickPrompts = new FlowPane(8, 8);
        String[] samples = {
                "How much did I spend on food this month?",
                "Can I afford a 15,000 purchase next week?",
                "Send 500 to Rahul",
                "What is my 30-day runway forecast?",
                "Show recent fraud risk alerts"
        };
        for (String sample : samples) {
            Button chip = new Button(sample);
            chip.getStyleClass().add("btn-chip");
            chip.setOnAction(e -> {
                queryField.setText(sample);
                runQuery();
            });
            quickPrompts.getChildren().add(chip);
        }

        HBox inputRow = new HBox(10);
        queryField.setPromptText("Ask Copilot (e.g. 'How much did I spend on food this month?' or 'Send 500 to Rahul')");
        HBox.setHgrow(queryField, Priority.ALWAYS);
        queryField.setOnAction(e -> runQuery());

        Button askBtn = new Button("Analyze");
        askBtn.getStyleClass().add("btn-primary");
        askBtn.setOnAction(e -> runQuery());
        inputRow.getChildren().addAll(queryField, askBtn);

        copilotCard.getChildren().addAll(title, sub, quickPrompts, inputRow, chatFeed);

        // Runway Forecaster Summary Card
        forecastBox.getStyleClass().add("card");
        forecastBox.setPadding(new Insets(24));

        root.getChildren().addAll(copilotCard, forecastBox);
        setContent(root);
    }

    public void refresh() {
        Account account = bankingService.getAccount(user.getId());
        List<Transaction> txs = bankingService.getTransactions(account.getId());
        ForecastProjection fp = bankingService.getCopilotService().buildForecast(account, txs);

        forecastBox.getChildren().clear();
        Label fTitle = new Label("30-Day Runway & Burn-Rate Forecaster");
        fTitle.getStyleClass().add("section-title");

        HBox stats = new HBox(16);
        stats.getChildren().addAll(
                miniStat("AVG DAILY BURN", SecurityUtil.formatCurrency(fp.getAvgDailyBurn())),
                miniStat("ESTIMATED RUNWAY", fp.getEstimatedRunwayDays() + " days"),
                miniStat("DAY +30 PROJECTION", SecurityUtil.formatCurrency(fp.getProjected30DayBalance())),
                miniStat("SAFE THRESHOLD", SecurityUtil.formatCurrency(fp.getSafeThreshold()))
        );

        Label warn = new Label(fp.getWarningMessage());
        warn.setWrapText(true);
        warn.setStyle("-fx-font-size: 13px; -fx-font-weight: 600; -fx-text-fill: "
                + (fp.isSafeThresholdBreached() ? "#DC2626" : "#047857") + ";");

        forecastBox.getChildren().addAll(fTitle, stats, warn);
    }

    private void runQuery() {
        String raw = queryField.getText() == null ? "" : queryField.getText().trim();
        if (raw.isEmpty()) return;

        Account account = bankingService.getAccount(user.getId());
        List<Transaction> txs = bankingService.getTransactions(account.getId());
        List<Beneficiary> bens = bankingService.getBeneficiaries(user.getId());

        CopilotResponse resp = bankingService.getCopilotService().processQuery(raw, account, txs, bens);

        VBox responseCard = new VBox(10);
        responseCard.setPadding(new Insets(16));
        responseCard.setStyle("-fx-background-color: #F8FAFC; -fx-border-color: #E2E8F0; -fx-border-radius: 10; -fx-background-radius: 10;");

        Label userQ = new Label("You: " + raw);
        userQ.getStyleClass().add("micro-label");

        HBox header = new HBox(10);
        header.setAlignment(Pos.CENTER_LEFT);
        Label headline = new Label(resp.getHeadline());
        headline.setStyle("-fx-font-size: 14.5px; -fx-font-weight: 700; -fx-text-fill: #0F172A;");
        Region sp = new Region();
        HBox.setHgrow(sp, Priority.ALWAYS);
        Label metric = new Label(resp.getHighlightLabel() + ": " + resp.getHighlightValue());
        metric.getStyleClass().add("risk-low");
        header.getChildren().addAll(headline, sp, metric);

        Label answer = new Label(resp.getAnswer());
        answer.setWrapText(true);
        answer.setStyle("-fx-font-size: 13px; -fx-text-fill: #334155;");

        responseCard.getChildren().addAll(userQ, header, answer);

        if (!resp.getChartSeries().isEmpty()) {
            CategoryAxis xAxis = new CategoryAxis();
            NumberAxis yAxis = new NumberAxis();
            BarChart<String, Number> bar = new BarChart<>(xAxis, yAxis);
            bar.setLegendVisible(false);
            bar.setAnimated(false);
            bar.setPrefHeight(200);
            XYChart.Series<String, Number> series = new XYChart.Series<>();
            for (Map.Entry<String, Double> e : resp.getChartSeries().entrySet()) {
                series.getData().add(new XYChart.Data<>(e.getKey(), e.getValue()));
            }
            bar.getData().add(series);
            responseCard.getChildren().add(bar);
        }

        if (resp.isHasTransferDraft()) {
            Button execBtn = new Button("Execute Transfer (" + SecurityUtil.formatCurrency(resp.getDraftAmount()) + " -> " + resp.getDraftRecipientName() + ")");
            execBtn.getStyleClass().add("btn-accent");
            execBtn.setOnAction(e -> executeCopilotTransfer(resp, execBtn));
            responseCard.getChildren().add(execBtn);
        }

        chatFeed.getChildren().add(0, responseCard);
        queryField.clear();
    }

    private void executeCopilotTransfer(CopilotResponse resp, Button execBtn) {
        Account acc = bankingService.getAccount(user.getId());
        RiskAssessment assessment = bankingService.previewTransferRisk(acc, resp.getDraftRecipientAccount(), resp.getDraftAmount());
        boolean stepUpPassed = false;
        if (assessment.isStepUpRequired()) {
            stepUpPassed = StepUpModal.promptVerification(
                    getScene().getWindow(),
                    user.getSecurityPin(),
                    resp.getDraftRecipientName(),
                    resp.getDraftAmount(),
                    assessment
            );
            if (!stepUpPassed) {
                bankingService.logStepUpRejected(user, resp.getDraftRecipientAccount(), resp.getDraftAmount(), assessment.getScore());
                ToastNotification.show(toastOverlay, "Copilot transfer cancelled at Step-Up challenge.", true);
                onDataChanged.run();
                return;
            }
        }

        try {
            bankingService.executeTransfer(
                    user,
                    resp.getDraftRecipientAccount(),
                    resp.getDraftRecipientName(),
                    resp.getDraftAmount(),
                    "Transfer",
                    "Executed via Cashflow Copilot",
                    assessment,
                    stepUpPassed
            );
            execBtn.setDisable(true);
            execBtn.setText("Settled via Copilot");
            refresh();
            onDataChanged.run();
            ToastNotification.show(toastOverlay,
                    "Copilot settled " + SecurityUtil.formatCurrency(resp.getDraftAmount()) + " to " + resp.getDraftRecipientName(),
                    false);
        } catch (Exception ex) {
            ToastNotification.show(toastOverlay, ex.getMessage(), true);
        }
    }

    private VBox miniStat(String title, String val) {
        VBox b = new VBox(4);
        HBox.setHgrow(b, Priority.ALWAYS);
        b.setPadding(new Insets(12));
        b.setStyle("-fx-background-color: #F8FAFC; -fx-border-color: #E2E8F0; -fx-border-radius: 8; -fx-background-radius: 8;");
        Label l = new Label(title);
        l.getStyleClass().add("micro-label");
        Label v = new Label(val);
        v.setStyle("-fx-font-size: 16px; -fx-font-weight: 700; -fx-text-fill: #0F172A;");
        b.getChildren().addAll(l, v);
        return b;
    }
}
