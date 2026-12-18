package com.bank.view;

import com.bank.model.RiskAssessment;
import com.bank.service.SecurityUtil;
import javafx.animation.KeyFrame;
import javafx.animation.Timeline;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Scene;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.PasswordField;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.VBox;
import javafx.stage.Modality;
import javafx.stage.Stage;
import javafx.stage.Window;
import javafx.util.Duration;

import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

public class StepUpModal {

    public static boolean promptVerification(Window owner, String expectedPin, String recipientName,
                                             double amount, RiskAssessment assessment) {
        AtomicBoolean verified = new AtomicBoolean(false);
        AtomicInteger secondsLeft = new AtomicInteger(120);
        AtomicInteger failedAttempts = new AtomicInteger(0);

        Stage dialog = new Stage();
        dialog.initOwner(owner);
        dialog.initModality(Modality.APPLICATION_MODAL);
        dialog.setTitle("PES BANK — Step-Up Security Verification");
        dialog.setResizable(false);

        VBox root = new VBox(16);
        root.setPadding(new Insets(24));
        root.setStyle("-fx-background-color: #0F232A; -fx-border-color: rgba(124, 224, 230, 0.35); -fx-border-width: 1.5;");
        root.setPrefWidth(470);

        HBox topRow = new HBox();
        topRow.setAlignment(Pos.CENTER_LEFT);
        Label kicker = new Label("BEHAVIORAL FRAUD SHIELD INTERCEPT");
        kicker.setStyle("-fx-font-size: 11px; -fx-font-weight: 700; -fx-text-fill: #F87171;");
        Region topSp = new Region();
        HBox.setHgrow(topSp, Priority.ALWAYS);
        Label timerLbl = new Label("Expires in 120s");
        timerLbl.setStyle("-fx-font-size: 11.5px; -fx-font-weight: 700; -fx-text-fill: #7CE0E6;");
        topRow.getChildren().addAll(kicker, topSp, timerLbl);

        Label title = new Label("Authorize High-Risk Transfer (" + assessment.getScore() + "/100)");
        title.setStyle("-fx-font-size: 19px; -fx-font-weight: 700; -fx-text-fill: #FFFFFF;");

        Label summary = new Label(String.format(
                "Sending %s to %s triggered behavioral risk thresholds above 65.",
                SecurityUtil.formatCurrency(amount), recipientName));
        summary.setWrapText(true);
        summary.setStyle("-fx-font-size: 13px; -fx-text-fill: #CBD5E1;");

        VBox reasonsBox = new VBox(6);
        reasonsBox.setPadding(new Insets(12));
        reasonsBox.setStyle("-fx-background-color: rgba(127, 29, 29, 0.45); -fx-border-color: rgba(248, 113, 113, 0.45); -fx-border-radius: 8; -fx-background-radius: 8;");
        for (String r : assessment.getReasons()) {
            Label item = new Label("• " + r);
            item.setWrapText(true);
            item.setStyle("-fx-font-size: 12px; -fx-text-fill: #FECACA; -fx-font-weight: 600;");
            reasonsBox.getChildren().add(item);
        }

        Label otpHint = new Label("Enter 4-digit Security PIN (Demo PIN: " + expectedPin + ") or OTP (4829):");
        otpHint.setWrapText(true);
        otpHint.setStyle("-fx-font-size: 12.5px; -fx-font-weight: 600; -fx-text-fill: #E2E8F0;");

        PasswordField pinField = new PasswordField();
        pinField.setPromptText("Enter Security PIN or OTP 4829");

        Label errorLabel = new Label();
        errorLabel.getStyleClass().add("error-inline");
        errorLabel.setVisible(false);
        errorLabel.setManaged(false);

        HBox actions = new HBox(10);
        actions.setAlignment(Pos.CENTER_RIGHT);

        Button cancelBtn = new Button("Cancel Transfer");
        cancelBtn.getStyleClass().add("btn-cyan-outline");

        Button verifyBtn = new Button("Authorize & Settle");
        verifyBtn.getStyleClass().add("btn-cyan-solid");

        Timeline countdown = new Timeline(new KeyFrame(Duration.seconds(1), ev -> {
            int rem = secondsLeft.decrementAndGet();
            timerLbl.setText("Expires in " + Math.max(0, rem) + "s");
            if (rem <= 0) {
                verified.set(false);
                dialog.close();
            }
        }));
        countdown.setCycleCount(120);
        countdown.play();

        cancelBtn.setOnAction(e -> {
            countdown.stop();
            verified.set(false);
            dialog.close();
        });

        verifyBtn.setOnAction(e -> {
            String entered = pinField.getText() == null ? "" : pinField.getText().trim();
            if (entered.equals(expectedPin) || entered.equals("4829")) {
                countdown.stop();
                verified.set(true);
                dialog.close();
            } else {
                int fails = failedAttempts.incrementAndGet();
                if (fails >= 3) {
                    errorLabel.setText("Security lockout: 3 failed attempts. Challenge aborted.");
                    verifyBtn.setDisable(true);
                    pinField.setDisable(true);
                } else {
                    errorLabel.setText("Invalid PIN/OTP (" + (3 - fails) + " attempts remaining). Use " + expectedPin + " or 4829.");
                }
                errorLabel.setVisible(true);
                errorLabel.setManaged(true);
                pinField.getStyleClass().add("input-error");
            }
        });

        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);
        actions.getChildren().addAll(spacer, cancelBtn, verifyBtn);
        root.getChildren().addAll(topRow, title, summary, reasonsBox, otpHint, pinField, errorLabel, actions);

        Scene scene = new Scene(root);
        var cssUrl = StepUpModal.class.getResource("/styles.css");
        if (cssUrl != null) scene.getStylesheets().add(cssUrl.toExternalForm());
        dialog.setScene(scene);
        dialog.showAndWait();
        countdown.stop();

        return verified.get();
    }
}
