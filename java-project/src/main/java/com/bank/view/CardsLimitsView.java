package com.bank.view;

import com.bank.model.Account;
import com.bank.model.User;
import com.bank.service.BankingService;
import com.bank.service.SecurityUtil;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.ScrollPane;
import javafx.scene.control.Slider;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;

public class CardsLimitsView extends ScrollPane {
    private final BankingService bankingService;
    private final User user;
    private final StackPane toastOverlay;
    private final Runnable onDataChanged;

    private boolean revealCard = false;
    private final VBox container = new VBox(20);

    public CardsLimitsView(BankingService bankingService, User user,
                           StackPane toastOverlay, Runnable onDataChanged) {
        this.bankingService = bankingService;
        this.user = user;
        this.toastOverlay = toastOverlay;
        this.onDataChanged = onDataChanged;

        setFitToWidth(true);
        getStyleClass().add("scroll-pane");
        container.setPadding(new Insets(24));
        setContent(container);
        refresh();
    }

    public void refresh() {
        container.getChildren().clear();
        Account acc = bankingService.getAccount(user.getId());

        HBox layout = new HBox(24);

        // Virtual Debit Card Widget
        VBox cardColumn = new VBox(16);
        cardColumn.setPrefWidth(400);

        VBox virtualCard = new VBox(22);
        virtualCard.getStyleClass().add(acc.isCardFrozen() ? "card-frozen" : "card-dark");
        virtualCard.setPadding(new Insets(24));

        HBox cardTop = new HBox();
        cardTop.setAlignment(Pos.CENTER_LEFT);
        Label bankBrand = new Label("PES BANK Virtual Debit");
        bankBrand.setStyle("-fx-font-size: 14px; -fx-font-weight: 700; -fx-text-fill: #FFFFFF;");
        Region sp = new Region();
        HBox.setHgrow(sp, Priority.ALWAYS);
        Label statusLbl = new Label(acc.isCardFrozen() ? "FROZEN" : "ACTIVE");
        statusLbl.setStyle("-fx-font-size: 11px; -fx-font-weight: 700; -fx-text-fill: "
                + (acc.isCardFrozen() ? "#FECACA" : "#34D399") + ";");
        cardTop.getChildren().addAll(bankBrand, sp, statusLbl);

        Label cardNumberLbl = new Label(revealCard ? formatCardGroups(acc.getCardNumber()) : acc.getMaskedCardNumber());
        cardNumberLbl.setStyle("-fx-font-size: 20px; -fx-font-weight: 700; -fx-text-fill: #F8FAFC; -fx-font-family: 'Consolas', monospace;");

        HBox cardBottom = new HBox(28);
        VBox holderBox = new VBox(2);
        Label hTitle = new Label("CARDHOLDER");
        hTitle.setStyle("-fx-font-size: 10px; -fx-text-fill: #94A3B8; -fx-font-weight: 600;");
        Label hVal = new Label(user.getFullName().toUpperCase());
        hVal.setStyle("-fx-font-size: 12.5px; -fx-text-fill: #FFFFFF; -fx-font-weight: 600;");
        holderBox.getChildren().addAll(hTitle, hVal);

        VBox expBox = new VBox(2);
        Label eTitle = new Label("EXPIRES");
        eTitle.setStyle("-fx-font-size: 10px; -fx-text-fill: #94A3B8; -fx-font-weight: 600;");
        Label eVal = new Label(acc.getCardExpiry());
        eVal.setStyle("-fx-font-size: 12.5px; -fx-text-fill: #FFFFFF; -fx-font-weight: 600;");
        expBox.getChildren().addAll(eTitle, eVal);

        VBox cvvBox = new VBox(2);
        Label cTitle = new Label("CVV");
        cTitle.setStyle("-fx-font-size: 10px; -fx-text-fill: #94A3B8; -fx-font-weight: 600;");
        Label cVal = new Label(revealCard ? acc.getCardCvv() : "•••");
        cVal.setStyle("-fx-font-size: 12.5px; -fx-text-fill: #FFFFFF; -fx-font-weight: 600;");
        cvvBox.getChildren().addAll(cTitle, cVal);

        cardBottom.getChildren().addAll(holderBox, expBox, cvvBox);
        virtualCard.getChildren().addAll(cardTop, cardNumberLbl, cardBottom);

        HBox cardBtns = new HBox(10);
        Button revealBtn = new Button(revealCard ? "Hide Card Details" : "Reveal Card Details");
        revealBtn.getStyleClass().add("btn-secondary");
        HBox.setHgrow(revealBtn, Priority.ALWAYS);
        revealBtn.setMaxWidth(Double.MAX_VALUE);
        revealBtn.setOnAction(e -> {
            revealCard = !revealCard;
            refresh();
        });

        Button freezeBtn = new Button(acc.isCardFrozen() ? "Unfreeze Card" : "Freeze Card");
        freezeBtn.getStyleClass().add(acc.isCardFrozen() ? "btn-accent" : "btn-danger");
        HBox.setHgrow(freezeBtn, Priority.ALWAYS);
        freezeBtn.setMaxWidth(Double.MAX_VALUE);
        freezeBtn.setOnAction(e -> {
            boolean nextFrozen = !acc.isCardFrozen();
            bankingService.updateCardControls(user, acc, nextFrozen, acc.getDailyLimit(), acc.getMonthlyLimit());
            refresh();
            onDataChanged.run();
            ToastNotification.show(toastOverlay, nextFrozen ? "Virtual card frozen immediately." : "Virtual card reactivated.", nextFrozen);
        });

        cardBtns.getChildren().addAll(revealBtn, freezeBtn);
        cardColumn.getChildren().addAll(virtualCard, cardBtns);

        // Right Column: Spending Limits Sliders
        VBox limitsCard = new VBox(18);
        limitsCard.getStyleClass().add("card");
        limitsCard.setPadding(new Insets(24));
        HBox.setHgrow(limitsCard, Priority.ALWAYS);

        Label limTitle = new Label("Spending Limits & Velocity Guardrails");
        limTitle.getStyleClass().add("section-title");
        Label limSub = new Label("Adjust daily and monthly transaction ceilings enforced across withdrawals and transfers.");
        limSub.getStyleClass().add("muted-text");
        limSub.setWrapText(true);

        Label dailyValLbl = new Label("Daily Spending Limit: " + SecurityUtil.formatCurrency(acc.getDailyLimit()));
        dailyValLbl.setStyle("-fx-font-size: 13.5px; -fx-font-weight: 700; -fx-text-fill: #0F172A;");
        Slider dailySlider = new Slider(5000, 150000, acc.getDailyLimit());
        dailySlider.setMajorTickUnit(25000);
        dailySlider.setShowTickMarks(true);
        dailySlider.valueProperty().addListener((obs, o, n) -> {
            double rounded = Math.round(n.doubleValue() / 1000.0) * 1000.0;
            dailyValLbl.setText("Daily Spending Limit: " + SecurityUtil.formatCurrency(rounded));
        });

        Label monthlyValLbl = new Label("Monthly Spending Limit: " + SecurityUtil.formatCurrency(acc.getMonthlyLimit()));
        monthlyValLbl.setStyle("-fx-font-size: 13.5px; -fx-font-weight: 700; -fx-text-fill: #0F172A;");
        Slider monthlySlider = new Slider(25000, 500000, acc.getMonthlyLimit());
        monthlySlider.setMajorTickUnit(100000);
        monthlySlider.setShowTickMarks(true);
        monthlySlider.valueProperty().addListener((obs, o, n) -> {
            double rounded = Math.round(n.doubleValue() / 5000.0) * 5000.0;
            monthlyValLbl.setText("Monthly Spending Limit: " + SecurityUtil.formatCurrency(rounded));
        });

        Button saveLimitsBtn = new Button("Save Limit Preferences");
        saveLimitsBtn.getStyleClass().add("btn-primary");
        saveLimitsBtn.setOnAction(e -> {
            double d = Math.round(dailySlider.getValue() / 1000.0) * 1000.0;
            double m = Math.round(monthlySlider.getValue() / 5000.0) * 5000.0;
            bankingService.updateCardControls(user, acc, acc.isCardFrozen(), d, Math.max(d, m));
            refresh();
            onDataChanged.run();
            ToastNotification.show(toastOverlay, "Card spending limits persisted to SQLite.", false);
        });

        limitsCard.getChildren().addAll(
                limTitle, limSub,
                new VBox(6, dailyValLbl, dailySlider),
                new VBox(6, monthlyValLbl, monthlySlider),
                saveLimitsBtn
        );

        layout.getChildren().addAll(cardColumn, limitsCard);
        container.getChildren().add(layout);
    }

    private String formatCardGroups(String raw) {
        if (raw == null || raw.length() != 16) return raw;
        return raw.substring(0, 4) + " " + raw.substring(4, 8) + " " + raw.substring(8, 12) + " " + raw.substring(12, 16);
    }
}
