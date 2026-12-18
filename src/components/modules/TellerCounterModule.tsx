import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  FileCheck2,
  Printer,
  Search,
  Vault,
} from 'lucide-react';
import { formatDateTime, formatInr } from '../../lib/cbsEngine';
import {
  CbsDatabaseState,
  CustomerAccount,
  ReceiptData,
  TxChannel,
} from '../../lib/cbsTypes';
import { ConcentricArcs, SparkleIcon } from '../EditorialMotifs';

export type TellerMode = 'CASH_DEPOSIT' | 'CASH_WITHDRAWAL' | 'CHEQUE_CLEARING' | 'INTERNAL';

interface TellerCounterModuleProps {
  db: CbsDatabaseState;
  initialMode?: TellerMode;
  preselectedAccountId?: number | null;
  onExecuteCounterTx: (params: {
    accountId: number;
    targetAccountId?: number;
    mode: TellerMode;
    amount: number;
    purpose: string;
    chequeRef?: string;
  }) => { ok: boolean; error?: string; receipt?: ReceiptData };
  onVaultReplenish: (amount: number, direction: 'TO_DRAWER' | 'TO_VAULT') => {
    ok: boolean;
    error?: string;
  };
  onShowReceipt: (receipt: ReceiptData) => void;
}

export const TellerCounterModule: React.FC<TellerCounterModuleProps> = ({
  db,
  initialMode = 'CASH_DEPOSIT',
  preselectedAccountId = null,
  onExecuteCounterTx,
  onVaultReplenish,
  onShowReceipt,
}) => {
  const [mode, setMode] = useState<TellerMode>(initialMode);
  const [lookupQuery, setLookupQuery] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState<number>(
    preselectedAccountId || db.accounts[0]?.id || 1
  );
  const [targetAccountId, setTargetAccountId] = useState<number>(db.accounts[1]?.id || 2);
  const [amountStr, setAmountStr] = useState('');
  const [purpose, setPurpose] = useState('');
  const [chequeRef, setChequeRef] = useState('');
  const [error, setError] = useState('');
  const [lastReceipt, setLastReceipt] = useState<ReceiptData | null>(null);

  const [vaultAmountStr, setVaultAmountStr] = useState('');
  const [vaultError, setVaultError] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (preselectedAccountId) {
      setSelectedAccountId(preselectedAccountId);
    }
  }, [preselectedAccountId]);

  const matchingAccounts = useMemo(() => {
    const q = lookupQuery.trim().toLowerCase();
    if (!q) return db.accounts;
    return db.accounts.filter(
      (a) =>
        a.accountNumber.toLowerCase().includes(q) ||
        a.customerId.toLowerCase().includes(q) ||
        a.customerName.toLowerCase().includes(q)
    );
  }, [db.accounts, lookupQuery]);

  const selectedAccount: CustomerAccount | undefined =
    db.accounts.find((a) => a.id === selectedAccountId) || matchingAccounts[0];

  const availableTargets = useMemo(
    () => db.accounts.filter((a) => a.id !== selectedAccount?.id),
    [db.accounts, selectedAccount]
  );

  const resolvedTargetAccountId = useMemo(() => {
    if (availableTargets.some((a) => a.id === targetAccountId)) {
      return targetAccountId;
    }
    return availableTargets[0]?.id || targetAccountId;
  }, [availableTargets, targetAccountId]);

  const closingCash =
    db.cashDrawer.openingCash + db.cashDrawer.cashIn - db.cashDrawer.cashOut;

  const counterTxs = useMemo(() => {
    const channels: TxChannel[] = [
      'CASH_DEPOSIT',
      'CASH_WITHDRAWAL',
      'CHEQUE_CLEARING',
      'INTERNAL',
    ];
    return [...db.transactions]
      .filter((t) => channels.includes(t.channel))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8);
  }, [db.transactions]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedAccount) {
      setError('Select a valid customer account via Account Lookup.');
      return;
    }
    const parsed = parseFloat(amountStr.replace(/,/g, ''));
    if (Number.isNaN(parsed) || parsed <= 0) {
      setError('Enter a valid transaction amount greater than ₹0.00.');
      return;
    }
    if (mode === 'CHEQUE_CLEARING' && chequeRef.trim().length < 4) {
      setError('Enter a valid 6-digit CTS cheque number.');
      return;
    }
    if (mode === 'INTERNAL' && resolvedTargetAccountId === selectedAccount.id) {
      setError('Source and destination accounts must be different.');
      return;
    }

    const res = onExecuteCounterTx({
      accountId: selectedAccount.id,
      targetAccountId: mode === 'INTERNAL' ? resolvedTargetAccountId : undefined,
      mode,
      amount: parsed,
      purpose: purpose.trim(),
      chequeRef: chequeRef.trim(),
    });

    if (!res.ok) {
      setError(res.error || 'Unable to process transaction.');
      return;
    }

    setAmountStr('');
    setPurpose('');
    setChequeRef('');
    if (res.receipt) {
      setLastReceipt(res.receipt);
    }
  };

  const handleVaultTransfer = (direction: 'TO_DRAWER' | 'TO_VAULT') => {
    setVaultError('');
    const amt = parseFloat(vaultAmountStr.replace(/,/g, ''));
    if (Number.isNaN(amt) || amt <= 0) {
      setVaultError('Enter a positive vault transfer amount.');
      return;
    }
    const res = onVaultReplenish(amt, direction);
    if (!res.ok) {
      setVaultError(res.error || 'Vault transfer failed.');
      return;
    }
    setVaultAmountStr('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C7D0CE]">
            <SparkleIcon className="w-3.5 h-3.5 text-[#FF6B00] shrink-0" />
            <span>
              Teller Terminal {db.cashDrawer.tellerId} · Business Date{' '}
              <span className="font-mono-num text-white">{db.cashDrawer.businessDate}</span>
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1">
            Teller Counter & Cash Management
          </h1>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#082726] border border-[#1E4745]">
          {(
            [
              ['CASH_DEPOSIT', 'Cash Deposit'],
              ['CASH_WITHDRAWAL', 'Cash Withdrawal'],
              ['CHEQUE_CLEARING', 'Cheque Clearing'],
              ['INTERNAL', 'Internal Transfer'],
            ] as Array<[TellerMode, string]>
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setMode(k);
                setError('');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                mode === k
                  ? 'bg-[#FF6B00] text-white'
                  : 'text-[#C7D0CE] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Crisp White Counter Transaction Form */}
        <div className="lg:col-span-7 rounded-xl bg-white text-[#062323] border border-[#062323]/12 p-5 sm:p-6 space-y-5">
          {/* Live Account Lookup */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold text-[#062323]">
              Customer Account Lookup (Account Number, CIF ID, or Name)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="relative sm:col-span-5">
                <Search className="w-3.5 h-3.5 text-[#2B3635] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={lookupQuery}
                  onChange={(e) => {
                    setLookupQuery(e.target.value);
                    const q = e.target.value.trim().toLowerCase();
                    const first = db.accounts.find(
                      (a) =>
                        a.accountNumber.toLowerCase().includes(q) ||
                        a.customerId.toLowerCase().includes(q) ||
                        a.customerName.toLowerCase().includes(q)
                    );
                    if (first) setSelectedAccountId(first.id);
                  }}
                  placeholder="Search CIF, Acc #, Name..."
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 pl-8 pr-3 py-2 text-xs text-[#062323] focus:outline-none focus:border-[#FF6B00]"
                />
              </div>

              <select
                value={selectedAccount?.id || ''}
                onChange={(e) => setSelectedAccountId(Number(e.target.value))}
                className="sm:col-span-7 rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
              >
                {matchingAccounts.length === 0 ? (
                  <option value="">No matching accounts</option>
                ) : (
                  matchingAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.accountNumber} · {acc.customerName} ({acc.accountType})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Selected Account Telemetry Strip */}
          {selectedAccount && (
            <div className="rounded-xl bg-[#062323] text-white p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <div className="text-[11px] text-[#C7D0CE]">Account Holder</div>
                <div className="font-semibold text-white truncate mt-0.5">
                  {selectedAccount.customerName}
                </div>
                <div className="font-mono-num text-[11px] text-[#C7D0CE]">
                  {selectedAccount.customerId}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#C7D0CE]">Available Balance</div>
                <div className="font-mono-num text-sm font-bold text-[#FF6B00] mt-0.5">
                  {formatInr(selectedAccount.balance)}
                </div>
                <div className="text-[11px] text-[#C7D0CE]">{selectedAccount.accountType}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#C7D0CE]">KYC Status</div>
                <div
                  className={`font-semibold mt-0.5 ${
                    selectedAccount.kycStatus === 'VERIFIED'
                      ? 'text-emerald-400'
                      : selectedAccount.kycStatus === 'PENDING'
                        ? 'text-amber-300'
                        : 'text-red-400'
                  }`}
                >
                  {selectedAccount.kycStatus}
                </div>
                <div className="font-mono-num text-[11px] text-[#C7D0CE]">
                  PAN {selectedAccount.panNumber}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#C7D0CE]">Account Status</div>
                <div
                  className={`font-semibold mt-0.5 ${
                    selectedAccount.frozen ? 'text-red-400' : 'text-emerald-400'
                  }`}
                >
                  {selectedAccount.frozen ? 'FROZEN' : 'OPERATIVE'}
                </div>
                <div className="font-mono-num text-[11px] text-[#C7D0CE]">
                  {selectedAccount.ifsc}
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'INTERNAL' && (
              <div>
                <label className="block text-xs font-bold text-[#062323] mb-1.5">
                  Credit Destination Account (Internal PES BANK)
                </label>
                <select
                  value={resolvedTargetAccountId}
                  onChange={(e) => setTargetAccountId(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                >
                  {availableTargets.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.accountNumber} · {acc.customerName} ({formatInr(acc.balance)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {mode === 'CHEQUE_CLEARING' && (
              <div>
                <label className="block text-xs font-bold text-[#062323] mb-1.5">
                  CTS Cheque Number & Drawee Reference
                </label>
                <input
                  type="text"
                  value={chequeRef}
                  onChange={(e) => setChequeRef(e.target.value)}
                  placeholder="e.g. CHQ-449012"
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3.5 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-[#062323] mb-1.5">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  placeholder="e.g. 25000.00"
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3.5 py-2 text-sm text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#062323] mb-1.5">
                  Narration / Voucher Purpose
                </label>
                <input
                  type="text"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder={
                    mode === 'CASH_DEPOSIT'
                      ? 'e.g. Counter cash deposit by bearer'
                      : mode === 'CASH_WITHDRAWAL'
                        ? 'e.g. Self cash withdrawal'
                        : mode === 'CHEQUE_CLEARING'
                          ? 'e.g. Clearing inward settlement'
                          : 'e.g. Intra-branch account transfer'
                  }
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3.5 py-2 text-xs text-[#062323] focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs font-semibold text-[#B91C1C]" role="alert">
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs font-bold px-5 py-2.5 cursor-pointer transition-colors"
              >
                {mode === 'CASH_DEPOSIT' && <ArrowDownToLine className="w-4 h-4" />}
                {mode === 'CASH_WITHDRAWAL' && <ArrowUpFromLine className="w-4 h-4" />}
                {mode === 'CHEQUE_CLEARING' && <FileCheck2 className="w-4 h-4" />}
                {mode === 'INTERNAL' && <ArrowLeftRight className="w-4 h-4" />}
                <span>
                  {mode === 'CASH_DEPOSIT'
                    ? 'Post Cash Deposit'
                    : mode === 'CASH_WITHDRAWAL'
                      ? 'Disburse Cash Withdrawal'
                      : mode === 'CHEQUE_CLEARING'
                        ? 'Clear & Credit Cheque'
                        : 'Post Internal Transfer'}
                </span>
              </button>

              {lastReceipt && (
                <button
                  type="button"
                  onClick={() => onShowReceipt(lastReceipt)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#062323]/25 bg-[#E8EAE9] hover:bg-[#062323] hover:text-white text-[#062323] text-xs font-bold px-4 py-2.5 cursor-pointer transition-colors"
                >
                  <Printer className="w-3.5 h-3.5 text-[#FF6B00]" />
                  <span>Print Last Receipt ({lastReceipt.refId})</span>
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Right: Live Teller Cash Drawer & Vault Control + Recent Vouchers */}
        <div className="lg:col-span-5 space-y-5">
          <div className="cbs-card-3d relative overflow-hidden rounded-xl bg-[#082726] border border-[#1E4745] p-5 space-y-4">
            <ConcentricArcs
              corner="top-right"
              strokeColor="#C7D0CE"
              className="w-24 h-24 absolute top-0 right-0 opacity-15"
            />
            <div className="relative z-10 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white">Teller Cash Drawer</h2>
              <span
                className={`font-mono-num text-xs font-bold ${
                  db.cashDrawer.dayClosed ? 'text-amber-300' : 'text-[#FF6B00]'
                }`}
              >
                {db.cashDrawer.dayClosed ? 'DAY CLOSED' : 'DRAWER OPEN'}
              </span>
            </div>

            <div className="relative z-10 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-[#062323] border border-[#19403E] p-3.5">
                <div className="text-[11px] text-[#C7D0CE]">Opening Cash</div>
                <div className="font-mono-num text-base font-bold text-white mt-1">
                  {formatInr(db.cashDrawer.openingCash)}
                </div>
              </div>
              <div className="rounded-lg bg-[#062323] border border-[#FF6B00]/45 p-3.5">
                <div className="text-[11px] text-[#C7D0CE]">Closing Drawer Cash</div>
                <div className="font-mono-num text-base font-bold text-[#FF6B00] mt-1">
                  {formatInr(closingCash)}
                </div>
              </div>
              <div className="rounded-lg bg-[#062323] border border-[#19403E] p-3.5">
                <div className="text-[11px] text-[#C7D0CE]">Cash In (Deposits)</div>
                <div className="font-mono-num text-base font-bold text-emerald-400 mt-1">
                  +{formatInr(db.cashDrawer.cashIn)}
                </div>
              </div>
              <div className="rounded-lg bg-[#062323] border border-[#19403E] p-3.5">
                <div className="text-[11px] text-[#C7D0CE]">Cash Out (Withdrawals)</div>
                <div className="font-mono-num text-base font-bold text-amber-300 mt-1">
                  -{formatInr(db.cashDrawer.cashOut)}
                </div>
              </div>
            </div>

            <div className="relative z-10 pt-3 border-t border-[#19403E] space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#C7D0CE] font-medium">
                  <Vault className="w-3.5 h-3.5 text-[#FF6B00]" />
                  <span>Main Branch Vault Reserve</span>
                </span>
                <span className="font-mono-num font-bold text-white">
                  {formatInr(db.cashDrawer.vaultBalance)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  step="1000"
                  value={vaultAmountStr}
                  onChange={(e) => setVaultAmountStr(e.target.value)}
                  placeholder="Vault indent ₹"
                  className="flex-1 min-w-[130px] rounded-lg bg-[#062323] border border-[#245350] px-3 py-1.5 text-xs text-white font-mono-num focus:outline-none focus:border-[#FF6B00]"
                />
                <button
                  type="button"
                  onClick={() => handleVaultTransfer('TO_DRAWER')}
                  className="rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs font-bold px-3 py-1.5 cursor-pointer transition-colors"
                >
                  Draw from Vault
                </button>
                <button
                  type="button"
                  onClick={() => handleVaultTransfer('TO_VAULT')}
                  className="rounded-lg bg-[#E8EAE9] hover:bg-white text-[#062323] text-xs font-bold px-3 py-1.5 cursor-pointer transition-colors"
                >
                  Drop to Vault
                </button>
              </div>
              {vaultError && <p className="text-xs font-semibold text-red-400">{vaultError}</p>}
            </div>
          </div>

          {/* Recent Counter Transactions with Receipt Trigger */}
          <div className="rounded-xl bg-[#E8EAE9] text-[#062323] border border-[#062323]/12 p-5">
            <h3 className="font-display text-sm font-extrabold text-[#062323] mb-3">
              Recent Counter & Clearing Vouchers
            </h3>
            <div className="divide-y divide-[#062323]/12">
              {counterTxs.map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-[#062323] truncate">{tx.customerName}</div>
                    <div className="font-mono-num text-[11px] text-[#2B3635]">
                      {tx.refId} · {tx.channel} · {formatDateTime(tx.createdAt)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`font-mono-num font-bold ${
                        tx.type === 'CREDIT' ? 'text-[#0E6F4E]' : 'text-[#062323]'
                      }`}
                    >
                      {tx.type === 'CREDIT' ? '+' : '-'}
                      {formatInr(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onShowReceipt({
                          refId: tx.refId,
                          title: `${tx.channel.replace('_', ' ')} Voucher`,
                          channel: tx.channel,
                          accountNumber: tx.accountNumber,
                          customerName: tx.customerName,
                          counterparty: tx.counterpartyName,
                          counterpartyIfsc: tx.counterpartyIfsc,
                          amount: tx.amount,
                          type: tx.type,
                          balanceAfter: tx.balanceAfter,
                          tellerId: db.cashDrawer.tellerId,
                          makerName: tx.makerName,
                          status: tx.status,
                          purpose: tx.purpose,
                          timestamp: tx.createdAt,
                        })
                      }
                      title="View Printable Receipt"
                      className="text-[#FF6B00] hover:underline font-bold cursor-pointer"
                    >
                      Receipt
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
