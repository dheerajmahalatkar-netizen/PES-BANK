package com.bank.controller;

import com.bank.model.User;
import com.bank.service.BankingService;
import com.bank.view.CardsLimitsView;
import com.bank.view.DashboardView;
import com.bank.view.FloatingWindowPane;
import com.bank.view.InsightsView;
import com.bank.view.LedgerAuditView;
import com.bank.view.TransfersView;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.TextField;
import javafx.scene.layout.BorderPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Pane;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;

import java.util.LinkedHashMap;
import java.util.Map;

public class MainController extends StackPane {
    private final BankingService bankingService;
    private final User user;
    private final Runnable onLogout;

    private final BorderPane shell = new BorderPane();
    private final Pane desktopCanvas = new Pane();
    private final HBox dockContainer = new HBox(8);
    private final TextField globalSearchField = new TextField();

    private final Map<String, FloatingWindowPane> windows = new LinkedHashMap<>();
    private final Map<String, Boolean> minimizedState = new LinkedHashMap<>();
    private final Map<String, Button> dockButtons = new LinkedHashMap<>();

    private DashboardView dashboardView;
    private TransfersView transfersView;
    private InsightsView insightsView;
    private CardsLimitsView cardsLimitsView;
    private LedgerAuditView ledgerAuditView;

    public MainController(BankingService bankingService, User user, Runnable onLogout) {
        this.bankingService = bankingService;
        this.user = user;
        this.onLogout = onLogout;
        buildDesktopWorkspace();
    }

    private void buildDesktopWorkspace() {
        setStyle("-fx-background-color: linear-gradient(to bottom right, #122B33, #1E434D);");
        desktopCanvas.setStyle("-fx-background-color: transparent;");

        dashboardView = new DashboardView(bankingService, user,
                () -> openOrFocusWindow("transfers"),
                () -> openOrFocusWindow("insights"));
        transfersView = new TransfersView(bankingService, user, this, this::refreshAllViews);
        insightsView = new InsightsView(bankingService, user, this, this::refreshAllViews);
        cardsLimitsView = new CardsLimitsView(bankingService, user, this, this::refreshAllViews);
        ledgerAuditView = new LedgerAuditView(bankingService, user, this);

        // Top Institutional Status & Quick Search Bar
        HBox topBar = new HBox(14);
        topBar.getStyleClass().add("glass-topbar");
        topBar.setAlignment(Pos.CENTER_LEFT);
        topBar.setPadding(new Insets(10, 20, 10, 20));

        Label brand = new Label("PES BANK  ·  COMMERCIAL WORKSPACE");
        brand.setStyle("-fx-font-size: 13.5px; -fx-font-weight: 700; -fx-text-fill: #7CE0E6;");

        Region topSpacer = new Region();
        HBox.setHgrow(topSpacer, Priority.ALWAYS);

        globalSearchField.setPromptText("Search ledger transactions...");
        globalSearchField.setPrefWidth(240);
        globalSearchField.setOnAction(e -> {
            openOrFocusWindow("audit");
            ledgerAuditView.setGlobalSearch(globalSearchField.getText());
        });

        Button tileBtn = new Button("Cascade Windows");
        tileBtn.getStyleClass().add("btn-cyan-outline");
        tileBtn.setOnAction(e -> cascadeWindows());

        Label userLbl = new Label(user.getFullName() + " (" + user.getRole() + ")");
        userLbl.setStyle("-fx-font-size: 12px; -fx-font-weight: 600; -fx-text-fill: #E2E8F0;");

        Button logoutBtn = new Button("Sign Out");
        logoutBtn.getStyleClass().add("btn-cyan-outline");
        logoutBtn.setOnAction(e -> onLogout.run());

        topBar.getChildren().addAll(brand, topSpacer, globalSearchField, tileBtn, userLbl, logoutBtn);

        // Bottom Floating OS Dock
        HBox dockWrapper = new HBox();
        dockWrapper.setAlignment(Pos.CENTER);
        dockWrapper.setPadding(new Insets(8, 16, 14, 16));
        dockContainer.getStyleClass().add("floating-dock");
        dockContainer.setAlignment(Pos.CENTER);
        dockContainer.setPadding(new Insets(8, 14, 8, 14));

        addDockLauncher("dashboard", "Executive Dashboard", dashboardView, 28, 24, 820, 560);
        addDockLauncher("transfers", "Transfers & Fraud Shield", transfersView, 90, 54, 800, 560);
        addDockLauncher("insights", "Cashflow Copilot", insightsView, 150, 74, 780, 540);
        addDockLauncher("cards", "Virtual Card & Limits", cardsLimitsView, 210, 94, 760, 480);
        addDockLauncher("audit", "Ledger & Audit Logs", ledgerAuditView, 270, 114, 860, 540);

        dockWrapper.getChildren().add(dockContainer);

        shell.setTop(topBar);
        shell.setCenter(desktopCanvas);
        shell.setBottom(dockWrapper);

        getChildren().add(shell);

        // Open Executive Dashboard on launch
        openOrFocusWindow("dashboard");
    }

