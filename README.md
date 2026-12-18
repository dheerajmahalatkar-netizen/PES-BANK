# PES BANK — Commercial Bank & Digital Banking Suite

PES BANK is a production-grade Bank Management System available both as an **interactive OS-style Floating Desktop Web App** (React + TypeScript + Tailwind CSS + Vite) and a standalone **JavaFX 21 + SQLite JDBC Maven Desktop Application** (`/java-project/`).

---

## Key Capabilities

1. **Architectural Landing Page & Client Portal:** Deep slate-teal (`#122B33`–`#1E434D`) & mint-cyan (`#7CE0E6`) institutional entry experience with working `Home`, `About Us`, `Service`, and `Contact Us` sections plus one-click **Launch Demo Workspace**.
2. **Multi-Window Floating Desktop Workspace:** Draggable, resizable, z-index-stacked glassmorphic windows (`Executive Dashboard`, `Transfers & Fraud Shield`, `Cashflow Copilot`, `Virtual Card & Limits`, `Ledger & Audit Logs`, `JavaFX Source Explorer`) with Minimize, Maximize/Restore, Close, bottom OS dock, and **Tile / Cascade** window arrangement.
3. **Authentication & Step-Up Authorization:** Salted SHA-256 credential vault, role-based access (`CUSTOMER` / `ADMIN`), **Instant Demo Login (`arjun@pesbank.io` / `Demo@1234` / PIN `1234`)**, and real-time Step-Up PIN/OTP modal (`4829`) with 120s countdown and 3-attempt lockout.
4. **Two Deterministic Banking AI Engines:**
   - **Behavioral Anomaly & Fraud Shield:** Evaluates 2-minute transfer velocity, historical debit Z-score deviation, new-beneficiary high-value rules, and daily limit proximity (`0–100` live meter).
   - **Natural-Language Cashflow Copilot & 30-Day Forecaster:** Parses spending, affordability, and transfer commands (`"Send 500 to Rahul"`) and plots a 30-day linear-regression & moving-average burn runway projection.

---

## Local Development (Web Preview)

```bash
npm install
npm run dev
```

Production build check:

```bash
npm run build
```

---

## Running & Packaging the JavaFX Desktop App

Requires **JDK 21** and **Apache Maven 3.9+**:

```bash
cd java-project
mvn clean javafx:run
```

Build runnable shaded JAR:

```bash
cd java-project
mvn clean package
```

---

## Cloud Deployment (Docker / Cloud Run)

Build and run the multi-stage Nginx container locally:

```bash
docker build -t pes-bank-web .
docker run -p 8080:80 pes-bank-web
```

Deploy directly to Google Cloud Run:

```bash
gcloud run deploy pes-bank --source . --port 80 --allow-unauthenticated
```
