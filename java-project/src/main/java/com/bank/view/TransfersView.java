package com.bank.view;

import com.bank.model.Account;
import com.bank.model.Beneficiary;
import com.bank.model.RiskAssessment;
import com.bank.model.User;
import com.bank.service.BankingService;
import com.bank.service.SecurityUtil;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.Label;
import javafx.scene.control.ScrollPane;
import javafx.scene.control.TextField;
import javafx.scene.layout.FlowPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;

import java.util.List;

public class TransfersView extends ScrollPane {
    private final BankingService bankingService;
    private final User user;
    private final StackPane toastOverlay;
    private final Runnable onDataChanged;

    private final TextField targetAccField = new TextField();
    private final TextField recipientNameField = new TextField();
    private final TextField transferAmountField = new TextField();
    private final ComboBox<String> categoryBox = new ComboBox<>();
    private final TextField noteField = new TextField();
    private final Label transferErrorLbl = new Label();

    // Live Risk Meter widgets
    private final Label riskBadge = new Label("Risk Score: 0 / 100 · LOW");
    private final VBox riskReasonsBox = new VBox(4);

    // Deposit / Withdraw simulator widgets
    private final TextField simAmountField = new TextField();
    private final TextField simNoteField = new TextField();
    private final Label simErrorLbl = new Label();
    private final Label balanceSummaryLbl = new Label();

