package com.bank.view;

import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Cursor;
import javafx.scene.Node;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Pane;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;

public class FloatingWindowPane extends VBox {
    private final String windowId;
    private final String title;
    private final Pane desktopBounds;
    private final Runnable onMinimize;
    private final Runnable onClose;
    private final Runnable onFocus;

    private boolean maximized = false;
    private double prevX, prevY, prevW, prevH;
    private double dragOffsetX, dragOffsetY;
    private double resizeStartX, resizeStartY, resizeStartW, resizeStartH;

    private final Button maxBtn = new Button("□");

    public FloatingWindowPane(String windowId, String title, Node content,
                              Pane desktopBounds, double initX, double initY,
                              double initW, double initH,
                              Runnable onFocus, Runnable onMinimize, Runnable onClose) {
        this.windowId = windowId;
        this.title = title;
        this.desktopBounds = desktopBounds;
        this.onFocus = onFocus;
        this.onMinimize = onMinimize;
        this.onClose = onClose;

        getStyleClass().add("floating-window");
        setLayoutX(initX);
        setLayoutY(initY);
        setPrefSize(initW, initH);
        setMinSize(420, 320);

        // Bring to front on any click inside window
        setOnMousePressed(e -> {
            toFront();
            if (onFocus != null) onFocus.run();
        });

        // Draggable Title Bar
        HBox titleBar = new HBox(10);
        titleBar.getStyleClass().add("window-titlebar");
        titleBar.setAlignment(Pos.CENTER_LEFT);
        titleBar.setPadding(new Insets(10, 14, 10, 16));
        titleBar.setCursor(Cursor.MOVE);

        Label titleLbl = new Label(title);
        titleLbl.getStyleClass().add("window-title");

        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);

        Button minBtn = new Button("—");
        minBtn.getStyleClass().add("win-ctrl-btn");
        minBtn.setOnAction(e -> {
            if (onMinimize != null) onMinimize.run();
        });

        maxBtn.getStyleClass().add("win-ctrl-btn");
        maxBtn.setOnAction(e -> toggleMaximize());

        Button closeBtn = new Button("✕");
        closeBtn.getStyleClass().addAll("win-ctrl-btn", "win-close-btn");
        closeBtn.setOnAction(e -> {
            if (onClose != null) onClose.run();
        });

        titleBar.getChildren().addAll(titleLbl, spacer, minBtn, maxBtn, closeBtn);

        titleBar.setOnMousePressed(e -> {
            toFront();
            if (onFocus != null) onFocus.run();
            if (!maximized) {
                dragOffsetX = e.getSceneX() - getLayoutX();
                dragOffsetY = e.getSceneY() - getLayoutY();
            }
        });

        titleBar.setOnMouseDragged(e -> {
            if (maximized) return;
            double maxX = Math.max(0, desktopBounds.getWidth() - getWidth());
            double maxY = Math.max(0, desktopBounds.getHeight() - 48);
            double nextX = Math.max(0, Math.min(maxX, e.getSceneX() - dragOffsetX));
            double nextY = Math.max(0, Math.min(maxY, e.getSceneY() - dragOffsetY));
            setLayoutX(nextX);
            setLayoutY(nextY);
        });

        StackPane bodyWrapper = new StackPane(content);
        VBox.setVgrow(bodyWrapper, Priority.ALWAYS);

        // Bottom-right resize grip
        HBox footerGrip = new HBox();
        footerGrip.setAlignment(Pos.CENTER_RIGHT);
        footerGrip.setPadding(new Insets(2, 6, 4, 6));
        Label grip = new Label("◢");
        grip.setStyle("-fx-text-fill: #52C7CE; -fx-font-size: 10px;");
        grip.setCursor(Cursor.SE_RESIZE);
        grip.setOnMousePressed(e -> {
            resizeStartX = e.getSceneX();
            resizeStartY = e.getSceneY();
            resizeStartW = getWidth();
            resizeStartH = getHeight();
            e.consume();
        });
        grip.setOnMouseDragged(e -> {
            if (maximized) return;
            double nextW = Math.max(420, Math.min(desktopBounds.getWidth() - getLayoutX(), resizeStartW + (e.getSceneX() - resizeStartX)));
            double nextH = Math.max(320, Math.min(desktopBounds.getHeight() - getLayoutY(), resizeStartH + (e.getSceneY() - resizeStartY)));
            setPrefSize(nextW, nextH);
            e.consume();
        });
        footerGrip.getChildren().add(grip);

        getChildren().addAll(titleBar, bodyWrapper, footerGrip);
    }

    public void toggleMaximize() {
        if (!maximized) {
            prevX = getLayoutX();
            prevY = getLayoutY();
            prevW = getPrefWidth();
            prevH = getPrefHeight();
            setLayoutX(12);
            setLayoutY(12);
            setPrefSize(Math.max(600, desktopBounds.getWidth() - 24), Math.max(420, desktopBounds.getHeight() - 24));
            maximized = true;
            maxBtn.setText("❐");
        } else {
            setLayoutX(prevX);
            setLayoutY(prevY);
            setPrefSize(prevW, prevH);
            maximized = false;
            maxBtn.setText("□");
        }
        toFront();
    }

    public String getWindowId() { return windowId; }
    public String getTitle() { return title; }
}