    private void addDockLauncher(String id, String title, Node content,
                                 double x, double y, double w, double h) {
        Button dockBtn = new Button(title);
        dockBtn.getStyleClass().add("dock-btn");
        dockBtn.setOnAction(e -> toggleOrFocusFromDock(id));
        dockButtons.put(id, dockBtn);
        dockContainer.getChildren().add(dockBtn);

        FloatingWindowPane win = new FloatingWindowPane(
                id, title, content, desktopCanvas, x, y, w, h,
                () -> updateDockBadges(id),
                () -> minimizeWindow(id),
                () -> closeWindow(id)
        );
        windows.put(id, win);
        minimizedState.put(id, false);
    }

    private void openOrFocusWindow(String id) {
        FloatingWindowPane win = windows.get(id);
        if (win == null) return;
        if (!desktopCanvas.getChildren().contains(win)) {
            desktopCanvas.getChildren().add(win);
        }
        win.setVisible(true);
        win.setManaged(true);
        minimizedState.put(id, false);
        win.toFront();
        updateDockBadges(id);
    }

    private void toggleOrFocusFromDock(String id) {
        FloatingWindowPane win = windows.get(id);
        if (win == null) return;
        if (!desktopCanvas.getChildren().contains(win) || Boolean.TRUE.equals(minimizedState.get(id))) {
            openOrFocusWindow(id);
        } else {
            win.toFront();
            updateDockBadges(id);
        }
    }

    private void minimizeWindow(String id) {
        FloatingWindowPane win = windows.get(id);
        if (win == null) return;
        win.setVisible(false);
        win.setManaged(false);
        minimizedState.put(id, true);
        updateDockBadges(null);
    }

    private void closeWindow(String id) {
        FloatingWindowPane win = windows.get(id);
        if (win == null) return;
        desktopCanvas.getChildren().remove(win);
        minimizedState.put(id, false);
        updateDockBadges(null);
    }

    private void cascadeWindows() {
        int i = 0;
        for (Map.Entry<String, FloatingWindowPane> entry : windows.entrySet()) {
            FloatingWindowPane win = entry.getValue();
            if (desktopCanvas.getChildren().contains(win)) {
                win.setVisible(true);
                win.setManaged(true);
                minimizedState.put(entry.getKey(), false);
                win.setLayoutX(28 + i * 38);
                win.setLayoutY(22 + i * 32);
                win.toFront();
                i++;
            }
        }
    }

    private void updateDockBadges(String focusedId) {
        dockButtons.forEach((id, btn) -> {
            btn.getStyleClass().removeAll("dock-btn-active", "dock-btn-min");
            boolean open = desktopCanvas.getChildren().contains(windows.get(id));
            boolean isMin = Boolean.TRUE.equals(minimizedState.get(id));
            if (id.equals(focusedId) && open && !isMin) {
                btn.getStyleClass().add("dock-btn-active");
            } else if (open && isMin) {
                btn.getStyleClass().add("dock-btn-min");
            }
        });
    }

    private void refreshAllViews() {
        dashboardView.refresh();
        transfersView.refresh();
        insightsView.refresh();
        cardsLimitsView.refresh();
        ledgerAuditView.refresh();
    }
}