    public TransfersView(BankingService bankingService, User user,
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

        HBox columns = new HBox(20);

        // Left Card: Internal / External Fund Transfer + Real-time Fraud Shield Risk Meter
        VBox transferCard = new VBox(14);
        transferCard.getStyleClass().add("card");
        transferCard.setPadding(new Insets(24));
        HBox.setHgrow(transferCard, Priority.ALWAYS);

        Label title = new Label("Fund Transfer & Real-Time Fraud Shield");
        title.getStyleClass().add("section-title");
        balanceSummaryLbl.getStyleClass().add("muted-text");

        Label benLbl = new Label("QUICK-SELECT BENEFICIARIES");
        benLbl.getStyleClass().add("micro-label");

        FlowPane beneficiaryBar = new FlowPane(10, 10);
        List<Beneficiary> beneficiaries = bankingService.getBeneficiaries(user.getId());
        for (Beneficiary b : beneficiaries) {
            Button chip = new Button(b.getInitials() + "  " + b.getName());
            chip.getStyleClass().add("btn-chip");
            chip.setOnAction(e -> {
                targetAccField.setText(b.getAccountNumber());
                recipientNameField.setText(b.getName());
                updateLiveRiskMeter();
            });
            beneficiaryBar.getChildren().add(chip);
        }

        HBox accRow = new HBox(12);
        VBox accBox = new VBox(6);
        HBox.setHgrow(accBox, Priority.ALWAYS);
        Label accLbl = new Label("RECIPIENT ACCOUNT NUMBER");
        accLbl.getStyleClass().add("micro-label");
        targetAccField.setPromptText("10-digit account number (e.g. 1002948571)");
        accBox.getChildren().addAll(accLbl, targetAccField);

        VBox nameBox = new VBox(6);
        HBox.setHgrow(nameBox, Priority.ALWAYS);
        Label nameLbl = new Label("RECIPIENT NAME");
        nameLbl.getStyleClass().add("micro-label");
        recipientNameField.setPromptText("e.g. Rahul Sharma");
        nameBox.getChildren().addAll(nameLbl, recipientNameField);
        accRow.getChildren().addAll(accBox, nameBox);

        HBox amtRow = new HBox(12);
        VBox amtBox = new VBox(6);
        HBox.setHgrow(amtBox, Priority.ALWAYS);
        Label amtLbl = new Label("AMOUNT (₹)");
        amtLbl.getStyleClass().add("micro-label");
        transferAmountField.setPromptText("0.00");
        amtBox.getChildren().addAll(amtLbl, transferAmountField);

        VBox catBox = new VBox(6);
        catBox.setPrefWidth(190);
        Label catLbl = new Label("CATEGORY");
        catLbl.getStyleClass().add("micro-label");
        categoryBox.getItems().addAll("Transfer", "Food", "Housing", "Utilities", "Travel", "Shopping", "Software");
        categoryBox.setValue("Transfer");
        categoryBox.setMaxWidth(Double.MAX_VALUE);
        catBox.getChildren().addAll(catLbl, categoryBox);
        amtRow.getChildren().addAll(amtBox, catBox);

        VBox noteBox = new VBox(6);
        Label noteLbl = new Label("PAYMENT REFERENCE");
        noteLbl.getStyleClass().add("micro-label");
        noteField.setPromptText("e.g. Invoice settlement or dinner split");
        noteBox.getChildren().addAll(noteLbl, noteField);

        // Live Transaction Risk Meter Cardlet
        VBox riskPanel = new VBox(8);
        riskPanel.setPadding(new Insets(14));
        riskPanel.setStyle("-fx-background-color: #F8FAFC; -fx-border-color: #E2E8F0; -fx-border-radius: 10; -fx-background-radius: 10;");
        HBox riskTop = new HBox(10);
        riskTop.setAlignment(Pos.CENTER_LEFT);
        Label meterTitle = new Label("LIVE FRAUD SHIELD TELEMETRY");
        meterTitle.getStyleClass().add("micro-label");
        riskBadge.getStyleClass().add("risk-low");
        riskTop.getChildren().addAll(meterTitle, riskBadge);
        riskPanel.getChildren().addAll(riskTop, riskReasonsBox);

        transferErrorLbl.getStyleClass().add("error-inline");
        transferErrorLbl.setVisible(false);
        transferErrorLbl.setManaged(false);

        Button sendBtn = new Button("Send Instant Transfer");
        sendBtn.getStyleClass().add("btn-primary");
        sendBtn.setMaxWidth(Double.MAX_VALUE);
        sendBtn.setOnAction(e -> handleTransferSubmit());

        transferAmountField.textProperty().addListener((obs, o, n) -> updateLiveRiskMeter());
        targetAccField.textProperty().addListener((obs, o, n) -> updateLiveRiskMeter());

        transferCard.getChildren().addAll(
                title, balanceSummaryLbl, benLbl, beneficiaryBar,
                accRow, amtRow, noteBox, riskPanel, transferErrorLbl, sendBtn
        );

        // Right Card: Deposit & Withdraw Simulator
        VBox simCard = new VBox(14);
        simCard.getStyleClass().add("card");
        simCard.setPadding(new Insets(24));
        simCard.setPrefWidth(360);

        Label simTitle = new Label("Deposit & Withdraw Simulator");
        simTitle.getStyleClass().add("section-title");
        Label simSub = new Label("Simulate instant ACH deposits or ATM card withdrawals into your SQLite ledger.");
        simSub.getStyleClass().add("muted-text");
        simSub.setWrapText(true);

        VBox sAmtBox = new VBox(6);
        Label sAmtLbl = new Label("AMOUNT (₹)");
        sAmtLbl.getStyleClass().add("micro-label");
        simAmountField.setPromptText("e.g. 5000");
        sAmtBox.getChildren().addAll(sAmtLbl, simAmountField);

        VBox sNoteBox = new VBox(6);
        Label sNoteLbl = new Label("MEMO");
        sNoteLbl.getStyleClass().add("micro-label");
        simNoteField.setPromptText("e.g. Freelance payout or ATM cash");
        sNoteBox.getChildren().addAll(sNoteLbl, simNoteField);

        simErrorLbl.getStyleClass().add("error-inline");
        simErrorLbl.setVisible(false);
        simErrorLbl.setManaged(false);

        HBox simBtns = new HBox(10);
        Button depBtn = new Button("+ Deposit");
        depBtn.getStyleClass().add("btn-accent");
        HBox.setHgrow(depBtn, Priority.ALWAYS);
        depBtn.setMaxWidth(Double.MAX_VALUE);
        depBtn.setOnAction(e -> handleDeposit());

        Button wdBtn = new Button("- Withdraw");
        wdBtn.getStyleClass().add("btn-secondary");
        HBox.setHgrow(wdBtn, Priority.ALWAYS);
        wdBtn.setMaxWidth(Double.MAX_VALUE);
        wdBtn.setOnAction(e -> handleWithdraw());
        simBtns.getChildren().addAll(depBtn, wdBtn);

        simCard.getChildren().addAll(simTitle, simSub, sAmtBox, sNoteBox, simErrorLbl, simBtns);

        columns.getChildren().addAll(transferCard, simCard);
        root.getChildren().add(columns);
        setContent(root);
    }

    public void refresh() {
        Account acc = bankingService.getAccount(user.getId());
        balanceSummaryLbl.setText("Source Account " + acc.getAccountNumber() + "  ·  Available: " + SecurityUtil.formatCurrency(acc.getBalance()));
        updateLiveRiskMeter();
    }

