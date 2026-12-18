package com.bank.view;

import com.bank.model.User;
import com.bank.service.BankingService;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.Label;
import javafx.scene.control.PasswordField;
import javafx.scene.control.TextField;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.VBox;

import java.util.Optional;
import java.util.function.Consumer;

public class LoginView extends HBox {
    private final BankingService bankingService;
    private final Consumer<User> onAuthenticated;
    private final Runnable onBackToLanding;
    private boolean registerMode = false;

    private final TextField nameField = new TextField();
    private final TextField emailField = new TextField();
    private final PasswordField passwordField = new PasswordField();
    private final PasswordField pinField = new PasswordField();
    private final ComboBox<String> roleSelector = new ComboBox<>();
    private final Label errorLabel = new Label();
    private final VBox nameBox = new VBox(6);
    private final VBox pinBox = new VBox(6);
    private final Label formHeading = new Label("PES BANK Client Authorization");
    private final Button submitBtn = new Button("Sign In");
    private final Button tabSignIn = new Button("Sign In");
    private final Button tabRegister = new Button("Open New Account");

    public LoginView(BankingService bankingService, Consumer<User> onAuthenticated, Runnable onBackToLanding) {
        this.bankingService = bankingService;
        this.onAuthenticated = onAuthenticated;
        this.onBackToLanding = onBackToLanding;
        buildUI();
    }

    private void buildUI() {
        setStyle("-fx-background-color: linear-gradient(to bottom right, #122B33, #1E434D);");
        setFillHeight(true);

        // Left Panel: Real-Time System Security Telemetry
        VBox leftPane = new VBox(18);
        leftPane.setPrefWidth(460);
        leftPane.setPadding(new Insets(44));
        leftPane.setAlignment(Pos.CENTER_LEFT);
        leftPane.setStyle("-fx-background-color: rgba(15, 35, 42, 0.85); -fx-border-color: transparent rgba(124, 224, 230, 0.2) transparent transparent; -fx-border-width: 1;");

        Button backBtn = new Button("← Back to PES BANK Home");
        backBtn.setStyle("-fx-background-color: transparent; -fx-text-fill: #7CE0E6; -fx-font-size: 12.5px; -fx-font-weight: 600; -fx-cursor: hand; -fx-padding: 0;");
        backBtn.setOnAction(e -> onBackToLanding.run());

        Label brand = new Label("PES BANK");
        brand.setStyle("-fx-font-size: 28px; -fx-font-weight: 700; -fx-text-fill: #FFFFFF;");

        Label headline = new Label("Institutional Authentication & Fraud Shield Gateway");
        headline.setWrapText(true);
        headline.setStyle("-fx-font-size: 21px; -fx-font-weight: 600; -fx-text-fill: #7CE0E6;");

        VBox telemetryBox = new VBox(10);
        telemetryBox.setPadding(new Insets(16));
        telemetryBox.setStyle("-fx-background-color: rgba(30, 67, 77, 0.55); -fx-border-color: rgba(124, 224, 230, 0.25); -fx-border-radius: 10; -fx-background-radius: 10;");
        telemetryBox.getChildren().addAll(
                telemetryRow("Encryption Cipher", "SHA-256 + 16-byte CSPRNG Salt"),
                telemetryRow("Fraud Shield Node", "ACTIVE · Z-Score & Velocity"),
                telemetryRow("Ledger Engine", "Embedded SQLite ACID Vault")
        );

        VBox demoCard = new VBox(8);
        demoCard.setPadding(new Insets(16));
        demoCard.setStyle("-fx-background-color: rgba(15, 35, 42, 0.9); -fx-border-color: rgba(124, 224, 230, 0.35); -fx-border-radius: 10; -fx-background-radius: 10;");
        Label demoTitle = new Label("Commercial Tier Evaluation Account");
        demoTitle.setStyle("-fx-font-size: 12px; -fx-font-weight: 700; -fx-text-fill: #7CE0E6;");
        Label demoCreds = new Label("Email: arjun@pesbank.io  |  Password: Demo@1234\nSecurity PIN: 1234  |  30-day live ledger pre-seeded");
        demoCreds.setStyle("-fx-font-size: 12px; -fx-text-fill: #CBD5E1;");
        demoCard.getChildren().addAll(demoTitle, demoCreds);

        Region leftSpacer = new Region();
        VBox.setVgrow(leftSpacer, Priority.ALWAYS);
        leftPane.getChildren().addAll(backBtn, brand, headline, telemetryBox, leftSpacer, demoCard);

        // Right Glassmorphic Auth Gateway
        VBox rightWrapper = new VBox();
        rightWrapper.setAlignment(Pos.CENTER);
        HBox.setHgrow(rightWrapper, Priority.ALWAYS);
        rightWrapper.setPadding(new Insets(40));

        VBox formCard = new VBox(14);
        formCard.getStyleClass().add("glass-card");
        formCard.setPadding(new Insets(30));
        formCard.setMaxWidth(440);

        HBox tabs = new HBox(8);
        tabSignIn.getStyleClass().addAll("btn-chip", "btn-chip-active");
        tabRegister.getStyleClass().add("btn-chip");
        tabSignIn.setOnAction(e -> setMode(false));
        tabRegister.setOnAction(e -> setMode(true));
        tabs.getChildren().addAll(tabSignIn, tabRegister);

        formHeading.setStyle("-fx-font-size: 20px; -fx-font-weight: 700; -fx-text-fill: #FFFFFF;");

        Label roleLbl = new Label("ACCESS ROLE");
        roleLbl.getStyleClass().add("micro-label-light");
        roleSelector.getItems().addAll("Retail Client (CUSTOMER)", "Compliance Admin (ADMIN)");
        roleSelector.setValue("Retail Client (CUSTOMER)");
        roleSelector.setMaxWidth(Double.MAX_VALUE);

        Label nameLbl = new Label("FULL LEGAL NAME");
        nameLbl.getStyleClass().add("micro-label-light");
        nameField.setPromptText("e.g. Ananya Verma");
        nameBox.getChildren().addAll(nameLbl, nameField);
        nameBox.setVisible(false);
        nameBox.setManaged(false);

        Label emailLbl = new Label("EMAIL ADDRESS");
        emailLbl.getStyleClass().add("micro-label-light");
        emailField.setPromptText("arjun@pesbank.io");

        Label passLbl = new Label("PASSWORD");
        passLbl.getStyleClass().add("micro-label-light");
        passwordField.setPromptText("Enter password");

        Label pinLbl = new Label("4-DIGIT SECURITY PIN");
        pinLbl.getStyleClass().add("micro-label-light");
        pinField.setPromptText("e.g. 1234");
        pinBox.getChildren().addAll(pinLbl, pinField);
        pinBox.setVisible(false);
        pinBox.setManaged(false);

        errorLabel.getStyleClass().add("error-inline");
        errorLabel.setWrapText(true);
        errorLabel.setVisible(false);
        errorLabel.setManaged(false);

        submitBtn.getStyleClass().add("btn-cyan-solid");
        submitBtn.setMaxWidth(Double.MAX_VALUE);
        submitBtn.setOnAction(e -> handleSubmit());

        Button demoBtn = new Button("Instant Demo Login (Arjun Mehta — Commercial Tier)");
        demoBtn.getStyleClass().add("btn-cyan-outline");
        demoBtn.setMaxWidth(Double.MAX_VALUE);
        demoBtn.setOnAction(e -> onAuthenticated.accept(bankingService.quickDemoLogin()));

        formCard.getChildren().addAll(
                tabs, formHeading,
                new VBox(6, roleLbl, roleSelector),
                nameBox,
                new VBox(6, emailLbl, emailField),
                new VBox(6, passLbl, passwordField),
                pinBox,
                errorLabel,
                submitBtn,
                demoBtn
        );

        rightWrapper.getChildren().add(formCard);
        getChildren().addAll(leftPane, rightWrapper);
    }

