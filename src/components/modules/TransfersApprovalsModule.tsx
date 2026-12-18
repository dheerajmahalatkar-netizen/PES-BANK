import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Loader2,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  BRANCH_IFSC,
  formatDateTime,
  formatInr,
  MAKER_CHECKER_THRESHOLD,
} from '../../lib/cbsEngine';
import {
  AiRiskAnalysisResult,
  requestTransferRiskAnalysis,
} from '../../lib/aiClient';
import {
  CbsDatabaseState,
  MakerCheckerRequest,
  ReceiptData,
  StaffRole,
} from '../../lib/cbsTypes';
import { SparkleIcon } from '../EditorialMotifs';

type PaymentRail = 'NEFT' | 'RTGS' | 'IMPS' | 'INTERNAL';

interface TransfersApprovalsModuleProps {
  db: CbsDatabaseState;
  activeRole: StaffRole;
  initialTab?: 'INITIATE' | 'APPROVALS';
  onConsumeInitialTab?: () => void;
  onSwitchRole: (role: StaffRole) => void;
  onSubmitTransfer: (payload: {
    sourceAccountId: number;
    channel: PaymentRail;
    beneficiaryName: string;
    beneficiaryAccount: string;
    beneficiaryIfsc: string;
    amount: number;
    purpose: string;
  }) => {
    ok: boolean;
    error?: string;
    routedToMakerChecker?: boolean;
    receipt?: ReceiptData;
  };
  onApproveRequest: (approvalId: number) => { ok: boolean; error?: string };
  onRejectRequest: (approvalId: number, reason: string) => { ok: boolean; error?: string };
  onShowReceipt: (receipt: ReceiptData) => void;
}

