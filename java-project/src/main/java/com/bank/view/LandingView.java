package com.bank.view;

import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.layout.BorderPane;
import javafx.scene.layout.GridPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.scene.shape.Circle;
import javafx.scene.shape.Polygon;
import javafx.scene.shape.SVGPath;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

public class LandingView extends StackPane {
    private final Runnable onLaunchDemo;
    private final Runnable onOpenAuth;
    private final VBox infoOverlay = new VBox(12);
    private final Label infoTitle = new Label();
    private final Label infoBody = new Label();

    public LandingView(Runnable onLaunchDemo, Runnable onOpenAuth) {
        this.onLaunchDemo = onLaunchDemo;
        this.onOpenAuth = onOpenAuth;
        buildUI();
    }

    private void buildUI() {
        setStyle("-fx-background-color: linear-gradient(to bottom right, #122B33, #1E434D);");

        // Decorative 6x4 Dot Matrix (Upper Right)
        GridPane dotMatrix = new GridPane();
        dotMatrix.setHgap(12);
        dotMatrix.setVgap(12);
        for (int r = 0; r < 4; r++) {
            for (int c = 0; c < 6; c++) {
                Circle dot = new Circle(2.5, Color.web("#7CE0E6", 0.55));
                dotMatrix.add(dot, c, r);
            }
        }
        StackPane.setAlignment(dotMatrix, Pos.TOP_RIGHT);
        StackPane.setMargin(dotMatrix, new Insets(96, 48, 0, 0));

        // Decorative Bottom-Right Diagonal Geometric Ribbons
        Polygon ribbonBack = new Polygon(0, 180, 260, 0, 260, 180);
        ribbonBack.setFill(Color.web("#387D87", 0.75));
        Polygon ribbonFront = new Polygon(80, 180, 260, 50, 260, 180);
        ribbonFront.setFill(Color.web("#7CE0E6", 0.85));
        StackPane ribbons = new StackPane(ribbonBack, ribbonFront);
        ribbons.setMaxSize(260, 180);
        ribbons.setMouseTransparent(true);
        StackPane.setAlignment(ribbons, Pos.BOTTOM_RIGHT);

        BorderPane layout = new BorderPane();
        layout.setPadding(new Insets(28, 48, 28, 48));

        // Top Navigation Bar
        HBox topNav = new HBox(24);
        topNav.setAlignment(Pos.CENTER_LEFT);

        HBox brandBox = new HBox(10);
        brandBox.setAlignment(Pos.CENTER_LEFT);
        SVGPath pillarIcon = new SVGPath();
        pillarIcon.setContent("M12 2L2 7v2h20V7L12 2zM4 11v8h3v-8H4zm6 0v8h4v-8h-4zm7 0v8h3v-8h-3zM2 21v2h20v-2H2z");
        pillarIcon.setFill(Color.web("#7CE0E6"));
        Label brandTitle = new Label("PES BANK");
        brandTitle.setStyle("-fx-font-size: 20px; -fx-font-weight: 700; -fx-text-fill: #FFFFFF;");
        brandBox.getChildren().addAll(pillarIcon, brandTitle);

        Region navSpacer = new Region();
        HBox.setHgrow(navSpacer, Priority.ALWAYS);

        Button homeBtn = navLink("Home", true);
        Button aboutBtn = navLink("About Us", false);
        Button serviceBtn = navLink("Service", false);
        Button contactBtn = navLink("Contact Us", false);

        homeBtn.setOnAction(e -> hideInfo());
        aboutBtn.setOnAction(e -> showInfo("About PES BANK",
                "PES BANK delivers institutional treasury management, local SQLite ACID double-entry ledgers, and behavioral fraud telemetry designed for modern commercial finance."));
        serviceBtn.setOnAction(e -> showInfo("Digital Banking Services",
                "Commercial Checking · Virtual Debit Cards & Velocity Limits · Real-Time Z-Score Fraud Shield · 30-Day Linear-Regression Cashflow Copilot."));
        contactBtn.setOnAction(e -> showInfo("Commercial Desk & Support",
                "24/7 Treasury Operations · desk@pesbank.io · Bengaluru Financial District, Tower B · Toll-Free 1800-209-4480."));

        Button portalBtn = new Button("Client Portal / Login");
        portalBtn.getStyleClass().add("btn-cyan-pill");
        portalBtn.setOnAction(e -> onOpenAuth.run());

        topNav.getChildren().addAll(brandBox, navSpacer, homeBtn, aboutBtn, serviceBtn, contactBtn, portalBtn);

        // Hero Section (Left-Aligned with 3px #7CE0E6 Vertical Accent Line)
        VBox heroContainer = new VBox(22);
        heroContainer.setAlignment(Pos.CENTER_LEFT);
        heroContainer.setMaxWidth(680);

        HBox headlineBlock = new HBox(20);
        headlineBlock.setAlignment(Pos.CENTER_LEFT);

        Region verticalAccent = new Region();
        verticalAccent.setPrefWidth(3);
        verticalAccent.setMinWidth(3);
        verticalAccent.setMaxWidth(3);
        verticalAccent.setStyle("-fx-background-color: #7CE0E6;");

        VBox titles = new VBox(4);
        Label heroMain = new Label("Commercial Bank");
        heroMain.setStyle("-fx-font-size: 52px; -fx-font-weight: 700; -fx-text-fill: #FFFFFF;");
        Label heroSub = new Label("Digital Banking Suite");
        heroSub.setStyle("-fx-font-size: 28px; -fx-font-weight: 600; -fx-text-fill: #7CE0E6;");
        titles.getChildren().addAll(heroMain, heroSub);

        headlineBlock.getChildren().addAll(verticalAccent, titles);

        Label tagline = new Label("Building Trusted Financial Solutions for a Better Tomorrow.");
        tagline.setStyle("-fx-font-size: 17px; -fx-text-fill: #E2E8F0;");
        tagline.setWrapText(true);

        HBox ctaRow = new HBox(14);
        Button demoBtn = new Button("Launch Demo Workspace");
        demoBtn.getStyleClass().add("btn-cyan-solid");
        demoBtn.setOnAction(e -> onLaunchDemo.run());

        Button authBtn = new Button("Sign In / Authorize");
        authBtn.getStyleClass().add("btn-cyan-outline");
        authBtn.setOnAction(e -> onOpenAuth.run());

        ctaRow.getChildren().addAll(demoBtn, authBtn);

        // Inline Info Panel for About/Service/Contact links
        infoOverlay.setPadding(new Insets(16));
        infoOverlay.setStyle("-fx-background-color: rgba(15, 35, 42, 0.88); -fx-border-color: rgba(124, 224, 230, 0.35); -fx-border-radius: 10; -fx-background-radius: 10;");
        infoTitle.setStyle("-fx-font-size: 15px; -fx-font-weight: 700; -fx-text-fill: #7CE0E6;");
        infoBody.setStyle("-fx-font-size: 13px; -fx-text-fill: #E2E8F0;");
        infoBody.setWrapText(true);
        infoOverlay.getChildren().addAll(infoTitle, infoBody);
        infoOverlay.setVisible(false);
        infoOverlay.setManaged(false);

        heroContainer.getChildren().addAll(headlineBlock, tagline, ctaRow, infoOverlay);

        // Footer Metadata
        HBox footer = new HBox(18);
        footer.setAlignment(Pos.CENTER_LEFT);
        String todayStr = LocalDate.now().format(DateTimeFormatter.ofPattern("MMMM dd, yyyy"));
        Label urlLbl = new Label("www.pesbank.io  ·  " + todayStr);
        urlLbl.setStyle("-fx-font-size: 12.5px; -fx-text-fill: #94A3B8; -fx-font-weight: 600;");
        footer.getChildren().add(urlLbl);

        layout.setTop(topNav);
        layout.setCenter(heroContainer);
        layout.setBottom(footer);

        getChildren().addAll(dotMatrix, ribbons, layout);
    }

    private Button navLink(String text, boolean active) {
        Button b = new Button(text);
        b.setStyle("-fx-background-color: transparent; -fx-font-size: 13.5px; -fx-font-weight: 600; -fx-cursor: hand; -fx-text-fill: "
                + (active ? "#7CE0E6" : "#E2E8F0") + ";");
        return b;
    }

    private void showInfo(String title, String body) {
        infoTitle.setText(title);
        infoBody.setText(body);
        infoOverlay.setVisible(true);
        infoOverlay.setManaged(true);
    }

    private void hideInfo() {
        infoOverlay.setVisible(false);
        infoOverlay.setManaged(false);
    }
}
