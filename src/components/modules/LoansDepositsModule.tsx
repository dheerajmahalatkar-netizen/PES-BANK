import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Landmark,
  Loader2,
  PiggyBank,
  Sparkles,
} from 'lucide-react';
import {
  buildAmortizationSchedule,
  calculateEmi,
  calculateFdMaturity,
  formatInr,
  formatShortDate,
} from '../../lib/cbsEngine';
import {
  AiCreditAssessmentResult,
  requestCreditAssessment,
} from '../../lib/aiClient';
import { CbsDatabaseState } from '../../lib/cbsTypes';
import { SparkleIcon } from '../EditorialMotifs';

interface LoansDepositsModuleProps {
  db: CbsDatabaseState;
  onDisburseLoan: (payload: {
    accountId: number;
    productName: string;
    principal: number;
    annualRate: number;
    tenureMonths: number;
    creditScore: number;
  }) => { ok: boolean; error?: string };
  onRecordEmi: (loanId: number) => { ok: boolean; error?: string };
  onBookFd: (payload: {
    accountId: number;
    principal: number;
    annualRate: number;
    tenureMonths: number;
    fundFromAccount: boolean;
  }) => { ok: boolean; error?: string };
}

export const LoansDepositsModule: React.FC<LoansDepositsModuleProps> = ({
  db,
  onDisburseLoan,
  onRecordEmi,
  onBookFd,
}) => {
  const [tab, setTab] = useState<'ACTIVE_LOANS' | 'ORIGINATE' | 'FD'>('ACTIVE_LOANS');

  // Loan Origination State
  const [loanAccountId, setLoanAccountId] = useState<number>(db.accounts[0]?.id || 1);
  const [productName, setProductName] = useState('MSME Term Equipment Loan');
  const [principalStr, setPrincipalStr] = useState('1200000');
  const [rateStr, setRateStr] = useState('9.75');
  const [tenureStr, setTenureStr] = useState('36');
  const [creditScoreStr, setCreditScoreStr] = useState('785');
  const [loanError, setLoanError] = useState('');
  const [emiError, setEmiError] = useState('');

  // AI Credit Underwriting Advisor State
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiAssessment, setAiAssessment] = useState<AiCreditAssessmentResult | null>(null);

  // FD Booking State
  const [fdAccountId, setFdAccountId] = useState<number>(db.accounts[0]?.id || 1);
  const [fdPrincipalStr, setFdPrincipalStr] = useState('500000');
  const [fdRateStr, setFdRateStr] = useState('7.40');
  const [fdTenureStr, setFdTenureStr] = useState('24');
  const [fundFromAccount, setFundFromAccount] = useState(true);
  const [fdError, setFdError] = useState('');

  const principal = Math.max(0, parseFloat(principalStr) || 0);
  const annualRate = Math.max(0, parseFloat(rateStr) || 0);
  const tenureMonths = Math.max(1, parseInt(tenureStr, 10) || 12);
  const creditScore = Math.min(900, Math.max(300, parseInt(creditScoreStr, 10) || 750));

  const monthlyEmi = useMemo(
    () => calculateEmi(principal, annualRate, tenureMonths),
    [principal, annualRate, tenureMonths]
  );
  const totalPayable = monthlyEmi * tenureMonths;
  const totalInterest = Math.max(0, totalPayable - principal);
  const schedulePreview = useMemo(
    () => buildAmortizationSchedule(principal, annualRate, tenureMonths, 12),
    [principal, annualRate, tenureMonths]
  );

  const fdPrincipal = Math.max(0, parseFloat(fdPrincipalStr) || 0);
  const fdRate = Math.max(0, parseFloat(fdRateStr) || 0);
  const fdTenure = Math.max(3, parseInt(fdTenureStr, 10) || 12);
  const fdMaturity = useMemo(
    () => calculateFdMaturity(fdPrincipal, fdRate, fdTenure),
    [fdPrincipal, fdRate, fdTenure]
  );

  const handleRunCreditAssessment = async () => {
    setAiError('');
    const borrower = db.accounts.find((a) => a.id === loanAccountId);
    if (!borrower) {
      setAiError('Select a valid borrower account first.');
      return;
    }
    if (principal < 25000 || annualRate <= 0 || tenureMonths < 3) {
      setAiError('Enter valid principal (≥ ₹25,000), interest rate, and tenure before running AI underwriting.');
      return;
    }

    setAiLoading(true);
    try {
      const existingLoans = db.loans.filter((l) => l.accountId === borrower.id);
      const recentTransactions = db.transactions
        .filter((tx) => tx.accountId === borrower.id)
        .slice(-12);

      const result = await requestCreditAssessment({
        borrower,
        proposedLoan: {
          productName,
          principal,
          annualRate,
          tenureMonths,
          monthlyEmi,
          creditScore,
        },
        existingLoans,
        recentTransactions,
      });
      setAiAssessment(result);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Unable to generate AI credit underwriting memo.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleLoanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoanError('');
    if (principal < 25000) {
      setLoanError('Minimum commercial/retail loan principal is ₹25,000.00.');
      return;
    }
    if (annualRate <= 0 || annualRate > 30) {
      setLoanError('Enter a valid annual interest rate between 1% and 30%.');
      return;
    }
    if (tenureMonths < 3 || tenureMonths > 240) {
      setLoanError('Tenure must be between 3 and 240 months.');
      return;
    }
    const res = onDisburseLoan({
      accountId: loanAccountId,
      productName,
      principal,
      annualRate,
      tenureMonths,
      creditScore,
    });
    if (!res.ok) {
      setLoanError(res.error || 'Could not disburse loan.');
      return;
    }
    setTab('ACTIVE_LOANS');
  };

  const handleFdSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFdError('');
    if (fdPrincipal < 10000) {
      setFdError('Minimum Fixed Deposit principal is ₹10,000.00.');
      return;
    }
    if (fdRate <= 0 || fdRate > 15) {
      setFdError('Enter a valid FD interest rate between 1% and 15%.');
      return;
    }
    const res = onBookFd({
      accountId: fdAccountId,
      principal: fdPrincipal,
      annualRate: fdRate,
      tenureMonths: fdTenure,
      fundFromAccount,
    });
    if (!res.ok) {
      setFdError(res.error || 'Unable to book Fixed Deposit.');
      return;
    }
    setFdPrincipalStr('500000');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C7D0CE]">
            <SparkleIcon className="w-3.5 h-3.5 text-[#FF6B00] shrink-0" />
            <span>Credit Underwriting · EMI Collection · Term Deposit Desk</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1">
            Loans & Fixed Deposits (FD / RD)
          </h1>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#082726] border border-[#1E4745]">
          <button
            type="button"
            onClick={() => setTab('ACTIVE_LOANS')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              tab === 'ACTIVE_LOANS'
                ? 'bg-[#FF6B00] text-white'
                : 'text-[#C7D0CE] hover:text-white'
            }`}
          >
            Active Loans ({db.loans.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('ORIGINATE')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              tab === 'ORIGINATE'
                ? 'bg-[#FF6B00] text-white'
                : 'text-[#C7D0CE] hover:text-white'
            }`}
          >
            Loan Origination & EMI
          </button>
          <button
            type="button"
            onClick={() => setTab('FD')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              tab === 'FD'
                ? 'bg-[#FF6B00] text-white'
                : 'text-[#C7D0CE] hover:text-white'
            }`}
          >
            Fixed Deposits ({db.fixedDeposits.length})
          </button>
        </div>
      </div>

      {tab === 'ACTIVE_LOANS' && (
        <div className="rounded-xl bg-white text-[#062323] border border-[#062323]/12 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-extrabold text-[#062323]">
              Branch Credit Book & EMI Servicing
            </h2>
            {emiError && <span className="text-xs font-semibold text-[#B91C1C]">{emiError}</span>}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#062323]/15 text-[11px] font-bold text-[#2B3635]">
                  <th className="py-2.5 pr-3">Loan # / Credit</th>
                  <th className="py-2.5 pr-3">Borrower & Facility</th>
                  <th className="py-2.5 pr-3 text-right">Sanctioned</th>
                  <th className="py-2.5 pr-3 text-right">Outstanding</th>
                  <th className="py-2.5 pr-3 text-right">Monthly EMI</th>
                  <th className="py-2.5 pr-3">Next Due</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Servicing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#062323]/10 text-xs">
                {db.loans.map((loan) => (
                  <tr key={loan.id} className="hover:bg-[#E8EAE9]/55 transition-colors">
                    <td className="py-3 pr-3 font-mono-num whitespace-nowrap">
                      <div className="font-bold text-[#FF6B00]">{loan.loanNumber}</div>
                      <div className="text-[11px] text-[#2B3635]">CIBIL {loan.creditScore}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-bold text-[#062323]">{loan.borrowerName}</div>
                      <div className="text-[11px] text-[#2B3635]">
                        {loan.productName} · {loan.annualRate}% · {loan.emisPaid}/{loan.tenureMonths} EMIs
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-right font-mono-num text-[#2B3635] whitespace-nowrap">
                      {formatInr(loan.principal)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono-num font-bold text-[#062323] whitespace-nowrap">
                      {formatInr(loan.outstandingBalance)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono-num font-bold text-[#FF6B00] whitespace-nowrap">
                      {formatInr(loan.emiAmount)}
                    </td>
                    <td className="py-3 pr-3 font-mono-num text-[#2B3635] whitespace-nowrap">
                      {loan.status === 'CLOSED' ? 'Settled' : formatShortDate(loan.nextDueDate)}
                    </td>
                    <td className="py-3 pr-3 font-bold">
                      <span
                        className={
                          loan.status === 'ACTIVE'
                            ? 'text-[#0E6F4E]'
                            : loan.status === 'OVERDUE'
                              ? 'text-[#B91C1C]'
                              : 'text-[#2B3635]'
                        }
                      >
                        {loan.status}
                      </span>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      {loan.status === 'CLOSED' ? (
                        <span className="inline-flex items-center gap-1 text-[#0E6F4E] font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Closed
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEmiError('');
                            const res = onRecordEmi(loan.id);
                            if (!res.ok) setEmiError(res.error || 'Unable to collect EMI.');
                          }}
                          className="rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs font-bold px-3 py-1.5 cursor-pointer transition-colors"
                        >
                          Record EMI Payment
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'ORIGINATE' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleLoanSubmit}
            className="lg:col-span-5 rounded-xl bg-white text-[#062323] border border-[#062323]/12 p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#062323]">
              <Landmark className="w-4 h-4 text-[#FF6B00]" />
              <span>Loan Underwriting & Direct Disbursal</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#062323] mb-1">
                Borrower Credit Account
              </label>
              <select
                value={loanAccountId}
                onChange={(e) => setLoanAccountId(Number(e.target.value))}
                className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
              >
                {db.accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.accountNumber} · {acc.customerName} ({acc.accountType})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#062323] mb-1">
                Loan Product Facility
              </label>
              <select
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] focus:outline-none focus:border-[#FF6B00]"
              >
                <option value="MSME Term Equipment Loan">MSME Term Equipment Loan</option>
                <option value="Working Capital Term Loan">Working Capital Term Loan</option>
                <option value="Commercial Fleet Finance">Commercial Fleet Finance</option>
                <option value="Retail Housing Mortgage">Retail Housing Mortgage</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#062323] mb-1">
                  Sanction Principal (₹)
                </label>
                <input
                  type="number"
                  step="5000"
                  value={principalStr}
                  onChange={(e) => setPrincipalStr(e.target.value)}
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#062323] mb-1">
                  Annual Interest (% p.a.)
                </label>
                <input
                  type="number"
                  step="0.05"
                  value={rateStr}
                  onChange={(e) => setRateStr(e.target.value)}
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#062323] mb-1">
                  Tenure (Months)
                </label>
                <input
                  type="number"
                  value={tenureStr}
                  onChange={(e) => setTenureStr(e.target.value)}
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#062323] mb-1">
                  CIBIL Credit Score
                </label>
                <input
                  type="number"
                  min={300}
                  max={900}
                  value={creditScoreStr}
                  onChange={(e) => setCreditScoreStr(e.target.value)}
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#062323] text-white p-4 grid grid-cols-3 gap-3 text-xs">
              <div>
                <div className="text-[11px] text-[#C7D0CE]">Monthly EMI</div>
                <div className="font-mono-num text-sm font-bold text-[#FF6B00] mt-0.5">
                  {formatInr(monthlyEmi)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#C7D0CE]">Total Interest</div>
                <div className="font-mono-num text-sm font-bold text-white mt-0.5">
                  {formatInr(totalInterest)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#C7D0CE]">Total Repayment</div>
                <div className="font-mono-num text-sm font-bold text-white mt-0.5">
                  {formatInr(totalPayable)}
                </div>
              </div>
            </div>

            {loanError && <p className="text-xs font-semibold text-[#B91C1C]">{loanError}</p>}

            <button
              type="submit"
              className="w-full rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs font-bold py-2.5 cursor-pointer transition-colors"
            >
              Approve & Disburse to Customer Account
            </button>
          </form>

          {/* Live AI Credit Underwriting Advisor + Amortization Schedule Preview */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-xl bg-[#062323] text-white border border-[#1E4745] p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#FF6B00]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Credit Underwriting Advisor</span>
                  </div>
                  <p className="text-[11px] text-[#C7D0CE] mt-0.5">
                    Evaluates borrower cash flow, existing obligations, KYC status, and CIBIL score.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleRunCreditAssessment}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] disabled:opacity-60 text-white text-xs font-bold px-4 py-2 cursor-pointer transition-colors"
                >
                  {aiLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{aiLoading ? 'Underwriting...' : 'Run AI Credit Assessment'}</span>
                </button>
              </div>

              {aiError && (
                <div
                  className="rounded-lg bg-red-950/60 border border-red-400/40 px-3 py-2 text-xs text-red-200 flex items-start gap-2"
                  role="alert"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" />
                  <span>{aiError}</span>
                </div>
              )}

              {aiAssessment && (
                <div className="space-y-3 pt-2 border-t border-[#19403E]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-md px-2.5 py-0.5 font-mono-num text-[11px] font-bold ${
                          aiAssessment.decision === 'APPROVE'
                            ? 'bg-[#0E6F4E] text-white'
                            : aiAssessment.decision === 'DECLINE'
                              ? 'bg-[#B91C1C] text-white'
                              : 'bg-[#B45309] text-white'
                        }`}
                      >
                        {aiAssessment.decision.replace(/_/g, ' ')}
                      </span>
                      <span className="font-mono-num text-xs font-bold text-[#FF6B00]">
                        Score {aiAssessment.eligibilityScore}/100
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setRateStr(aiAssessment.suggestedRate.toFixed(2));
                        setTenureStr(String(aiAssessment.suggestedTenureMonths));
                      }}
                      className="rounded-md border border-[#FF6B00]/60 bg-[#082726] hover:bg-[#FF6B00] text-white text-[11px] font-bold px-3 py-1 cursor-pointer transition-colors"
                    >
                      Apply Suggested ({aiAssessment.suggestedRate.toFixed(2)}% ·{' '}
                      {aiAssessment.suggestedTenureMonths}m)
                    </button>
                  </div>

                  <p className="text-xs text-[#E8EAE9] leading-relaxed">
                    {aiAssessment.underwritingMemo}
                  </p>
                  <div className="text-[11px] text-[#C7D0CE]">
                    <strong className="text-white">DTI &amp; Servicing Check:</strong>{' '}
                    {aiAssessment.dtiAssessment}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                    <div className="rounded-lg bg-[#082726] border border-[#1E4745] p-3">
                      <div className="font-bold text-[#34D399] mb-1">Key Strengths</div>
                      <ul className="space-y-1 text-[#C7D0CE] list-disc list-inside">
                        {aiAssessment.keyStrengths.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg bg-[#082726] border border-[#1E4745] p-3">
                      <div className="font-bold text-[#FF6B00] mb-1">Risk Factors</div>
                      <ul className="space-y-1 text-[#C7D0CE] list-disc list-inside">
                        {aiAssessment.riskFactors.map((r, idx) => (
                          <li key={idx}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-[#E8EAE9] text-[#062323] border border-[#062323]/12 p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#062323]">
                  Amortization Schedule Preview
                </h2>
                <p className="text-xs text-[#2B3635]">
                  First {schedulePreview.length} monthly installments (reducing-balance method)
                </p>
              </div>
              <span className="font-mono-num text-xs font-bold text-[#FF6B00]">
                {creditScore >= 750
                  ? 'Prime Underwriting Tier'
                  : creditScore >= 680
                    ? 'Standard Tier'
                    : 'Sub-Prime Review'}
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg bg-white border border-[#062323]/12">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#062323]/15 text-[11px] font-bold text-[#2B3635]">
                    <th className="py-2.5 px-3">Month</th>
                    <th className="py-2.5 px-3 text-right">EMI</th>
                    <th className="py-2.5 px-3 text-right">Principal</th>
                    <th className="py-2.5 px-3 text-right">Interest</th>
                    <th className="py-2.5 px-3 text-right">Closing Principal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#062323]/10 text-xs font-mono-num">
                  {schedulePreview.map((row) => (
                    <tr key={row.month} className="hover:bg-[#E8EAE9]/50">
                      <td className="py-2 px-3 font-bold text-[#FF6B00]">Month {row.month}</td>
                      <td className="py-2 px-3 text-right font-semibold text-[#062323]">
                        {formatInr(row.emi)}
                      </td>
                      <td className="py-2 px-3 text-right text-[#0E6F4E]">
                        {formatInr(row.principalPart)}
                      </td>
                      <td className="py-2 px-3 text-right text-[#B45309]">
                        {formatInr(row.interestPart)}
                      </td>
                      <td className="py-2 px-3 text-right text-[#2B3635]">
                        {formatInr(row.closingBalance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'FD' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleFdSubmit}
            className="lg:col-span-5 rounded-xl bg-white text-[#062323] border border-[#062323]/12 p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#062323]">
              <PiggyBank className="w-4 h-4 text-[#FF6B00]" />
              <span>Book Fixed Deposit (Quarterly Compounded)</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#062323] mb-1">
                Depositor Account
              </label>
              <select
                value={fdAccountId}
                onChange={(e) => setFdAccountId(Number(e.target.value))}
                className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
              >
                {db.accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.accountNumber} · {acc.customerName} (Bal {formatInr(acc.balance)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#062323] mb-1">
                  Deposit (₹)
                </label>
                <input
                  type="number"
                  step="5000"
                  value={fdPrincipalStr}
                  onChange={(e) => setFdPrincipalStr(e.target.value)}
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#062323] mb-1">
                  Rate (% p.a.)
                </label>
                <input
                  type="number"
                  step="0.05"
                  value={fdRateStr}
                  onChange={(e) => setFdRateStr(e.target.value)}
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#062323] mb-1">
                  Months
                </label>
                <input
                  type="number"
                  value={fdTenureStr}
                  onChange={(e) => setFdTenureStr(e.target.value)}
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#2B3635] cursor-pointer">
              <input
                type="checkbox"
                checked={fundFromAccount}
                onChange={(e) => setFundFromAccount(e.target.checked)}
                className="accent-[#FF6B00]"
              />
              <span>Debit principal directly from selected CASA account</span>
            </label>

            <div className="rounded-xl bg-[#062323] text-white p-4 flex items-center justify-between text-xs">
              <div>
                <div className="text-[11px] text-[#C7D0CE]">Projected Maturity Value</div>
                <div className="font-mono-num text-lg font-bold text-[#FF6B00] mt-0.5">
                  {formatInr(fdMaturity)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-[#C7D0CE]">Interest Earned</div>
                <div className="font-mono-num text-sm font-bold text-emerald-400 mt-0.5">
                  +{formatInr(Math.max(0, fdMaturity - fdPrincipal))}
                </div>
              </div>
            </div>

            {fdError && <p className="text-xs font-semibold text-[#B91C1C]">{fdError}</p>}

            <button
              type="submit"
              className="w-full rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs font-bold py-2.5 cursor-pointer transition-colors"
            >
              Issue Fixed Deposit Receipt
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl bg-[#E8EAE9] text-[#062323] border border-[#062323]/12 p-5">
            <h2 className="font-display text-base font-extrabold text-[#062323] mb-3">
              Active Term Deposits Register
            </h2>
            <div className="overflow-x-auto rounded-lg bg-white border border-[#062323]/12">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#062323]/15 text-[11px] font-bold text-[#2B3635]">
                    <th className="py-2.5 px-3">FD #</th>
                    <th className="py-2.5 px-3">Depositor</th>
                    <th className="py-2.5 px-3 text-right">Principal</th>
                    <th className="py-2.5 px-3 text-right">Rate / Tenure</th>
                    <th className="py-2.5 px-3 text-right">Maturity Value</th>
                    <th className="py-2.5 px-3 text-right">Maturity Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#062323]/10 text-xs">
                  {db.fixedDeposits.map((fd) => (
                    <tr key={fd.id}>
                      <td className="py-2.5 px-3 font-mono-num font-bold text-[#FF6B00]">
                        {fd.fdNumber}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-[#062323]">{fd.holderName}</div>
                        <div className="font-mono-num text-[11px] text-[#2B3635]">
                          {fd.accountNumber}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-[#062323]">
                        {formatInr(fd.principal)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-[#2B3635]">
                        {fd.annualRate}% · {fd.tenureMonths}m
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-bold text-[#0E6F4E]">
                        {formatInr(fd.maturityValue)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-[#2B3635]">
                        {formatShortDate(fd.maturityDate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
