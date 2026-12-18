package com.bank.view;

import com.bank.model.Account;
import com.bank.model.AuditLog;
import com.bank.model.Transaction;
import com.bank.model.User;
import com.bank.service.BankingService;
import com.bank.service.SecurityUtil;
import javafx.beans.property.SimpleStringProperty;
import javafx.collections.FXCollections;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.DatePicker;
import javafx.scene.control.Label;
import javafx.scene.control.TableColumn;
import javafx.scene.control.TableView;
import javafx.scene.control.TextField;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.stage.FileChooser;

import java.io.File;
import java.time.format.DateTimeFormatter;
import java.util.List;

public class LedgerAuditView extends VBox {
    private final BankingService bankingService;
    private final User user;
    private final StackPane toastOverlay;

    private final TextField searchField = new TextField();
    private final ComboBox<String> typeFilter = new ComboBox<>();
    private final DatePicker startDatePicker = new DatePicker();
    private final DatePicker endDatePicker = new DatePicker();

    private final TableView<Transaction> txTable = new TableView<>();
    private final TableView<AuditLog> auditTable = new TableView<>();
    private final VBox ledgerSection = new VBox(14);
    private final VBox auditSection = new VBox(14);

    public LedgerAuditView(BankingService bankingService, User user, StackPane toastOverlay) {
        this.bankingService = bankingService;
        this.user = user;
        this.toastOverlay = toastOverlay;

        setPadding(new Insets(24));
        setSpacing(16);
        buildUI();
        refresh();
    }

    private void buildUI() {
        // Segmented toggle between Transaction Ledger and Security Audit Logs
        HBox modeBar = new HBox(10);
        modeBar.setAlignment(Pos.CENTER_LEFT);
        Button ledgerTab = new Button("Transaction Ledger");
        Button auditTab = new Button("Security Audit Logs");
        ledgerTab.getStyleClass().addAll("btn-chip", "btn-chip-active");
        auditTab.getStyleClass().add("btn-chip");

        ledgerTab.setOnAction(e -> {
            ledgerTab.getStyleClass().add("btn-chip-active");
            auditTab.getStyleClass().remove("btn-chip-active");
            ledgerSection.setVisible(true);
            ledgerSection.setManaged(true);
            auditSection.setVisible(false);
            auditSection.setManaged(false);
        });

        auditTab.setOnAction(e -> {
            auditTab.getStyleClass().add("btn-chip-active");
            ledgerTab.getStyleClass().remove("btn-chip-active");
            auditSection.setVisible(true);
            auditSection.setManaged(true);
            ledgerSection.setVisible(false);
            ledgerSection.setManaged(false);
        });

        modeBar.getChildren().addAll(ledgerTab, auditTab);

        // Ledger Filter Bar
        ledgerSection.getStyleClass().add("card");
        ledgerSection.setPadding(new Insets(20));
        VBox.setVgrow(ledgerSection, Priority.ALWAYS);

        HBox filterBar = new HBox(10);
        filterBar.setAlignment(Pos.CENTER_LEFT);

        searchField.setPromptText("Search merchant, account, or memo...");
        HBox.setHgrow(searchField, Priority.ALWAYS);
        searchField.textProperty().addListener((obs, o, n) -> applyFilters());

        typeFilter.getItems().addAll("ALL", "CREDIT", "DEBIT", "FLAGGED");
        typeFilter.setValue("ALL");
        typeFilter.setOnAction(e -> applyFilters());

        startDatePicker.setPromptText("From date");
        startDatePicker.setPrefWidth(135);
        startDatePicker.setOnAction(e -> applyFilters());

        endDatePicker.setPromptText("To date");
        endDatePicker.setPrefWidth(135);
        endDatePicker.setOnAction(e -> applyFilters());

        Button resetBtn = new Button("Reset");
        resetBtn.getStyleClass().add("btn-secondary");
        resetBtn.setOnAction(e -> {
            searchField.clear();
            typeFilter.setValue("ALL");
            startDatePicker.setValue(null);
            endDatePicker.setValue(null);
            applyFilters();
        });

        Button exportCsvBtn = new Button("Export CSV");
        exportCsvBtn.getStyleClass().add("btn-primary");
        exportCsvBtn.setOnAction(e -> exportCsv());

        filterBar.getChildren().addAll(searchField, typeFilter, startDatePicker, endDatePicker, resetBtn, exportCsvBtn);

        setupTransactionTable();
        VBox.setVgrow(txTable, Priority.ALWAYS);
        ledgerSection.getChildren().addAll(filterBar, txTable);

        // Security Audit Section
        auditSection.getStyleClass().add("card");
        auditSection.setPadding(new Insets(20));
        VBox.setVgrow(auditSection, Priority.ALWAYS);
        auditSection.setVisible(false);
        auditSection.setManaged(false);

        Label auditTitle = new Label("Security & Fraud Shield Audit Trail");
        auditTitle.getStyleClass().add("section-title");
        setupAuditTable();
        VBox.setVgrow(auditTable, Priority.ALWAYS);
        auditSection.getChildren().addAll(auditTitle, auditTable);

        getChildren().addAll(modeBar, ledgerSection, auditSection);
    }