    private void updateLiveRiskMeter() {
        Account acc = bankingService.getAccount(user.getId());
        double amt = parseAmount(transferAmountField.getText());
        String target = targetAccField.getText() == null ? "" : targetAccField.getText().trim();

        RiskAssessment assessment = bankingService.previewTransferRisk(acc, target, amt);
        riskBadge.getStyleClass().removeAll("risk-low", "risk-medium", "risk-high");
        String suffix = assessment.isStepUpRequired() ? " · STEP-UP REQUIRED" : "";
        riskBadge.setText(String.format("Risk Score: %d / 100 · %s%s",
                assessment.getScore(), assessment.getLevel().name(), suffix));

        switch (assessment.getLevel()) {
            case HIGH -> riskBadge.getStyleClass().add("risk-high");
            case MEDIUM -> riskBadge.getStyleClass().add("risk-medium");
            default -> riskBadge.getStyleClass().add("risk-low");
        }

        riskReasonsBox.getChildren().clear();
        for (String r : assessment.getReasons()) {
            Label l = new Label("• " + r);
            l.setWrapText(true);
            l.getStyleClass().add("muted-text");
            riskReasonsBox.getChildren().add(l);
        }
    }

    private void handleTransferSubmit() {
        transferErrorLbl.setVisible(false);
        transferErrorLbl.setManaged(false);

        String targetAcc = targetAccField.getText() == null ? "" : targetAccField.getText().trim();
        String recName = recipientNameField.getText() == null ? "" : recipientNameField.getText().trim();
        double amt = parseAmount(transferAmountField.getText());

        if (!targetAcc.matches("\\d{10}")) {
            showTransferError("Recipient account number must be exactly 10 digits.");
            return;
        }
        if (amt <= 0) {
            showTransferError("Enter a valid transfer amount greater than 0.");
            return;
        }

        Account acc = bankingService.getAccount(user.getId());
        RiskAssessment assessment = bankingService.previewTransferRisk(acc, targetAcc, amt);

        boolean stepUpPassed = false;
        if (assessment.isStepUpRequired()) {
            stepUpPassed = StepUpModal.promptVerification(
                    getScene().getWindow(),
                    user.getSecurityPin(),
                    recName.isEmpty() ? targetAcc : recName,
                    amt,
                    assessment
            );
            if (!stepUpPassed) {
                bankingService.logStepUpRejected(user, targetAcc, amt, assessment.getScore());
                ToastNotification.show(toastOverlay, "Transfer cancelled during Step-Up security challenge.", true);
                onDataChanged.run();
                return;
            }
        }

        try {
            bankingService.executeTransfer(
                    user, targetAcc, recName, amt,
                    categoryBox.getValue(), noteField.getText(),
                    assessment, stepUpPassed
            );
            transferAmountField.clear();
            noteField.clear();
            refresh();
            onDataChanged.run();
            ToastNotification.show(toastOverlay,
                    "Sent " + SecurityUtil.formatCurrency(amt) + " to " + (recName.isEmpty() ? targetAcc : recName),
                    false);
        } catch (Exception ex) {
            showTransferError(ex.getMessage());
        }
    }

    private void handleDeposit() {
        simErrorLbl.setVisible(false);
        simErrorLbl.setManaged(false);
        double amt = parseAmount(simAmountField.getText());
        if (amt <= 0) {
            showSimError("Enter a positive amount to deposit.");
            return;
        }
        try {
            bankingService.deposit(user, amt, simNoteField.getText());
            simAmountField.clear();
            simNoteField.clear();
            refresh();
            onDataChanged.run();
            ToastNotification.show(toastOverlay, "Deposited " + SecurityUtil.formatCurrency(amt), false);
        } catch (Exception ex) {
            showSimError(ex.getMessage());
        }
    }

    private void handleWithdraw() {
        simErrorLbl.setVisible(false);
        simErrorLbl.setManaged(false);
        double amt = parseAmount(simAmountField.getText());
        if (amt <= 0) {
            showSimError("Enter a positive amount to withdraw.");
            return;
        }
        try {
            bankingService.withdraw(user, amt, simNoteField.getText());
            simAmountField.clear();
            simNoteField.clear();
            refresh();
            onDataChanged.run();
            ToastNotification.show(toastOverlay, "Withdrew " + SecurityUtil.formatCurrency(amt), false);
        } catch (Exception ex) {
            showSimError(ex.getMessage());
        }
    }

    private double parseAmount(String raw) {
        if (raw == null || raw.isBlank()) return 0.0;
        try {
            return Double.parseDouble(raw.trim().replace(",", ""));
        } catch (NumberFormatException e) {
            return -1.0;
        }
    }

    private void showTransferError(String msg) {
        transferErrorLbl.setText(msg);
        transferErrorLbl.setVisible(true);
        transferErrorLbl.setManaged(true);
    }

    private void showSimError(String msg) {
        simErrorLbl.setText(msg);
        simErrorLbl.setVisible(true);
        simErrorLbl.setManaged(true);
    }
}