    private HBox telemetryRow(String key, String value) {
        HBox row = new HBox();
        Label k = new Label(key);
        k.setStyle("-fx-font-size: 11.5px; -fx-text-fill: #94A3B8; -fx-font-weight: 600;");
        Region sp = new Region();
        HBox.setHgrow(sp, Priority.ALWAYS);
        Label v = new Label(value);
        v.setStyle("-fx-font-size: 11.5px; -fx-text-fill: #7CE0E6; -fx-font-weight: 700;");
        row.getChildren().addAll(k, sp, v);
        return row;
    }

    private void setMode(boolean isRegister) {
        this.registerMode = isRegister;
        clearError();
        nameBox.setVisible(isRegister);
        nameBox.setManaged(isRegister);
        pinBox.setVisible(isRegister);
        pinBox.setManaged(isRegister);
        formHeading.setText(isRegister ? "Open PES BANK Account" : "PES BANK Client Authorization");
        submitBtn.setText(isRegister ? "Create Account & Issue Virtual Card" : "Sign In");
        tabSignIn.getStyleClass().remove("btn-chip-active");
        tabRegister.getStyleClass().remove("btn-chip-active");
        if (isRegister) tabRegister.getStyleClass().add("btn-chip-active");
        else tabSignIn.getStyleClass().add("btn-chip-active");
    }

    private void handleSubmit() {
        clearError();
        String email = emailField.getText() == null ? "" : emailField.getText().trim();
        String password = passwordField.getText() == null ? "" : passwordField.getText();

        if (email.isEmpty() || !email.contains("@")) {
            showError("Please enter a valid email address.");
            return;
        }
        if (password.length() < 6) {
            showError("Password must be at least 6 characters.");
            return;
        }

        if (registerMode) {
            String fullName = nameField.getText() == null ? "" : nameField.getText().trim();
            String pin = pinField.getText() == null ? "" : pinField.getText().trim();
            if (fullName.length() < 2) {
                showError("Please enter your full legal name.");
                return;
            }
            if (!pin.matches("\\d{4}")) {
                showError("Security PIN must be exactly 4 digits.");
                return;
            }
            try {
                onAuthenticated.accept(bankingService.register(fullName, email, password, pin));
            } catch (IllegalArgumentException ex) {
                showError(ex.getMessage());
            }
        } else {
            Optional<User> opt = bankingService.login(email, password);
            if (opt.isPresent()) {
                onAuthenticated.accept(opt.get());
            } else {
                showError("Invalid email or password. Use Instant Demo Login to enter immediately.");
            }
        }
    }

    private void showError(String msg) {
        errorLabel.setText(msg);
        errorLabel.setVisible(true);
        errorLabel.setManaged(true);
    }

    private void clearError() {
        errorLabel.setVisible(false);
        errorLabel.setManaged(false);
    }
}