export const TransfersApprovalsModule: React.FC<TransfersApprovalsModuleProps> = ({
  db,
  activeRole,
  initialTab = 'INITIATE',
  onConsumeInitialTab,
  onSwitchRole,
  onSubmitTransfer,
  onApproveRequest,
  onRejectRequest,
  onShowReceipt,
}) => {
  const [tab, setTab] = useState<'INITIATE' | 'APPROVALS'>(initialTab);
  const [sourceAccountId, setSourceAccountId] = useState<number>(db.accounts[0]?.id || 1);
  const [channel, setChannel] = useState<PaymentRail>('NEFT');
  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [beneficiaryAccount, setBeneficiaryAccount] = useState('');
  const [beneficiaryIfsc, setBeneficiaryIfsc] = useState('HDFC0000240');
  const [internalTargetId, setInternalTargetId] = useState<number>(db.accounts[1]?.id || 2);
  const [amountStr, setAmountStr] = useState('');
  const [purpose, setPurpose] = useState('');
  const [error, setError] = useState('');
  const [approvalError, setApprovalError] = useState('');

  // Inline Rejection Reason State
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // AI AML & Maker-Checker Risk Analyzer State (per approval ID)
  const [riskLoadingId, setRiskLoadingId] = useState<number | null>(null);
  const [riskResults, setRiskResults] = useState<Record<number, AiRiskAnalysisResult>>({});
  const [riskErrors, setRiskErrors] = useState<Record<number, string>>({});

  const handleAnalyzeRisk = async (item: MakerCheckerRequest) => {
    const account = db.accounts.find((a) => a.id === item.sourceAccountId);
    if (!account) {
      setRiskErrors((prev) => ({
        ...prev,
        [item.id]: 'Source account record was not found for risk analysis.',
      }));
      return;
    }

    setRiskLoadingId(item.id);
    setRiskErrors((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });

    try {
      const recentTransactions = db.transactions
        .filter((tx) => tx.accountId === account.id)
        .slice(-12);
      const openAlerts = db.complianceAlerts.filter(
        (al) => al.status === 'OPEN' && al.accountId === account.id
      );

      const analysis = await requestTransferRiskAnalysis({
        approval: item,
        sourceAccount: account,
        recentTransactions,
        openAlerts,
      });

      setRiskResults((prev) => ({ ...prev, [item.id]: analysis }));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to complete AI risk analysis.';
      setRiskErrors((prev) => ({ ...prev, [item.id]: message }));
    } finally {
      setRiskLoadingId(null);
    }
  };

  useEffect(() => {
    if (initialTab) {
      setTab(initialTab);
      onConsumeInitialTab?.();
    }
  }, [initialTab, onConsumeInitialTab]);

  const sourceAcc = db.accounts.find((a) => a.id === sourceAccountId) || db.accounts[0];
  const availableInternalTargets = db.accounts.filter((a) => a.id !== sourceAcc?.id);
  const resolvedInternalTargetId = availableInternalTargets.some((a) => a.id === internalTargetId)
    ? internalTargetId
    : availableInternalTargets[0]?.id || internalTargetId;

  const pendingQueue = db.approvals.filter((a) => a.status === 'PENDING');
  const historyQueue = db.approvals.filter((a) => a.status !== 'PENDING');

  const parsedAmount = parseFloat(amountStr.replace(/,/g, '')) || 0;
  const requiresChecker = parsedAmount > MAKER_CHECKER_THRESHOLD;

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!sourceAcc) {
      setError('Select a valid source account.');
      return;
    }
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Enter a valid transfer amount greater than ₹0.00.');
      return;
    }
    if (channel === 'RTGS' && parsedAmount < 200000) {
      setError('RTGS requires a minimum transaction value of ₹2,00,000.00 (use NEFT or IMPS below ₹2L).');
      return;
    }
    if (channel === 'IMPS' && parsedAmount > 500000) {
      setError('IMPS single-transaction cap is ₹5,00,000.00 (use NEFT or RTGS).');
      return;
    }

    let resolvedBenName = beneficiaryName.trim();
    let resolvedBenAcc = beneficiaryAccount.trim();
    let resolvedIfsc = beneficiaryIfsc.trim().toUpperCase();

    if (channel === 'INTERNAL') {
      const target = db.accounts.find((a) => a.id === resolvedInternalTargetId);
      if (!target) {
        setError('Select a valid internal destination account.');
        return;
      }
      if (target.id === sourceAcc.id) {
        setError('Source and destination accounts cannot be identical.');
        return;
      }
      resolvedBenName = target.customerName;
      resolvedBenAcc = target.accountNumber;
      resolvedIfsc = BRANCH_IFSC;
    } else {
      if (resolvedBenName.length < 2) {
        setError('Enter beneficiary legal name.');
        return;
      }
      if (!/^\d{9,18}$/.test(resolvedBenAcc)) {
        setError('Beneficiary account number must be 9 to 18 digits.');
        return;
      }
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(resolvedIfsc)) {
        setError('Enter a valid 11-character IFSC code (e.g. HDFC0000240).');
        return;
      }
    }

    if (purpose.trim().length < 3) {
      setError('Enter a clear payment purpose / invoice reference.');
      return;
    }

    const res = onSubmitTransfer({
      sourceAccountId: sourceAcc.id,
      channel,
      beneficiaryName: resolvedBenName,
      beneficiaryAccount: resolvedBenAcc,
      beneficiaryIfsc: resolvedIfsc,
      amount: parsedAmount,
      purpose: purpose.trim(),
    });

    if (!res.ok) {
      setError(res.error || 'Transfer submission failed.');
      return;
    }

    setAmountStr('');
    setPurpose('');
    if (channel !== 'INTERNAL') {
      setBeneficiaryName('');
      setBeneficiaryAccount('');
    }
    if (res.routedToMakerChecker) {
      setTab('APPROVALS');
    } else if (res.receipt) {
      onShowReceipt(res.receipt);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C7D0CE]">
            <SparkleIcon className="w-3.5 h-3.5 text-[#FF6B00] shrink-0" />
            <span>
              Payment Rails · Maker-Checker Threshold{' '}
              <span className="font-mono-num text-white">
                {formatInr(MAKER_CHECKER_THRESHOLD)}
              </span>
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1">
            Interbank Transfers & Maker-Checker Approvals
          </h1>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#082726] border border-[#1E4745] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setTab('INITIATE')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              tab === 'INITIATE'
                ? 'bg-[#FF6B00] text-white'
                : 'text-[#C7D0CE] hover:text-white'
            }`}
          >
            Initiate Payment
          </button>
          <button
            type="button"
            onClick={() => setTab('APPROVALS')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              tab === 'APPROVALS'
                ? 'bg-[#FF6B00] text-white'
                : 'text-[#C7D0CE] hover:text-white'
            }`}
          >
            Approval Queue ({pendingQueue.length})
          </button>
        </div>
      </div>

      {tab === 'INITIATE' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleTransferSubmit}
            className="lg:col-span-8 rounded-xl bg-white text-[#062323] border border-[#062323]/12 p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-bold text-[#FF6B00]">Select Settlement Rail</span>
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#E8EAE9] border border-[#062323]/15">
                {(['NEFT', 'RTGS', 'IMPS', 'INTERNAL'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setChannel(r);
                      setError('');
                    }}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                      channel === r
                        ? 'bg-[#062323] text-white'
                        : 'text-[#2B3635] hover:text-[#062323]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#062323] mb-1.5">
                Debit Source Account
              </label>
              <select
                value={sourceAccountId}
                onChange={(e) => setSourceAccountId(Number(e.target.value))}
                className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2.5 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
              >
                {db.accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.accountNumber} · {acc.customerName} ({acc.accountType}) — Bal{' '}
                    {formatInr(acc.balance)}
                  </option>
                ))}
              </select>
            </div>

            {channel === 'INTERNAL' ? (
              <div>
                <label className="block text-xs font-bold text-[#062323] mb-1.5">
                  Internal PES BANK Beneficiary Account
                </label>
                <select
                  value={resolvedInternalTargetId}
                  onChange={(e) => setInternalTargetId(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2.5 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                >
                  {availableInternalTargets.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.accountNumber} · {acc.customerName} ({acc.ifsc})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#062323] mb-1.5">
                    Beneficiary Name
                  </label>
                  <input
                    type="text"
                    value={beneficiaryName}
                    onChange={(e) => setBeneficiaryName(e.target.value)}
                    placeholder="e.g. Kirloskar CNC Systems"
                    className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] focus:outline-none focus:border-[#FF6B00]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#062323] mb-1.5">
                    Beneficiary Account #
                  </label>
                  <input
                    type="text"
                    value={beneficiaryAccount}
                    onChange={(e) => setBeneficiaryAccount(e.target.value)}
                    placeholder="601900284110"
                    className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#062323] mb-1.5">
                    Beneficiary IFSC Code
                  </label>
                  <input
                    type="text"
                    maxLength={11}
                    value={beneficiaryIfsc}
                    onChange={(e) => setBeneficiaryIfsc(e.target.value.toUpperCase())}
                    placeholder="HDFC0000240"
                    className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#062323] mb-1.5">
                  Transfer Amount (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  placeholder="e.g. 125000.00"
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3.5 py-2 text-sm text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#062323] mb-1.5">
                  Purpose / Invoice Reference
                </label>
                <input
                  type="text"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="e.g. Vendor settlement Invoice #904"
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3.5 py-2 text-xs text-[#062323] focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs font-semibold text-[#B91C1C]" role="alert">
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs text-[#2B3635]">
                Routing:{' '}
                <span
                  className={`font-bold ${
                    requiresChecker ? 'text-[#B45309]' : 'text-[#0E6F4E]'
                  }`}
                >
                  {requiresChecker
                    ? 'Exceeds ₹50,000 — Routes to Manager Maker-Checker Queue'
                    : 'Within ₹50,000 — Instant Straight-Through Settlement'}
                </span>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs font-bold px-5 py-2.5 cursor-pointer transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {requiresChecker
                    ? `Submit ${channel} for Checker Approval`
                    : `Settle ${channel} Transfer`}
                </span>
              </button>
            </div>
          </form>

          {/* Rail Specifications Panel (Warm Grey Card) */}
          <div className="lg:col-span-4 rounded-xl bg-[#E8EAE9] text-[#062323] border border-[#062323]/12 p-5 space-y-4">
            <h2 className="font-display text-base font-extrabold text-[#062323]">
              Clearing & Maker-Checker Rules
            </h2>
            <div className="space-y-3 text-xs text-[#2B3635] leading-relaxed">
              <div className="pb-3 border-b border-[#062323]/12">
                <div className="font-bold text-[#062323]">NEFT (National Electronic Funds)</div>
                <p className="mt-1">Half-hourly batch clearing across all IFSC branches, ₹1 minimum.</p>
              </div>
              <div className="pb-3 border-b border-[#062323]/12">
                <div className="font-bold text-[#062323]">RTGS (Real-Time Gross Settlement)</div>
                <p className="mt-1">High-value continuous settlement for transfers ≥ ₹2,00,000.00.</p>
              </div>
              <div className="pb-3 border-b border-[#062323]/12">
                <div className="font-bold text-[#062323]">IMPS (Immediate Payment Service)</div>
                <p className="mt-1">24x7 instant interbank settlement up to ₹5,00,000.00 per entry.</p>
              </div>
              <div>
                <div className="font-bold text-[#FF6B00]">Dual-Control Policy</div>
                <p className="mt-1">
                  All transfers above ₹50,000 require Branch Manager Checker sign-off before ledger
                  settlement.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Role Info Banner when not Branch Manager */}
          {activeRole !== 'BRANCH_MANAGER' && (
            <div className="rounded-xl bg-[#E8EAE9] text-[#062323] border border-[#FF6B00] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span>
                Maker-Checker authorization requires{' '}
                <strong className="font-extrabold">Branch Manager</strong> authority. Switch roles
                to approve or reject pending items.
              </span>
              <button
                type="button"
                onClick={() => onSwitchRole('BRANCH_MANAGER')}
                className="rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs font-bold px-3.5 py-1.5 cursor-pointer"
              >
                Switch to Branch Manager
              </button>
            </div>
          )}

          {approvalError && (
            <p className="text-xs font-semibold text-red-400">{approvalError}</p>
          )}

          {/* Pending Maker-Checker Queue */}
          <div className="rounded-xl bg-white text-[#062323] border border-[#062323]/12 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-[#062323]">
                Pending Maker-Checker Authorization ({pendingQueue.length})
              </h2>
              <span className="text-xs font-semibold text-[#2B3635]">Threshold &gt; ₹50,000.00</span>
            </div>

            {pendingQueue.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#2B3635] flex flex-col items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-[#0E6F4E]" />
                <span>No outbound transfers waiting in the Maker-Checker approval queue.</span>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingQueue.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-[#E8EAE9] border border-[#062323]/15 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-mono-num">
                          <Clock3 className="w-3.5 h-3.5 text-[#FF6B00]" />
                          <span className="font-bold text-[#FF6B00]">{item.refId}</span>
                          <span className="text-[#2B3635]">· {item.channel}</span>
                          <span className="text-[#2B3635]">· {formatDateTime(item.createdAt)}</span>
                        </div>
                        <div className="text-sm font-extrabold text-[#062323] mt-1">
                          {item.sourceCustomerName} → {item.beneficiaryName}
                        </div>
                        <div className="font-mono-num text-xs text-[#2B3635] mt-0.5">
                          Debit {item.sourceAccountNumber} · Credit {item.beneficiaryAccount} (
                          {item.beneficiaryIfsc})
                        </div>
                        <div className="text-xs text-[#2B3635] mt-1">
                          Purpose: {item.purpose} · Maker: {item.makerName}
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="font-mono-num text-xl font-bold text-[#062323]">
                          {formatInr(item.amount)}
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={riskLoadingId === item.id}
                            onClick={() => handleAnalyzeRisk(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#062323] hover:bg-[#0B3433] disabled:opacity-60 text-white text-xs font-bold px-3.5 py-1.5 cursor-pointer transition-colors"
                          >
                            {riskLoadingId === item.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF6B00]" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5 text-[#FF6B00]" />
                            )}
                            <span>
                              {riskLoadingId === item.id ? 'Analyzing...' : 'AI Risk Analysis'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setApprovalError('');
                              const res = onApproveRequest(item.id);
                              if (!res.ok) setApprovalError(res.error || 'Approval failed.');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E6F4E] hover:bg-[#0A573D] text-white text-xs font-bold px-3.5 py-1.5 cursor-pointer transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve & Settle</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setApprovalError('');
                              setRejectingId(item.id);
                              setRejectReason('');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-bold px-3.5 py-1.5 cursor-pointer transition-colors"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Inline AI AML Risk Analysis Error */}
                    {riskErrors[item.id] && (
                      <div
                        className="rounded-lg bg-red-50 border border-[#B91C1C]/35 px-3.5 py-2.5 text-xs font-semibold text-[#B91C1C] flex items-start gap-2"
                        role="alert"
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{riskErrors[item.id]}</span>
                      </div>
                    )}

                    {/* Inline AI AML & Maker-Checker Risk Report */}
                    {riskResults[item.id] && (() => {
                      const analysis = riskResults[item.id];
                      const badgeStyle =
                        analysis.riskLevel === 'CRITICAL' || analysis.riskLevel === 'HIGH'
                          ? 'bg-[#B91C1C] text-white'
                          : analysis.riskLevel === 'MEDIUM'
                            ? 'bg-[#B45309] text-white'
                            : 'bg-[#0E6F4E] text-white';
                      const recStyle =
                        analysis.recommendation === 'REJECT'
                          ? 'text-[#F87171]'
                          : analysis.recommendation === 'HOLD_FOR_REVIEW'
                            ? 'text-[#FBBF24]'
                            : 'text-[#34D399]';
                      return (
                        <div className="rounded-xl bg-[#062323] text-white border border-[#1E4745] p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#19403E]">
                            <div className="flex items-center gap-2 text-xs font-bold">
                              <ShieldAlert className="w-4 h-4 text-[#FF6B00]" />
                              <span>AI AML &amp; Maker-Checker Risk Brief</span>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`rounded-md px-2 py-0.5 font-mono-num text-[11px] font-bold ${badgeStyle}`}
                              >
                                {analysis.riskLevel} · {analysis.riskScore}/100
                              </span>
                              <span className={`font-mono-num text-[11px] font-bold ${recStyle}`}>
                                {analysis.recommendation.replace(/_/g, ' ')}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs text-[#E8EAE9] leading-relaxed">
                            {analysis.summary}
                          </p>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                            <div className="rounded-lg bg-[#082726] border border-[#1E4745] p-3">
                              <div className="font-bold text-[#FF6B00] mb-1.5">
                                Key Risk Signals
                              </div>
                              {analysis.redFlags.length > 0 ? (
                                <ul className="space-y-1 text-[#C7D0CE] list-disc list-inside">
                                  {analysis.redFlags.map((flag, i) => (
                                    <li key={i}>{flag}</li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-[#C7D0CE]">No material AML red flags detected.</p>
                              )}
                            </div>

                            <div className="rounded-lg bg-[#082726] border border-[#1E4745] p-3">
                              <div className="font-bold text-[#34D399] mb-1.5">
                                Compliance Checks
                              </div>
                              {analysis.complianceChecks.length > 0 ? (
                                <ul className="space-y-1 text-[#C7D0CE] list-disc list-inside">
                                  {analysis.complianceChecks.map((check, i) => (
                                    <li key={i}>{check}</li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-[#C7D0CE]">Standard branch checks passed.</p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                            <span className="text-[#C7D0CE]">
                              <strong className="text-white">Recommended Action:</strong>{' '}
                              {analysis.recommendedAction}
                            </span>
                            {analysis.recommendation !== 'APPROVE' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingId(item.id);
                                  setRejectReason(
                                    `AI Risk Flag (${analysis.riskLevel}, ${analysis.riskScore}/100): ${analysis.recommendedAction}`.slice(
                                      0,
                                      160
                                    )
                                  );
                                }}
                                className="rounded-md bg-[#FF6B00] hover:bg-[#E05E00] text-white font-bold px-2.5 py-1 cursor-pointer transition-colors"
                              >
                                Pre-fill Reject Reason
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {rejectingId === item.id && (
                      <div className="pt-3 border-t border-[#062323]/15 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="Enter mandatory rejection reason (e.g. Invoice mismatch / AML hold)"
                          className="flex-1 min-w-[220px] rounded-lg bg-white border border-[#B91C1C]/50 px-3 py-1.5 text-xs text-[#062323] focus:outline-none focus:border-[#B91C1C]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (rejectReason.trim().length < 4) {
                              setApprovalError('Enter a clear rejection reason before declining.');
                              return;
                            }
                            const res = onRejectRequest(item.id, rejectReason.trim());
                            if (!res.ok) {
                              setApprovalError(res.error || 'Rejection failed.');
                              return;
                            }
                            setRejectingId(null);
                            setRejectReason('');
                          }}
                          className="rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-bold px-3.5 py-1.5 cursor-pointer"
                        >
                          Confirm Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectingId(null)}
                          className="rounded-lg border border-[#062323]/25 bg-white px-3 py-1.5 text-xs font-semibold text-[#062323] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Resolved Maker-Checker History */}
          {historyQueue.length > 0 && (
            <div className="rounded-xl bg-[#E8EAE9] text-[#062323] border border-[#062323]/12 p-5">
              <h3 className="font-display text-sm font-extrabold text-[#062323] mb-3">
                Resolved Maker-Checker Decisions ({historyQueue.length})
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#062323]/15 text-[11px] font-bold text-[#2B3635]">
                      <th className="py-2 pr-3">Ref ID</th>
                      <th className="py-2 pr-3">Source → Beneficiary</th>
                      <th className="py-2 pr-3">Channel</th>
                      <th className="py-2 pr-3">Checker / Notes</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#062323]/10 text-xs">
                    {historyQueue.map((h) => (
                      <tr key={h.id}>
                        <td className="py-2.5 pr-3 font-mono-num font-bold text-[#FF6B00]">
                          {h.refId}
                        </td>
                        <td className="py-2.5 pr-3 text-[#062323] font-medium">
                          {h.sourceCustomerName} → {h.beneficiaryName}
                        </td>
                        <td className="py-2.5 pr-3 font-mono-num text-[#2B3635]">{h.channel}</td>
                        <td className="py-2.5 pr-3 text-[#2B3635]">
                          {h.checkerName || 'Branch Manager'}
                          {h.rejectionReason ? ` · ${h.rejectionReason}` : ''}
                        </td>
                        <td
                          className={`py-2.5 pr-3 font-bold ${
                            h.status === 'APPROVED' ? 'text-[#0E6F4E]' : 'text-[#B91C1C]'
                          }`}
                        >
                          {h.status}
                        </td>
                        <td className="py-2.5 text-right font-mono-num font-bold text-[#062323]">
                          {formatInr(h.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
