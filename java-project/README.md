# PES BANK Desktop — JavaFX 21 + SQLite Bank Management System

Production-grade Bank Management System built in **Java 21**, **JavaFX 21**, and **SQLite (JDBC)** following an **MVC + Service + DAO** architecture with a **Multi-Window Floating Desktop Workspace**.

## Project Structure

- `com.bank.model` — `User`, `Account`, `Transaction`, `RiskAssessment`, `AuditLog`, `Beneficiary`, `CopilotResponse`, `ForecastProjection`
- `com.bank.dao` — `DatabaseManager` (auto schema creation + 30-day realistic seed data), `UserDAO`, `TransactionDAO`
- `com.bank.service` — `BankingService`, `SecurityUtil` (SHA-256 salted auth), `FraudDetectionService`, `CashflowCopilotService`
- `com.bank.controller` — `MainController` (OS-style multi-window floating desktop + dock + cascade)
- `com.bank.view` — `LandingView`, `LoginView`, `FloatingWindowPane`, `DashboardView`, `TransfersView`, `InsightsView`, `CardsLimitsView`, `LedgerAuditView`, `StepUpModal`, `ToastNotification`
- `src/main/resources/styles.css` — Deep Slate-Teal (`#122B33` / `#0F232A`) & Mint-Cyan (`#7CE0E6`) glassmorphic stylesheet

---

## Prerequisites

- **JDK 21** (Eclipse Temurin / Oracle JDK 21)
- **Apache Maven 3.9+**

---

## Running & Packaging

```bash
cd java-project
mvn clean javafx:run
```

To build a shaded JAR package:

```bash
cd java-project
mvn clean package
```

## Live Evaluation Walkthrough (Verifying Both AI Features)

1. **Landing & Instant Demo Login**
   - On the PES BANK architectural landing screen, click **Launch Demo Workspace** (or **Client Portal / Login → Instant Demo Login (Arjun Mehta — Commercial Tier)**).
   - Opens the floating OS desktop workspace with `₹48,650.00` balance, 20 realistic 30-day transactions, and the dotted 30-day linear-regression runway projection.

2. **Verify Feature A: Behavioral Anomaly & Fraud Shield**
   - Launch **Transfers & Fraud Shield** from the bottom floating dock.
   - Enter a new 10-digit account (e.g., `1009998887`) and `25000` in Amount.
   - Observe the live Risk Meter jump above `65` (`HIGH · STEP-UP REQUIRED`).
   - Submit to trigger the **Step-Up Security Verification** modal with 120s countdown timer and 3-attempt lockout protection (authorize via PIN `1234` or OTP `4829`).

3. **Verify Feature B: Natural-Language Cashflow Copilot & 30-Day Forecaster**
   - Launch **Cashflow Copilot** from the dock.
   - Query `"How much did I spend on food this month?"`, `"Can I afford a 15,000 purchase next week?"`, or `"Send 500 to Rahul"`.
