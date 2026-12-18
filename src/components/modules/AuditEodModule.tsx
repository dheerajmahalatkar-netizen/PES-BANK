import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Lock,
  RotateCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { exportCsv, formatDateTime, formatInr, STAFF_PROFILES } from '../../lib/cbsEngine';
import {
  CbsDatabaseState,
  ReceiptData,
  StaffRole,
  TxChannel,
} from '../../lib/cbsTypes';
import { SparkleIcon } from '../EditorialMotifs';

interface AuditEodModuleProps {
  db: CbsDatabaseState;
  activeRole: StaffRole;
  onCloseBusinessDay: () => { ok: boolean; error?: string };
  onReopenNextDay: () => void;
  onShowReceipt: (receipt: ReceiptData) => void;
}

export const AuditEodModule: React.FC<AuditEodModuleProps> = ({
  db,
  activeRole,
  onCloseBusinessDay,
  onReopenNextDay,
  onShowReceipt,
}) => {
  const [tab, setTab] = useState<'AUDIT' | 'LEDGER' | 'EOD'>('AUDIT');
  const [auditSearch, setAuditSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | StaffRole>('ALL');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState<'ALL' | TxChannel>('ALL');

  // EOD Checklist State
  const [checkCashVerified, setCheckCashVerified] = useState(true);
  const [checkVaultVerified, setCheckVaultVerified] = useState(true);
  const [checkClearingBalanced, setCheckClearingBalanced] = useState(true);
  const [eodError, setEodError] = useState('');

  const filteredAudits = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return [...db.auditLogs]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((log) => {
        if (roleFilter !== 'ALL' && log.actorRole !== roleFilter) return false;
        if (!q) return true;
        return (
          log.refId.toLowerCase().includes(q) ||
          log.actorName.toLowerCase().includes(q) ||
          log.actionType.toLowerCase().includes(q) ||
          log.details.toLowerCase().includes(q) ||
          log.entityRef.toLowerCase().includes(q)
        );
      });
  }, [db.auditLogs, auditSearch, roleFilter]);

  const filteredLedger = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return [...db.transactions]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((tx) => {
        if (channelFilter !== 'ALL' && tx.channel !== channelFilter) return false;
        if (!q) return true;
        return (
          tx.refId.toLowerCase().includes(q) ||
          tx.customerName.toLowerCase().includes(q) ||
          tx.accountNumber.toLowerCase().includes(q) ||
          tx.counterpartyName.toLowerCase().includes(q) ||
          tx.purpose.toLowerCase().includes(q)
        );
      });
  }, [db.transactions, ledgerSearch, channelFilter]);

  const closingDrawerCash =
    db.cashDrawer.openingCash + db.cashDrawer.cashIn - db.cashDrawer.cashOut;
  const netDrawerFlow = db.cashDrawer.cashIn - db.cashDrawer.cashOut;
  const pendingApprovalsCount = db.approvals.filter((a) => a.status === 'PENDING').length;
  const pendingKycCount = db.accounts.filter((a) => a.kycStatus === 'PENDING').length;
  const openAlertsCount = db.complianceAlerts.filter((a) => a.status === 'OPEN').length;

  const handleExportAuditCsv = () => {
    exportCsv(
      `pesbank_audit_trail_${db.cashDrawer.businessDate}.csv`,
      ['RefID', 'Timestamp', 'Actor', 'Role', 'ActionType', 'EntityRef', 'Amount', 'Status', 'Details'],
      filteredAudits.map((l) => [
        l.refId,
        l.createdAt,
        l.actorName,
        STAFF_PROFILES[l.actorRole].label,
        l.actionType,
        l.entityRef,
        l.amount !== undefined ? l.amount.toFixed(2) : '',
        l.status,
        l.details,
      ])
    );
  };

  const handleExportLedgerCsv = () => {
    exportCsv(
      `pesbank_branch_ledger_${db.cashDrawer.businessDate}.csv`,
      [
        'RefID',
        'Timestamp',
        'AccountNumber',
        'CustomerName',
        'Channel',
        'Type',
        'Amount',
        'BalanceAfter',
        'Counterparty',
        'IFSC',
        'Purpose',
        'Status',
        'Maker',
        'Checker',
      ],
      filteredLedger.map((tx) => [
        tx.refId,
        tx.createdAt,
        tx.accountNumber,
        tx.customerName,
        tx.channel,
        tx.type,
        tx.amount.toFixed(2),
        tx.balanceAfter.toFixed(2),
        tx.counterpartyName,
        tx.counterpartyIfsc,
        tx.purpose,
        tx.status,
        tx.makerName,
        tx.checkerName || '',
      ])
    );
  };

  const handleEodClose = () => {
    setEodError('');
    if (!checkCashVerified || !checkVaultVerified || !checkClearingBalanced) {
      setEodError('Complete all three reconciliation verification checks before closing the business day.');
      return;
    }
    const res = onCloseBusinessDay();
    if (!res.ok) {
      setEodError(res.error || 'Could not close business day.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C7D0CE]">
            <SparkleIcon className="w-3.5 h-3.5 text-[#FF6B00] shrink-0" />
            <span>Immutable Compliance Trail · Ledger Exports · End-of-Day Sign-Off</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1">
            Audit Logs, Ledger & EOD Reconciliation
          </h1>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#082726] border border-[#1E4745]">
          <button
            type="button"
            onClick={() => setTab('AUDIT')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              tab === 'AUDIT'
                ? 'bg-[#FF6B00] text-white'
                : 'text-[#C7D0CE] hover:text-white'
            }`}
          >
            Audit Trail ({db.auditLogs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('LEDGER')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              tab === 'LEDGER'
                ? 'bg-[#FF6B00] text-white'
                : 'text-[#C7D0CE] hover:text-white'
            }`}
          >
            Branch Ledger ({db.transactions.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('EOD')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              tab === 'EOD'
                ? 'bg-[#FF6B00] text-white'
                : 'text-[#C7D0CE] hover:text-white'
            }`}
          >
            EOD Reconciliation
          </button>
        </div>
      </div>

      {tab === 'AUDIT' && (
        <div className="rounded-xl bg-white text-[#062323] border border-[#062323]/12 p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#2B3635] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Search Ref ID, actor, action, or details..."
                className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 pl-8 pr-3 py-2 text-xs text-[#062323] focus:outline-none focus:border-[#FF6B00]"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'ALL' | StaffRole)}
              className="rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs font-semibold text-[#062323] focus:outline-none focus:border-[#FF6B00]"
            >
              <option value="ALL">All Staff Roles</option>
              <option value="BRANCH_MANAGER">Branch Manager</option>
              <option value="TELLER">Teller / Cashier</option>
              <option value="LOAN_OFFICER">Loan Officer</option>
              <option value="COMPLIANCE_OFFICER">Compliance & KYC Officer</option>
            </select>
            <button
              type="button"
              onClick={handleExportAuditCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs font-bold px-3.5 py-2 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Audit CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#062323]/15 text-[11px] font-bold text-[#2B3635]">
                  <th className="py-2.5 pr-3">Timestamp / Ref</th>
                  <th className="py-2.5 pr-3">Actor & Role</th>
                  <th className="py-2.5 pr-3">Action Type</th>
                  <th className="py-2.5 pr-3">Entity / Amount</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5">Audit Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#062323]/10 text-xs">
                {filteredAudits.map((log) => (
                  <tr key={log.id} className="hover:bg-[#E8EAE9]/50 transition-colors">
                    <td className="py-2.5 pr-3 font-mono-num whitespace-nowrap">
                      <div className="font-bold text-[#FF6B00]">{log.refId}</div>
                      <div className="text-[11px] text-[#2B3635]">
                        {formatDateTime(log.createdAt)}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <div className="font-bold text-[#062323]">{log.actorName}</div>
                      <div className="text-[11px] text-[#2B3635]">
                        {STAFF_PROFILES[log.actorRole].shortLabel}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono-num text-[#062323] whitespace-nowrap">
                      {log.actionType}
                    </td>
                    <td className="py-2.5 pr-3 font-mono-num whitespace-nowrap">
                      <div className="text-[#2B3635]">{log.entityRef}</div>
                      {log.amount !== undefined && (
                        <div className="text-[#062323] font-bold">{formatInr(log.amount)}</div>
                      )}
                    </td>
                    <td
                      className={`py-2.5 pr-3 font-bold whitespace-nowrap ${
                        log.status === 'SUCCESS'
                          ? 'text-[#0E6F4E]'
                          : log.status === 'PENDING' || log.status === 'WARNING'
                            ? 'text-[#B45309]'
                            : 'text-[#B91C1C]'
                      }`}
                    >
                      {log.status}
                    </td>
                    <td className="py-2.5 text-[#2B3635]">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'LEDGER' && (
        <div className="rounded-xl bg-white text-[#062323] border border-[#062323]/12 p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#2B3635] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Search Ref ID, customer, account #, counterparty..."
                className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 pl-8 pr-3 py-2 text-xs text-[#062323] focus:outline-none focus:border-[#FF6B00]"
              />
            </div>
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value as 'ALL' | TxChannel)}
              className="rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs font-semibold text-[#062323] focus:outline-none focus:border-[#FF6B00]"
            >
              <option value="ALL">All Channels</option>
              <option value="CASH_DEPOSIT">Cash Deposit</option>
              <option value="CASH_WITHDRAWAL">Cash Withdrawal</option>
              <option value="CHEQUE_CLEARING">Cheque Clearing</option>
              <option value="INTERNAL">Internal</option>
              <option value="NEFT">NEFT</option>
              <option value="RTGS">RTGS</option>
              <option value="IMPS">IMPS</option>
              <option value="LOAN_DISBURSAL">Loan Disbursal</option>
              <option value="EMI_PAYMENT">EMI Payment</option>
              <option value="FD_BOOKING">FD Booking</option>
            </select>
            <button
              type="button"
              onClick={handleExportLedgerCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs font-bold px-3.5 py-2 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Ledger CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#062323]/15 text-[11px] font-bold text-[#2B3635]">
                  <th className="py-2.5 pr-3">Ref ID / Time</th>
                  <th className="py-2.5 pr-3">Customer Account</th>
                  <th className="py-2.5 pr-3">Channel / Counterparty</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 pr-3 text-right">Amount</th>
                  <th className="py-2.5 text-right">Voucher</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#062323]/10 text-xs">
                {filteredLedger.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#E8EAE9]/50 transition-colors">
                    <td className="py-2.5 pr-3 font-mono-num whitespace-nowrap">
                      <div className="font-bold text-[#FF6B00]">{tx.refId}</div>
                      <div className="text-[11px] text-[#2B3635]">
                        {formatDateTime(tx.createdAt)}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-[#062323]">{tx.customerName}</div>
                      <div className="font-mono-num text-[11px] text-[#2B3635]">
                        {tx.accountNumber}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-mono-num font-semibold text-[#062323]">{tx.channel}</div>
                      <div className="text-[11px] text-[#2B3635]">
                        {tx.counterpartyName} ({tx.counterpartyIfsc})
                      </div>
                    </td>
                    <td
                      className={`py-2.5 pr-3 font-bold ${
                        tx.status === 'SETTLED'
                          ? 'text-[#0E6F4E]'
                          : tx.status === 'PENDING_APPROVAL'
                            ? 'text-[#B45309]'
                            : 'text-[#B91C1C]'
                      }`}
                    >
                      {tx.status}
                    </td>
                    <td
                      className={`py-2.5 pr-3 text-right font-mono-num font-bold whitespace-nowrap ${
                        tx.type === 'CREDIT' ? 'text-[#0E6F4E]' : 'text-[#062323]'
                      }`}
                    >
                      {tx.type === 'CREDIT' ? '+' : '-'}
                      {formatInr(tx.amount)}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">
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
                        className="text-xs font-bold text-[#FF6B00] hover:underline cursor-pointer"
                      >
                        Receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'EOD' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-xl bg-[#E8EAE9] text-[#062323] border border-[#062323]/12 p-5 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#062323]">
                  End-of-Day (EOD) Cash & Clearing Summary
                </h2>
                <p className="text-xs text-[#2B3635] mt-0.5">
                  Business Date <span className="font-mono-num">{db.cashDrawer.businessDate}</span> ·
                  Branch {db.branchCode}
                </p>
              </div>
              <span
                className={`font-mono-num text-xs font-bold ${
                  db.cashDrawer.dayClosed ? 'text-[#0E6F4E]' : 'text-[#FF6B00]'
                }`}
              >
                {db.cashDrawer.dayClosed ? 'EOD CLOSED' : 'OPEN BUSINESS DAY'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-xs">
              <div className="rounded-xl bg-white border border-[#062323]/12 p-3.5">
                <div className="text-[#2B3635]">Opening Drawer Cash</div>
                <div className="font-mono-num text-base font-bold text-[#062323] mt-1">
                  {formatInr(db.cashDrawer.openingCash)}
                </div>
              </div>
              <div className="rounded-xl bg-white border border-[#062323]/12 p-3.5">
                <div className="text-[#2B3635]">Cash Deposits In</div>
                <div className="font-mono-num text-base font-bold text-[#0E6F4E] mt-1">
                  +{formatInr(db.cashDrawer.cashIn)}
                </div>
              </div>
              <div className="rounded-xl bg-white border border-[#062323]/12 p-3.5">
                <div className="text-[#2B3635]">Cash Withdrawals Out</div>
                <div className="font-mono-num text-base font-bold text-[#B45309] mt-1">
                  -{formatInr(db.cashDrawer.cashOut)}
                </div>
              </div>
              <div className="rounded-xl bg-white border border-[#062323]/12 p-3.5">
                <div className="text-[#2B3635]">Net Drawer Flow</div>
                <div className="font-mono-num text-base font-bold text-[#062323] mt-1">
                  {netDrawerFlow >= 0 ? '+' : ''}
                  {formatInr(netDrawerFlow)}
                </div>
              </div>
              <div className="rounded-xl bg-[#062323] text-white p-3.5">
                <div className="text-[#C7D0CE]">Closing Teller Drawer</div>
                <div className="font-mono-num text-base font-bold text-[#FF6B00] mt-1">
                  {formatInr(closingDrawerCash)}
                </div>
              </div>
              <div className="rounded-xl bg-white border border-[#062323]/12 p-3.5">
                <div className="text-[#2B3635]">Vault Cash Reserve</div>
                <div className="font-mono-num text-base font-bold text-[#062323] mt-1">
                  {formatInr(db.cashDrawer.vaultBalance)}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-[#062323]/12 p-4 grid grid-cols-3 gap-4 text-xs">
              <div>
                <div className="text-[#2B3635]">Pending Maker-Checker</div>
                <div
                  className={`font-mono-num text-lg font-bold mt-0.5 ${
                    pendingApprovalsCount > 0 ? 'text-[#B45309]' : 'text-[#0E6F4E]'
                  }`}
                >
                  {pendingApprovalsCount}
                </div>
              </div>
              <div>
                <div className="text-[#2B3635]">Pending KYC Files</div>
                <div
                  className={`font-mono-num text-lg font-bold mt-0.5 ${
                    pendingKycCount > 0 ? 'text-[#B45309]' : 'text-[#0E6F4E]'
                  }`}
                >
                  {pendingKycCount}
                </div>
              </div>
              <div>
                <div className="text-[#2B3635]">Open Compliance Alerts</div>
                <div
                  className={`font-mono-num text-lg font-bold mt-0.5 ${
                    openAlertsCount > 0 ? 'text-[#B45309]' : 'text-[#0E6F4E]'
                  }`}
                >
                  {openAlertsCount}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl bg-white text-[#062323] border border-[#062323]/12 p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#062323]">
              <ShieldCheck className="w-4 h-4 text-[#FF6B00]" />
              <span>Reconciliation & Close Business Day</span>
            </div>

            <div className="space-y-3 text-xs text-[#2B3635]">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkCashVerified}
                  onChange={(e) => setCheckCashVerified(e.target.checked)}
                  className="mt-0.5 accent-[#FF6B00]"
                />
                <span>
                  Physical teller drawer cash matches closing ledger figure of{' '}
                  <strong className="font-mono-num text-[#062323]">
                    {formatInr(closingDrawerCash)}
                  </strong>
                  .
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkVaultVerified}
                  onChange={(e) => setCheckVaultVerified(e.target.checked)}
                  className="mt-0.5 accent-[#FF6B00]"
                />
                <span>
                  Main vault custody seal verified at{' '}
                  <strong className="font-mono-num text-[#062323]">
                    {formatInr(db.cashDrawer.vaultBalance)}
                  </strong>
                  .
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkClearingBalanced}
                  onChange={(e) => setCheckClearingBalanced(e.target.checked)}
                  className="mt-0.5 accent-[#FF6B00]"
                />
                <span>NEFT / RTGS / CTS cheque clearing batch totals reconciled with core ledger.</span>
              </label>
            </div>

            {eodError && <p className="text-xs font-semibold text-[#B91C1C]">{eodError}</p>}

            {db.cashDrawer.dayClosed ? (
              <div className="rounded-xl bg-[#062323] text-white p-4 space-y-3 text-xs">
                <div className="flex items-center gap-2 font-bold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Business Day Closed Successfully</span>
                </div>
                <p className="text-[#C7D0CE]">
                  Signed off by {db.cashDrawer.closedBy || 'Branch Manager'} at{' '}
                  <span className="font-mono-num text-white">
                    {db.cashDrawer.closedAt ? formatDateTime(db.cashDrawer.closedAt) : ''}
                  </span>
                  .
                </p>
                <button
                  type="button"
                  onClick={onReopenNextDay}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white font-bold px-4 py-2 cursor-pointer transition-colors"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Roll Over to Next Business Day</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2 pt-1">
                {activeRole !== 'BRANCH_MANAGER' && (
                  <p className="text-[11px] text-[#B45309] font-semibold">
                    Current role: {STAFF_PROFILES[activeRole].label}. Branch Manager sign-off is
                    recorded automatically on EOD close.
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleEodClose}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs font-bold py-3 px-4 cursor-pointer transition-colors"
                >
                  <Lock className="w-4 h-4" />
                  <span>Close Business Day & Lock EOD Ledger</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