    private void setupTransactionTable() {
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

        TableColumn<Transaction, String> dateCol = new TableColumn<>("Timestamp");
        dateCol.setCellValueFactory(c -> new SimpleStringProperty(c.getValue().getCreatedAt().format(fmt)));
        dateCol.setPrefWidth(135);

        TableColumn<Transaction, String> cpCol = new TableColumn<>("Counterparty");
        cpCol.setCellValueFactory(c -> new SimpleStringProperty(c.getValue().getCounterpartyName()));
        cpCol.setPrefWidth(180);

        TableColumn<Transaction, String> catCol = new TableColumn<>("Category");
        catCol.setCellValueFactory(c -> new SimpleStringProperty(c.getValue().getCategory()));
        catCol.setPrefWidth(100);

        TableColumn<Transaction, String> descCol = new TableColumn<>("Description");
        descCol.setCellValueFactory(c -> new SimpleStringProperty(c.getValue().getDescription()));
        descCol.setPrefWidth(230);

        TableColumn<Transaction, String> typeCol = new TableColumn<>("Type");
        typeCol.setCellValueFactory(c -> new SimpleStringProperty(c.getValue().getType().name()));
        typeCol.setPrefWidth(80);

        TableColumn<Transaction, String> amtCol = new TableColumn<>("Amount");
        amtCol.setCellValueFactory(c -> {
            Transaction tx = c.getValue();
            String prefix = tx.getType() == Transaction.Type.CREDIT ? "+" : "-";
            return new SimpleStringProperty(prefix + SecurityUtil.formatCurrency(tx.getAmount()));
        });
        amtCol.setPrefWidth(120);

        TableColumn<Transaction, String> riskCol = new TableColumn<>("Risk");
        riskCol.setCellValueFactory(c -> {
            Transaction tx = c.getValue();
            String flag = tx.isFlagged() ? " (FLAGGED)" : "";
            return new SimpleStringProperty(tx.getRiskScore() + "/100" + flag);
        });
        riskCol.setPrefWidth(120);

        txTable.getColumns().addAll(dateCol, cpCol, catCol, descCol, typeCol, amtCol, riskCol);
    }

    private void setupAuditTable() {
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

        TableColumn<AuditLog, String> timeCol = new TableColumn<>("Timestamp");
        timeCol.setCellValueFactory(c -> new SimpleStringProperty(c.getValue().getCreatedAt().format(fmt)));
        timeCol.setPrefWidth(155);

        TableColumn<AuditLog, String> eventCol = new TableColumn<>("Event");
        eventCol.setCellValueFactory(c -> new SimpleStringProperty(c.getValue().getEventType()));
        eventCol.setPrefWidth(185);

        TableColumn<AuditLog, String> sevCol = new TableColumn<>("Severity");
        sevCol.setCellValueFactory(c -> new SimpleStringProperty(c.getValue().getSeverity()));
        sevCol.setPrefWidth(95);

        TableColumn<AuditLog, String> riskCol = new TableColumn<>("Risk");
        riskCol.setCellValueFactory(c -> new SimpleStringProperty(c.getValue().getRiskScore() + "/100"));
        riskCol.setPrefWidth(80);

        TableColumn<AuditLog, String> detailCol = new TableColumn<>("Details");
        detailCol.setCellValueFactory(c -> new SimpleStringProperty(c.getValue().getDetails()));
        detailCol.setPrefWidth(440);

        auditTable.getColumns().addAll(timeCol, eventCol, sevCol, riskCol, detailCol);
    }

    public void setGlobalSearch(String query) {
        searchField.setText(query);
        applyFilters();
    }

    public void openAuditLogsTab() {
        auditSection.setVisible(true);
        auditSection.setManaged(true);
        ledgerSection.setVisible(false);
        ledgerSection.setManaged(false);
        refresh();
    }

    public void refresh() {
        applyFilters();
        List<AuditLog> logs = bankingService.getAuditLogs(user.getId());
        auditTable.setItems(FXCollections.observableArrayList(logs));
    }

    private void applyFilters() {
        Account acc = bankingService.getAccount(user.getId());
        List<Transaction> filtered = bankingService.filterTransactions(
                acc.getId(),
                searchField.getText(),
                typeFilter.getValue(),
                startDatePicker.getValue(),
                endDatePicker.getValue()
        );
        txTable.setItems(FXCollections.observableArrayList(filtered));
    }

    private void exportCsv() {
        FileChooser chooser = new FileChooser();
        chooser.setTitle("Export Transaction Statement");
        chooser.setInitialFileName("pesbank_statement.csv");
        chooser.getExtensionFilters().add(new FileChooser.ExtensionFilter("CSV Files", "*.csv"));
        File file = chooser.showSaveDialog(getScene().getWindow());
        if (file != null) {
            try {
                bankingService.getTransactionDAO().exportToCsv(txTable.getItems(), file);
                ToastNotification.show(toastOverlay, "Statement exported to " + file.getName(), false);
            } catch (Exception ex) {
                ToastNotification.show(toastOverlay, "CSV export failed: " + ex.getMessage(), true);
            }
        }
    }
}
