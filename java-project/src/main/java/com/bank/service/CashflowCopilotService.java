package com.bank.service;

import com.bank.model.Account;
import com.bank.model.Beneficiary;
import com.bank.model.CopilotResponse;
import com.bank.model.ForecastProjection;
import com.bank.model.Transaction;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class CashflowCopilotService {
    private static final double SAFE_THRESHOLD = 10000.00;
    private static final Pattern NUMBER_PATTERN = Pattern.compile("(\\d[\\d,]*(?:\\.\\d{1,2})?)");
    private static final Pattern TRANSFER_PATTERN = Pattern.compile("(?:send|transfer|pay)\\s+(?:₹|rs\\.?|inr)?\\s*(\\d[\\d,]*(?:\\.\\d{1,2})?)\\s+(?:to|for)\\s+([a-zA-Z][a-zA-Z\\s]{1,30})", Pattern.CASE_INSENSITIVE);

    public CopilotResponse processQuery(String rawQuery, Account account, List<Transaction> transactions, List<Beneficiary> beneficiaries) {
        String q = rawQuery == null ? "" : rawQuery.trim();
        String lower = q.toLowerCase(Locale.ROOT);

        if (q.isEmpty()) {
            return buildHelpResponse();
        }

        // 1. Transfer command intent: "Send 500 to Rahul"
        Matcher transferMatcher = TRANSFER_PATTERN.matcher(q);
        if (transferMatcher.find()) {
            double amount = parseNumber(transferMatcher.group(1));
            String recipientQuery = transferMatcher.group(2).trim();
            Beneficiary matched = matchBeneficiary(recipientQuery, beneficiaries);

            if (matched != null) {
                Map<String, Double> chart = new LinkedHashMap<>();
                chart.put("Current Balance", account.getBalance());
                chart.put("Transfer Amount", amount);
                chart.put("Post-Transfer", Math.max(0, account.getBalance() - amount));

                return new CopilotResponse(
                        CopilotResponse.Intent.TRANSFER_COMMAND,
                        "Transfer Command Ready: " + SecurityUtil.formatCurrency(amount) + " to " + matched.getName(),
                        String.format("Prepared instant transfer of %s to %s (Account %s). Click Execute Transfer below to run Fraud Shield and settle.",
                                SecurityUtil.formatCurrency(amount), matched.getName(), matched.getAccountNumber()),
                        "Recipient Matched",
                        matched.getName() + " (" + matched.getAccountNumber() + ")",
                        chart,
                        true,
                        amount,
                        matched.getName(),
                        matched.getAccountNumber()
                );
            } else {
                return new CopilotResponse(
                        CopilotResponse.Intent.TRANSFER_COMMAND,
                        "Recipient Not Found",
                        "Could not match '" + recipientQuery + "' in your saved beneficiaries. Try Rahul Sharma, Priya Nair, or Vikram Rao, or enter their 10-digit account number in Transfers.",
                        "Parsed Amount",
                        SecurityUtil.formatCurrency(amount),
                        Map.of(),
                        false,
                        0,
                        null,
                        null
                );
            }
        }

        // 2. Affordability check: "Can I afford a 15,000 purchase next week?"
        if (lower.contains("afford") || lower.contains("buy") || lower.contains("purchase")) {
            double targetAmount = extractFirstNumber(q, 5000.0);
            ForecastProjection forecast = buildForecast(account, transactions);
            double sevenDayBurn = forecast.getAvgDailyBurn() * 7.0;
            double projectedAfterPurchase = account.getBalance() - sevenDayBurn - targetAmount;
            boolean safe = projectedAfterPurchase >= SAFE_THRESHOLD;
            boolean feasible = projectedAfterPurchase >= 0;

            String verdict;
            if (safe) {
                verdict = String.format("Yes — comfortably affordable. After factoring ~%s in expected 7-day recurring burn and the %s purchase, your balance remains %s (above your %s safety reserve).",
                        SecurityUtil.formatCurrency(sevenDayBurn),
                        SecurityUtil.formatCurrency(targetAmount),
                        SecurityUtil.formatCurrency(projectedAfterPurchase),
                        SecurityUtil.formatCurrency(SAFE_THRESHOLD));
            } else if (feasible) {
                verdict = String.format("Tight buffer warning. You have enough cash now, but after ~%s in 7-day burn and %s spend, your balance dips to %s (below your %s safety threshold).",
                        SecurityUtil.formatCurrency(sevenDayBurn),
                        SecurityUtil.formatCurrency(targetAmount),
                        SecurityUtil.formatCurrency(projectedAfterPurchase),
                        SecurityUtil.formatCurrency(SAFE_THRESHOLD));
            } else {
                verdict = String.format("Not recommended right now. Including ~%s in 7-day recurring expenses, a %s purchase would create a %s shortfall.",
                        SecurityUtil.formatCurrency(sevenDayBurn),
                        SecurityUtil.formatCurrency(targetAmount),
                        SecurityUtil.formatCurrency(Math.abs(projectedAfterPurchase)));
            }

            Map<String, Double> chart = new LinkedHashMap<>();
            chart.put("Current Balance", account.getBalance());
            chart.put("7-Day Burn", sevenDayBurn);
            chart.put("Purchase", targetAmount);
            chart.put("Projected Buffer", Math.max(0, projectedAfterPurchase));

            return new CopilotResponse(
                    CopilotResponse.Intent.AFFORDABILITY_CHECK,
                    safe ? "Affordability Check: Safe to Purchase" : "Affordability Check: Caution Advised",
                    verdict,
                    "Post-Purchase Buffer",
                    SecurityUtil.formatCurrency(projectedAfterPurchase),
                    chart,
                    false, 0, null, null
            );
        }

        // 3. Category / Monthly Spend query: "How much did I spend on food this month?"
        if (lower.contains("spend") || lower.contains("spent") || lower.contains("expense") || lower.contains("how much")) {
            String detectedCategory = detectCategory(lower);
            LocalDate now = LocalDate.now();
            boolean thisMonthOnly = lower.contains("month") || !lower.contains("all");

            Map<String, Double> categoryTotals = new LinkedHashMap<>();
            double matchedTotal = 0.0;
            double totalDebits = 0.0;

            for (Transaction tx : transactions) {
                if (tx.getType() != Transaction.Type.DEBIT) continue;
                if (thisMonthOnly && tx.getCreatedAt().toLocalDate().isBefore(now.minusDays(30))) continue;

                totalDebits += tx.getAmount();
                categoryTotals.merge(tx.getCategory(), tx.getAmount(), Double::sum);

                if (detectedCategory != null && tx.getCategory().equalsIgnoreCase(detectedCategory)) {
                    matchedTotal += tx.getAmount();
                }
            }

            if (detectedCategory != null) {
                double share = totalDebits > 0 ? (matchedTotal / totalDebits) * 100.0 : 0.0;
                return new CopilotResponse(
                        CopilotResponse.Intent.SPEND_CATEGORY,
                        detectedCategory + " Spending (Last 30 Days)",
                        String.format("You spent %s on %s over the last 30 days, representing %.1f%% of your %s total outgoing spend.",
                                SecurityUtil.formatCurrency(matchedTotal), detectedCategory, share, SecurityUtil.formatCurrency(totalDebits)),
                        detectedCategory + " Total",
                        SecurityUtil.formatCurrency(matchedTotal),
                        categoryTotals,
                        false, 0, null, null
                );
            } else {
                return new CopilotResponse(
                        CopilotResponse.Intent.SPEND_CATEGORY,
                        "30-Day Outgoing Spend Breakdown",
                        String.format("Your total outgoing spend across all categories in the last 30 days is %s.",
                                SecurityUtil.formatCurrency(totalDebits)),
                        "Total Debits",
                        SecurityUtil.formatCurrency(totalDebits),
                        categoryTotals,
                        false, 0, null, null
                );
            }
        }

        // 4. Runway / Forecast query
        if (lower.contains("runway") || lower.contains("forecast") || lower.contains("project") || lower.contains("balance")) {
            ForecastProjection fp = buildForecast(account, transactions);
            Map<String, Double> summary = new LinkedHashMap<>();
            summary.put("Today", account.getBalance());
            summary.put("Day +10", fp.getProjectedDailyBalances().getOrDefault(LocalDate.now().plusDays(10).format(DateTimeFormatter.ofPattern("MMM dd")), account.getBalance()));
            summary.put("Day +20", fp.getProjectedDailyBalances().getOrDefault(LocalDate.now().plusDays(20).format(DateTimeFormatter.ofPattern("MMM dd")), account.getBalance()));
            summary.put("Day +30", fp.getProjected30DayBalance());

            return new CopilotResponse(
                    CopilotResponse.Intent.RUNWAY_FORECAST,
                    "30-Day Cashflow Runway Forecast",
                    String.format("Based on an average daily burn of %s/day, your estimated cash runway is %d days. Projected Day +30 balance: %s. %s",
                            SecurityUtil.formatCurrency(fp.getAvgDailyBurn()),
                            fp.getEstimatedRunwayDays(),
                            SecurityUtil.formatCurrency(fp.getProjected30DayBalance()),
                            fp.getWarningMessage()),
                    "Projected Day +30",
                    SecurityUtil.formatCurrency(fp.getProjected30DayBalance()),
                    summary,
                    false, 0, null, null
            );
        }

        // 5. Fraud / Flagged summary query
        if (lower.contains("fraud") || lower.contains("flag") || lower.contains("risk") || lower.contains("alert")) {
            long flaggedCount = transactions.stream().filter(Transaction::isFlagged).count();
            int maxRisk = transactions.stream().mapToInt(Transaction::getRiskScore).max().orElse(0);
            Map<String, Double> riskMap = new LinkedHashMap<>();
            long low = transactions.stream().filter(t -> t.getRiskScore() < 35).count();
            long med = transactions.stream().filter(t -> t.getRiskScore() >= 35 && t.getRiskScore() <= 65).count();
            long high = transactions.stream().filter(t -> t.getRiskScore() > 65).count();
            riskMap.put("Low Risk", (double) low);
            riskMap.put("Medium Risk", (double) med);
            riskMap.put("High Risk", (double) high);

            return new CopilotResponse(
                    CopilotResponse.Intent.RISK_SUMMARY,
                    "Fraud Shield Telemetry Summary",
                    String.format("Fraud Shield has monitored %d transactions. %d transactions triggered Step-Up Verification (>65 score). Peak observed risk score: %d/100.",
                            transactions.size(), flaggedCount, maxRisk),
                    "Flagged Transactions",
                    String.valueOf(flaggedCount),
                    riskMap,
                    false, 0, null, null
            );
        }

        return buildHelpResponse();
    }

    public ForecastProjection buildForecast(Account account, List<Transaction> transactions) {
        LocalDate today = LocalDate.now();
        DateTimeFormatter lblFmt = DateTimeFormatter.ofPattern("MMM dd");

        // Reconstruct daily closing balances for past 30 days
        Map<LocalDate, Double> dayClosing = new LinkedHashMap<>();
        List<Transaction> sortedAsc = new ArrayList<>(transactions);
        sortedAsc.sort((a, b) -> a.getCreatedAt().compareTo(b.getCreatedAt()));

        double opening = account.getBalance();
        for (Transaction tx : sortedAsc) {
            if (!tx.getCreatedAt().toLocalDate().isBefore(today.minusDays(29))) {
                opening += (tx.getType() == Transaction.Type.DEBIT ? tx.getAmount() : -tx.getAmount());
            }
        }

        double running = opening;
        int txIdx = 0;
        while (txIdx < sortedAsc.size() && sortedAsc.get(txIdx).getCreatedAt().toLocalDate().isBefore(today.minusDays(29))) {
            txIdx++;
        }

        double total30DayDebits = 0.0;
        for (int offset = 29; offset >= 0; offset--) {
            LocalDate d = today.minusDays(offset);
            while (txIdx < sortedAsc.size() && !sortedAsc.get(txIdx).getCreatedAt().toLocalDate().isAfter(d)) {
                Transaction t = sortedAsc.get(txIdx++);
                if (t.getType() == Transaction.Type.CREDIT) {
                    running += t.getAmount();
                } else {
                    running -= t.getAmount();
                    total30DayDebits += t.getAmount();
                }
            }
            dayClosing.put(d, Math.round(running * 100.0) / 100.0);
        }

        Map<String, Double> historicalMap = new LinkedHashMap<>();
        List<Double> yVals = new ArrayList<>();
        for (Map.Entry<LocalDate, Double> e : dayClosing.entrySet()) {
            historicalMap.put(e.getKey().format(lblFmt), e.getValue());
            yVals.add(e.getValue());
        }

        // Compute moving-average daily debit burn rate + linear regression trend over last 15 days
        double avgDailyBurn = total30DayDebits / 30.0;
        if (avgDailyBurn < 150.0) avgDailyBurn = 650.0; // baseline floor for new accounts

        int n = Math.min(15, yVals.size());
        double slope = -avgDailyBurn;
        if (n >= 5) {
            List<Double> recent = yVals.subList(yVals.size() - n, yVals.size());
            double sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
            for (int i = 0; i < n; i++) {
                sumX += i;
                sumY += recent.get(i);
                sumXY += i * recent.get(i);
                sumXX += i * i;
            }
            double denom = (n * sumXX - sumX * sumX);
            if (Math.abs(denom) > 1e-6) {
                double regSlope = (n * sumXY - sumX * sumY) / denom;
                // Blend linear regression slope (45%) with recurring burn rate (55%)
                slope = (regSlope * 0.45) + (-avgDailyBurn * 0.55);
            }
        }
        // Ensure realistic downward projection when checking burn runway
        double effectiveDailyDelta = Math.min(slope, -avgDailyBurn * 0.65);

        Map<String, Double> projectedMap = new LinkedHashMap<>();
        double proj = account.getBalance();
        boolean breached = false;
        int breachDay = -1;

        for (int day = 1; day <= 30; day++) {
            proj = Math.max(0.0, proj + effectiveDailyDelta);
            double rounded = Math.round(proj * 100.0) / 100.0;
            projectedMap.put(today.plusDays(day).format(lblFmt), rounded);
            if (!breached && rounded < SAFE_THRESHOLD) {
                breached = true;
                breachDay = day;
            }
        }

        int runwayDays = avgDailyBurn > 0 ? (int) Math.floor(account.getBalance() / avgDailyBurn) : 365;
        String warning = breached
                ? String.format("Alert: Recurring burn projects balance dipping below %s around Day +%d.", SecurityUtil.formatCurrency(SAFE_THRESHOLD), breachDay)
                : String.format("Healthy buffer: Projected balance remains above %s across the 30-day window.", SecurityUtil.formatCurrency(SAFE_THRESHOLD));

        return new ForecastProjection(
                historicalMap,
                projectedMap,
                Math.round(avgDailyBurn * 100.0) / 100.0,
                Math.round(effectiveDailyDelta * 100.0) / 100.0,
                runwayDays,
                Math.round(proj * 100.0) / 100.0,
                breached,
                SAFE_THRESHOLD,
                warning
        );
    }

    private CopilotResponse buildHelpResponse() {
        return new CopilotResponse(
                CopilotResponse.Intent.GENERAL_HELP,
                "Cashflow Copilot Ready",
                "Ask natural banking questions such as:\n• \"How much did I spend on food this month?\"\n• \"Can I afford a 15,000 purchase next week?\"\n• \"Send 500 to Rahul\"\n• \"What is my 30-day runway forecast?\"",
                "Capabilities",
                "NLP Parser + Runway Forecaster",
                Map.of(),
                false, 0, null, null
        );
    }

    private Beneficiary matchBeneficiary(String query, List<Beneficiary> beneficiaries) {
        String norm = query.toLowerCase(Locale.ROOT).trim();
        for (Beneficiary b : beneficiaries) {
            if (b.getName().toLowerCase(Locale.ROOT).contains(norm) || norm.contains(b.getName().toLowerCase(Locale.ROOT).split("\\s+")[0])) {
                return b;
            }
        }
        return null;
    }

    private String detectCategory(String lower) {
        if (lower.contains("food") || lower.contains("dining") || lower.contains("grocer") || lower.contains("coffee")) return "Food";
        if (lower.contains("travel") || lower.contains("flight") || lower.contains("commute") || lower.contains("metro")) return "Travel";
        if (lower.contains("utilit") || lower.contains("electric") || lower.contains("internet") || lower.contains("mobile")) return "Utilities";
        if (lower.contains("rent") || lower.contains("hous")) return "Housing";
        if (lower.contains("shop") || lower.contains("gear") || lower.contains("amazon")) return "Shopping";
        if (lower.contains("soft") || lower.contains("cloud") || lower.contains("sub")) return "Software";
        if (lower.contains("transfer")) return "Transfer";
        return null;
    }

    private double extractFirstNumber(String text, double fallback) {
        Matcher m = NUMBER_PATTERN.matcher(text);
        if (m.find()) return parseNumber(m.group(1));
        return fallback;
    }

    private double parseNumber(String raw) {
        try {
            return Double.parseDouble(raw.replace(",", ""));
        } catch (NumberFormatException e) {
            return 0.0;
        }
    }
}
