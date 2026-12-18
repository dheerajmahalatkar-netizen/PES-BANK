package com.bank;

import com.bank.controller.MainController;
import com.bank.dao.DatabaseManager;
import com.bank.model.User;
import com.bank.service.BankingService;
import com.bank.view.LandingView;
import com.bank.view.LoginView;
import javafx.application.Application;
import javafx.scene.Scene;
import javafx.scene.layout.StackPane;
import javafx.stage.Stage;

public class App extends Application {
    private BankingService bankingService;
    private StackPane rootContainer;

    @Override
    public void start(Stage primaryStage) {
        DatabaseManager.initializeSchemaAndSeed();
        this.bankingService = new BankingService();
        this.rootContainer = new StackPane();

        showLandingView();

        Scene scene = new Scene(rootContainer, 1340, 860);
        var cssUrl = getClass().getResource("/styles.css");
        if (cssUrl != null) {
            scene.getStylesheets().add(cssUrl.toExternalForm());
        }

        primaryStage.setTitle("PES BANK — Commercial Bank & Digital Banking Suite");
        primaryStage.setMinWidth(1100);
        primaryStage.setMinHeight(720);
        primaryStage.setScene(scene);
        primaryStage.show();
    }

    private void showLandingView() {
        LandingView landingView = new LandingView(
                () -> showMainWorkspace(bankingService.quickDemoLogin()),
                this::showLoginView
        );
        rootContainer.getChildren().setAll(landingView);
    }

    private void showLoginView() {
        LoginView loginView = new LoginView(
                bankingService,
                this::showMainWorkspace,
                this::showLandingView
        );
        rootContainer.getChildren().setAll(loginView);
    }

    private void showMainWorkspace(User user) {
        MainController controller = new MainController(bankingService, user, this::showLandingView);
        rootContainer.getChildren().setAll(controller);
    }

    public static void main(String[] args) {
        launch(args);
    }
}
