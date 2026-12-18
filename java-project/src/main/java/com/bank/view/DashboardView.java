package com.bank.view;

import com.bank.model.Account;
import com.bank.model.ForecastProjection;
import com.bank.model.Transaction;
import com.bank.model.User;
import com.bank.service.BankingService;
import com.bank.service.SecurityUtil;
import javafx.collections.FXCollections;
import javafx.collections.ObservableList;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.chart.CategoryAxis;
import javafx.scene.chart.LineChart;
import javafx.scene.chart.NumberAxis;
import javafx.scene.chart.PieChart;
import javafx.scene.chart.XYChart;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.ScrollPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.VBox;

import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class DashboardView extends ScrollPane {
    private final BankingService bankingService;
    private final User user;
    private final Runnable onNavigateTransfers;
    private final Runnable onNavigateInsights;

    private boolean accountMasked = true;
    private final VBox container = new VBox(20);

    public DashboardView(BankingService bankingService, User user,
                         Runnable onNavigateTransfers, Runnable onNavigateInsights) {
        this.bankingService = bankingService;
        this.user = user;
        this.onNavigateTransfers = onNavigateTransfers;
        this.onNavigateInsights = onNavigateInsights;

        setFitToWidth(true);
        getStyleClass().add("scroll-pane");
        container.setPadding(new Insets(24));
        setContent(container);
        refresh();
    }

    public void refresh() {
        container.getChildren().clear();

        Account account = bankingService.getAccount(user.getId());
        List<Transaction> transactions = bankingService.getTransactions(account.getId());
        ForecastProjection forecast = bankingService.getCopilotService().buildForecast(account, transactions);

        double monthlyInflow = transactions.stream()
                .filter(t -> t.getType() == Transaction.Type.CREDIT)
                .mapToDouble(Transaction::getAmount).sum();
        double monthlyOutflow = transactions.stream()
                .filter(t -> t.getType() == Transaction.Type.DEBIT)
                .mapToDouble(Transaction::getAmount).sum();

        // Top KPI Row
        HBox kpiRow = new HBox(16);

        // Balance Card
        VBox balanceCard = new VBox(10);
        balanceCard.getStyleClass().add("card");
        balanceCard.setPadding(new Insets(20));
        HBox.setHgrow(balanceCard, Priority.ALWAYS);

        HBox balHeader = new HBox(8);
        balHeader.setAlignment(Pos.CENTER_LEFT);
        Label balTitle = new Label("AVAILABLE BALANCE  ·  " + account.getAccountType().toUpperCase());
        balTitle.getStyleClass().add("micro-label");
        Region sp1 = new Region();
        HBox.setHgrow(sp1, Priority.ALWAYS);
        Button maskBtn = new Button(accountMasked ? "Show Account #" : "Hide Account #");
        maskBtn.getStyleClass().add("btn-chip");
        balHeader.getChildren().addAll(balTitle, sp1, maskBtn);

        Label balValue = new Label(SecurityUtil.formatCurrency(account.getBalance()));
        balValue.getStyleClass().add("balance-hero");

        Label accNumLbl = new Label("Account Number: " + (accountMasked ? account.getMaskedAccountNumber() : account.getAccountNumber()));
        accNumLbl.getStyleClass().add("muted-text");

        maskBtn.setOnAction(e -> {
            accountMasked = !accountMasked;
            maskBtn.setText(accountMasked ? "Show Account #" : "Hide Account #");
            accNumLbl.setText("Account Number: " + (accountMasked ? account.getMaskedAccountNumber() : account.getAccountNumber()));
        });

        HBox quickBtns = new HBox(10);
        Button sendBtn = new Button("Send Money");
        sendBtn.getStyleClass().add("btn-primary");
        sendBtn.setOnAction(e -> onNavigateTransfers.run());
        Button copilotBtn = new Button("Ask Cashflow Copilot");
        copilotBtn.getStyleClass().add("btn-secondary");
        copilotBtn.setOnAction(e -> onNavigateInsights.run());
        quickBtns.getChildren().addAll(sendBtn, copilotBtn);

        balanceCard.getChildren().addAll(balHeader, balValue, accNumLbl, quickBtns);

        // Inflow KPI
        VBox inflowCard = createMetricCard("30-DAY CREDITS", SecurityUtil.formatCurrency(monthlyInflow),
                "Deposits & incoming transfers", "#10B981");
        // Outflow KPI
        VBox outflowCard = createMetricCard("30-DAY DEBITS", SecurityUtil.formatCurrency(monthlyOutflow),
                String.format("Avg burn: %s / day", SecurityUtil.formatCurrency(forecast.getAvgDailyBurn())), "#0F172A");
        // Runway KPI
        VBox runwayCard = createMetricCard("ESTIMATED RUNWAY", forecast.getEstimatedRunwayDays() + " Days",
                "Day +30 projection: " + SecurityUtil.formatCurrency(forecast.getProjected30DayBalance()),
                forecast.isSafeThresholdBreached() ? "#EF4444" : "#2563EB");

        kpiRow.getChildren().addAll(balanceCard, inflowCard, outflowCard, runwayCard);

        // Safe Threshold Warning Banner if triggered
        if (forecast.isSafeThresholdBreached()) {
            HBox alertBar = new HBox(12);
            alertBar.setAlignment(Pos.CENTER_LEFT);
            alertBar.setPadding(new Insets(12, 16, 12, 16));
            alertBar.setStyle("-fx-background-color: #FEF2F2; -fx-border-color: #FECACA; -fx-border-radius: 10; -fx-background-radius: 10;");
            Label badge = new Label("RUNWAY WARNING");
            badge.getStyleClass().add("risk-high");
            Label msg = new Label(forecast.getWarningMessage());
            msg.setStyle("-fx-font-size: 13px; -fx-font-weight: 600; -fx-text-fill: #991B1B;");
            alertBar.getChildren().addAll(badge, msg);
            container.getChildren().addAll(kpiRow, alertBar);
        } else {
            container.getChildren().add(kpiRow);
        }

        // Charts Row: 30-Day Balance + Dotted Projection LineChart + Category PieChart
        HBox chartsRow = new HBox(16);

        VBox lineCard = new VBox(10);
        lineCard.getStyleClass().add("card");
        lineCard.setPadding(new Insets(20));
        HBox.setHgrow(lineCard, Priority.ALWAYS);

        Label chartTitle = new Label("30-Day Balance History & Linear Regression Runway Projection");
        chartTitle.getStyleClass().add("section-title");
        Label chartSub = new Label("Solid blue = historical closing balance  ·  Dashed navy = 30-day moving-average burn projection");
        chartSub.getStyleClass().add("muted-text");

        LineChart<String, Number> lineChart = buildCashflowLineChart(forecast);
        lineChart.setPrefHeight(280);
        lineCard.getChildren().addAll(chartTitle, chartSub, lineChart);

        VBox pieCard = new VBox(10);
        pieCard.getStyleClass().add("card");
        pieCard.setPadding(new Insets(20));
        pieCard.setPrefWidth(360);

        Label pieTitle = new Label("Spend by Category");
        pieTitle.getStyleClass().add("section-title");
        PieChart pieChart = buildCategoryPieChart(transactions);
        pieChart.setPrefHeight(280);
        pieCard.getChildren().addAll(pieTitle, pieChart);

        chartsRow.getChildren().addAll(lineCard, pieCard);

        // Recent Transactions Snapshot
        VBox recentCard = new VBox(12);
        recentCard.getStyleClass().add("card");
        recentCard.setPadding(new Insets(20));

        Label recentTitle = new Label("Recent Ledger Activity");
        recentTitle.getStyleClass().add("section-title");
        recentCard.getChildren().add(recentTitle);

        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MMM dd, HH:mm");
        int count = Math.min(6, transactions.size());
        for (int i = 0; i < count; i++) {
            Transaction tx = transactions.get(i);
            HBox row = new HBox(12);
            row.setAlignment(Pos.CENTER_LEFT);
            row.setPadding(new Insets(10, 0, 10, 0));
            row.setStyle("-fx-border-color: transparent transparent #F1F5F9 transparent; -fx-border-width: 1;");

            VBox left = new VBox(2);
            Label cp = new Label(tx.getCounterpartyName());
            cp.setStyle("-fx-font-size: 13.5px; -fx-font-weight: 600; -fx-text-fill: #0F172A;");
            Label meta = new Label(tx.getCategory() + "  ·  " + tx.getDescription() + "  ·  " + tx.getCreatedAt().format(fmt));
            meta.getStyleClass().add("muted-text");
            left.getChildren().addAll(cp, meta);

            Region rowSp = new Region();
            HBox.setHgrow(rowSp, Priority.ALWAYS);

            Label riskLbl = new Label(tx.isFlagged() ? "FLAGGED (" + tx.getRiskScore() + ")" : "Risk " + tx.getRiskScore());
            riskLbl.getStyleClass().add(tx.isFlagged() ? "risk-high" : "risk-low");

            boolean isCredit = tx.getType() == Transaction.Type.CREDIT;
            Label amtLbl = new Label((isCredit ? "+" : "-") + SecurityUtil.formatCurrency(tx.getAmount()));
            amtLbl.setStyle("-fx-font-size: 14px; -fx-font-weight: 700; -fx-text-fill: " + (isCredit ? "#10B981" : "#0F172A") + ";");
            amtLbl.setMinWidth(120);
            amtLbl.setAlignment(Pos.CENTER_RIGHT);

            row.getChildren().addAll(left, rowSp, riskLbl, amtLbl);
            recentCard.getChildren().add(row);
        }

        container.getChildren().addAll(chartsRow, recentCard);
    }

    private VBox createMetricCard(String label, String value, String subtitle, String accentHex) {
        VBox card = new VBox(8);
        card.getStyleClass().add("card");
        card.setPadding(new Insets(20));
        card.setPrefWidth(220);
        HBox.setHgrow(card, Priority.ALWAYS);

        Label lbl = new Label(label);
        lbl.getStyleClass().add("micro-label");

        Label val = new Label(value);
        val.setStyle("-fx-font-size: 22px; -fx-font-weight: 700; -fx-text-fill: " + accentHex + ";");

        Label sub = new Label(subtitle);
        sub.getStyleClass().add("muted-text");
        sub.setWrapText(true);

        card.getChildren().addAll(lbl, val, sub);
        return card;
    }

    private LineChart<String, Number> buildCashflowLineChart(ForecastProjection forecast) {
        CategoryAxis xAxis = new CategoryAxis();
        NumberAxis yAxis = new NumberAxis();
        yAxis.setForceZeroInRange(false);

        LineChart<String, Number> chart = new LineChart<>(xAxis, yAxis);
        chart.setAnimated(false);
        chart.setLegendVisible(true);

        XYChart.Series<String, Number> histSeries = new XYChart.Series<>();
        histSeries.setName("Historical Balance (30d)");
        int idx = 0;
        String lastHistKey = null;
        Double lastHistVal = null;
        for (Map.Entry<String, Double> e : forecast.getHistoricalDailyBalances().entrySet()) {
            if (idx % 3 == 0 || idx == forecast.getHistoricalDailyBalances().size() - 1) {
                histSeries.getData().add(new XYChart.Data<>(e.getKey(), e.getValue()));
                lastHistKey = e.getKey();
                lastHistVal = e.getValue();
            }
            idx++;
        }

        XYChart.Series<String, Number> projSeries = new XYChart.Series<>();
        projSeries.setName("Projected Runway (30d)");
        if (lastHistKey != null && lastHistVal != null) {
            projSeries.getData().add(new XYChart.Data<>(lastHistKey, lastHistVal));
        }
        int pIdx = 0;
        for (Map.Entry<String, Double> e : forecast.getProjectedDailyBalances().entrySet()) {
            if (pIdx % 3 == 2 || pIdx == forecast.getProjectedDailyBalances().size() - 1) {
                projSeries.getData().add(new XYChart.Data<>(e.getKey(), e.getValue()));
            }
            pIdx++;
        }

        chart.getData().addAll(histSeries, projSeries);
        return chart;
    }

    private PieChart buildCategoryPieChart(List<Transaction> transactions) {
        Map<String, Double> totals = new LinkedHashMap<>();
        for (Transaction tx : transactions) {
            if (tx.getType() == Transaction.Type.DEBIT) {
                totals.merge(tx.getCategory(), tx.getAmount(), Double::sum);
            }
        }
        ObservableList<PieChart.Data> data = FXCollections.observableArrayList();
        totals.forEach((cat, amt) -> data.add(new PieChart.Data(cat, amt)));
        PieChart pie = new PieChart(data);
        pie.setLabelsVisible(true);
        pie.setLegendVisible(false);
        pie.setAnimated(false);
        return pie;
    }
}
