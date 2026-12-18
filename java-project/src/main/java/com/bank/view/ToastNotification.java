package com.bank.view;

import javafx.animation.FadeTransition;
import javafx.animation.PauseTransition;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.control.Label;
import javafx.scene.layout.HBox;
import javafx.scene.layout.StackPane;
import javafx.util.Duration;

public final class ToastNotification {

    private ToastNotification() {}

    public static void show(StackPane overlayRoot, String message, boolean isError) {
        if (overlayRoot == null) return;

        HBox box = new HBox(10);
        box.setAlignment(Pos.CENTER_LEFT);
        box.getStyleClass().add("toast-box");
        if (isError) {
            box.setStyle("-fx-background-color: #991B1B; -fx-background-radius: 10; -fx-padding: 12 18 12 18;");
        }
        box.setMaxWidth(420);
        box.setMaxHeight(48);

        Label indicator = new Label(isError ? "ALERT" : "OK");
        indicator.setStyle("-fx-font-size: 10px; -fx-font-weight: 700; -fx-text-fill: "
                + (isError ? "#FECACA" : "#34D399") + ";");

        Label text = new Label(message);
        text.setStyle("-fx-text-fill: #FFFFFF; -fx-font-size: 13px; -fx-font-weight: 600;");
        text.setWrapText(true);

        box.getChildren().addAll(indicator, text);

        StackPane.setAlignment(box, Pos.BOTTOM_RIGHT);
        StackPane.setMargin(box, new Insets(0, 24, 24, 0));
        overlayRoot.getChildren().add(box);

        FadeTransition fadeIn = new FadeTransition(Duration.millis(180), box);
        fadeIn.setFromValue(0.0);
        fadeIn.setToValue(1.0);
        fadeIn.play();

        PauseTransition wait = new PauseTransition(Duration.seconds(3.2));
        wait.setOnFinished(e -> {
            FadeTransition fadeOut = new FadeTransition(Duration.millis(220), box);
            fadeOut.setFromValue(1.0);
            fadeOut.setToValue(0.0);
            fadeOut.setOnFinished(ev -> overlayRoot.getChildren().remove(box));
            fadeOut.play();
        });
        wait.play();
    }
}
