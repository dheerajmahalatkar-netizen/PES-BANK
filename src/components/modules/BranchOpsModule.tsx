import React from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  CheckCircle2,
  ClipboardCheck,
  UserPlus,
} from 'lucide-react';
import {
  computeDailyVolumeSeries,
  formatCompactInr,
  formatDateTime,
  formatInr,
} from '../../lib/cbsEngine';
import { CbsDatabaseState, StaffRole } from '../../lib/cbsTypes';
import { BranchVolumeChart, DepositCompositionCard } from '../BranchVolumeChart';
import { ConcentricArcs, SparkleIcon } from '../EditorialMotifs';

export type CbsModuleId =
  | 'branch-ops'
  | 'teller'
  | 'customers'
  | 'transfers'
  | 'loans'
  | 'audit';

interface BranchOpsModuleProps {
  db: CbsDatabaseState;
  activeRole: StaffRole;
  onNavigate: (
    module: CbsModuleId,
    options?: {
      tellerMode?: 'CASH_DEPOSIT' | 'CASH_WITHDRAWAL';
      openNewAccountModal?: boolean;
      transfersTab?: 'APPROVALS';
    }
  ) => void;
  onDismissAlert: (alertId: number) => void;
}

export const BranchOpsModule: React.FC<BranchOpsModuleProps> = ({
  db,
  onNavigate,
  onDismissAlert,
}) => {
  const totalDeposits = db.accounts.reduce((sum, a) => sum + a.balance, 0);
  const activeLoans = db.loans.filter((l) => l.status !== 'CLOSED');
  const activeLoanPortfolio = activeLoans.reduce((sum, l) => sum + l.outstandingBalance, 0);
  const overduePortfolio = db.loans
    .filter((l) => l.status === 'OVERDUE')
    .reduce((sum, l) => sum + l.outstandingBalance, 0);
  const npaRatio =
    activeLoanPortfolio > 0 ? (overduePortfolio / activeLoanPortfolio) * 100 : 0;

  const drawerClosing =
    db.cashDrawer.openingCash + db.cashDrawer.cashIn - db.cashDrawer.cashOut;
  const totalVaultAndDrawer = db.cashDrawer.vaultBalance + drawerClosing;

  const pendingApprovals = db.approvals.filter((a) => a.status === 'PENDING');
  const pendingApprovalValue = pendingApprovals.reduce((s, a) => s + a.amount, 0);

  const todayIso = new Date().toISOString().slice(0, 10);
  const todayTxs = db.transactions.filter(
    (t) => t.createdAt.slice(0, 10) === todayIso && t.status !== 'REJECTED'
  );
  const dailyVolume = todayTxs.reduce((s, t) => s + t.amount, 0);

  const openAlerts = db.complianceAlerts.filter((a) => a.status === 'OPEN');
  const pendingKycCount = db.accounts.filter((a) => a.kycStatus === 'PENDING').length;

  const volumeSeries = computeDailyVolumeSeries(db.transactions);

  return (
    <div className="space-y-6">
      {/* Header + Quick-Action Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C7D0CE]">
            <SparkleIcon className="w-3.5 h-3.5 text-[#FF6B00] shrink-0" />
            <span>
              {db.branchName} · Branch Code {db.branchCode} · Business Date{' '}
              <span className="font-mono-num text-white">{db.cashDrawer.businessDate}</span>
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1">
            Branch Operations Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('customers', { openNewAccountModal: true })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs font-bold px-3.5 py-2.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>New Account</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('teller', { tellerMode: 'CASH_DEPOSIT' })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8EAE9] hover:bg-white text-[#062323] text-xs font-bold px-3.5 py-2.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <ArrowDownToLine className="w-3.5 h-3.5 text-[#062323]" />
            <span>Cash Deposit</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('teller', { tellerMode: 'CASH_WITHDRAWAL' })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8EAE9] hover:bg-white text-[#062323] text-xs font-bold px-3.5 py-2.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <ArrowUpFromLine className="w-3.5 h-3.5 text-[#FF6B00]" />
            <span>Cash Withdrawal</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('transfers', { transfersTab: 'APPROVALS' })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7D0CE]/35 bg-[#082726] hover:border-[#FF6B00] text-white text-xs font-semibold px-3.5 py-2.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <ClipboardCheck className="w-3.5 h-3.5 text-[#FF6B00]" />
            <span>Approve Queue ({pendingApprovals.length})</span>
          </button>
        </div>
      </div>

      {/* 6 Institutional KPIs (Deep Forest Highlight Cards with Subtle 3D Hover) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <div className="cbs-card-3d rounded-xl bg-[#082726] border border-[#1E4745] p-4">
          <div className="text-xs text-[#C7D0CE]">Total Branch Deposits</div>
          <div className="mt-1.5 font-mono-num text-xl font-bold text-white">
            {formatCompactInr(totalDeposits)}
          </div>
          <div className="mt-1 text-[11px] font-mono-num font-semibold text-[#FF6B00]">
            {db.accounts.length} Active Accounts
          </div>
        </div>

        <div className="cbs-card-3d rounded-xl bg-[#082726] border border-[#1E4745] p-4">
          <div className="text-xs text-[#C7D0CE]">Active Loan Portfolio</div>
          <div className="mt-1.5 font-mono-num text-xl font-bold text-white">
            {formatCompactInr(activeLoanPortfolio)}
          </div>
          <div className="mt-1 text-[11px] font-mono-num text-[#C7D0CE]">
            {activeLoans.length} Active Facilities
          </div>
        </div>

        <div className="cbs-card-3d relative overflow-hidden rounded-xl bg-[#082726] border border-[#FF6B00]/45 p-4">
          <ConcentricArcs
            corner="top-right"
            strokeColor="#C7D0CE"
            className="w-16 h-16 absolute top-0 right-0 opacity-20"
          />
          <div className="relative z-10 text-xs text-[#C7D0CE]">Cash-in-Vault</div>
          <div className="relative z-10 mt-1.5 font-mono-num text-xl font-bold text-[#FF6B00]">
            {formatCompactInr(totalVaultAndDrawer)}
          </div>
          <div className="relative z-10 mt-1 text-[11px] font-mono-num text-white">
            Drawer {formatCompactInr(drawerClosing)}
          </div>
        </div>

        <div className="cbs-card-3d rounded-xl bg-[#082726] border border-[#1E4745] p-4">
          <div className="text-xs text-[#C7D0CE]">Pending Approvals</div>
          <div
            className={`mt-1.5 font-mono-num text-xl font-bold ${
              pendingApprovals.length > 0 ? 'text-[#FF6B00]' : 'text-emerald-400'
            }`}
          >
            {pendingApprovals.length} Queue
          </div>
          <div className="mt-1 text-[11px] font-mono-num text-[#C7D0CE]">
            Value {formatCompactInr(pendingApprovalValue)}
          </div>
        </div>

        <div className="cbs-card-3d rounded-xl bg-[#082726] border border-[#1E4745] p-4">
          <div className="text-xs text-[#C7D0CE]">Daily Tx Volume</div>
          <div className="mt-1.5 font-mono-num text-xl font-bold text-white">
            {formatCompactInr(dailyVolume)}
          </div>
          <div className="mt-1 text-[11px] font-mono-num text-[#C7D0CE]">
            {todayTxs.length} Entries Today
          </div>
        </div>

        <div className="cbs-card-3d rounded-xl bg-[#082726] border border-[#1E4745] p-4">
          <div className="text-xs text-[#C7D0CE]">NPA Ratio</div>
          <div
            className={`mt-1.5 font-mono-num text-xl font-bold ${
              npaRatio > 15 ? 'text-red-400' : npaRatio > 5 ? 'text-[#FF6B00]' : 'text-emerald-400'
            }`}
          >
            {npaRatio.toFixed(2)}%
          </div>
          <div className="mt-1 text-[11px] font-mono-num text-[#C7D0CE]">
            Overdue {formatCompactInr(overduePortfolio)}
          </div>
        </div>
      </div>

      {/* Live Transaction Volume Chart + Deposit Mix (Crisp White & Warm Grey Cards) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-xl bg-white text-[#062323] border border-[#062323]/12 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-base font-extrabold text-[#062323]">
                6-Day Branch Transaction Volume
              </h2>
              <p className="text-xs text-[#2B3635]">
                Deposits vs. Withdrawals vs. NEFT/RTGS Clearing
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#FF6B00] hover:underline cursor-pointer"
            >
              <span>Full Audit & EOD</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <BranchVolumeChart series={volumeSeries} />
        </div>

        <div className="lg:col-span-4 rounded-xl bg-[#E8EAE9] text-[#062323] border border-[#062323]/12 p-5 flex flex-col justify-between gap-5">
          <div>
            <h2 className="font-display text-base font-extrabold text-[#062323]">
              Deposit Book Composition
            </h2>
            <p className="text-xs text-[#2B3635] mt-0.5">
              Distribution across CASA and term liabilities
            </p>
            <div className="mt-4">
              <DepositCompositionCard accounts={db.accounts} />
            </div>
          </div>

          <div className="pt-3 border-t border-[#062323]/12 flex items-center justify-between text-xs">
            <span className="text-[#2B3635] font-medium">Pending KYC Onboarding</span>
            <button
              type="button"
              onClick={() => onNavigate('customers')}
              className="font-mono-num font-bold text-[#FF6B00] hover:underline cursor-pointer"
            >
              {pendingKycCount} Account{pendingKycCount === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      </div>

      {/* Real-Time Alerts Queue + Recent Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-xl bg-[#E8EAE9] text-[#062323] border border-[#062323]/12 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-extrabold text-[#062323]">
              Operations & AML Alerts Queue
            </h2>
            <span className="font-mono-num text-xs font-bold text-[#FF6B00]">
              {openAlerts.length} Open
            </span>
          </div>

          {openAlerts.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#2B3635] flex flex-col items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#0E6F4E]" />
              <span>All branch compliance and KYC alerts are cleared.</span>
            </div>
          ) : (
            <div className="divide-y divide-[#062323]/12">
              {openAlerts.map((alert) => (
                <div key={alert.id} className="py-3 first:pt-1 last:pb-0 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-[#062323]">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 ${
                          alert.severity === 'HIGH' ? 'text-[#B91C1C]' : 'text-[#FF6B00]'
                        }`}
                      />
                      <span>{alert.customerName}</span>
                    </div>
                    <span className="font-mono-num text-[11px] text-[#2B3635]">
                      {alert.alertCode} · {alert.severity}
                    </span>
                  </div>
                  <p className="text-xs text-[#2B3635] leading-relaxed">{alert.summary}</p>
                  <div className="flex items-center gap-3">
                    {alert.category === 'KYC_PENDING' && (
                      <button
                        type="button"
                        onClick={() => onNavigate('customers')}
                        className="text-xs font-bold text-[#FF6B00] hover:underline cursor-pointer"
                      >
                        Review KYC
                      </button>
                    )}
                    {alert.category === 'AML_HIGH_VALUE' && (
                      <button
                        type="button"
                        onClick={() => onNavigate('transfers', { transfersTab: 'APPROVALS' })}
                        className="text-xs font-bold text-[#FF6B00] hover:underline cursor-pointer"
                      >
                        Open Approval Queue
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDismissAlert(alert.id)}
                      className="text-xs font-semibold text-[#062323] hover:text-[#FF6B00] cursor-pointer"
                    >
                      Mark Reviewed
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-xl bg-white text-[#062323] border border-[#062323]/12 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-extrabold text-[#062323]">
              Recent Branch Transactions
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="text-xs font-bold text-[#FF6B00] hover:underline cursor-pointer"
            >
              View All ({db.transactions.length})
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#062323]/15 text-[11px] font-bold text-[#2B3635]">
                  <th className="py-2 pr-3">Ref ID</th>
                  <th className="py-2 pr-3">Account Holder</th>
                  <th className="py-2 pr-3">Channel</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#062323]/10 text-xs">
                {[...db.transactions]
                  .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                  .slice(0, 6)
                  .map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#E8EAE9]/60 transition-colors">
                      <td className="py-2.5 pr-3 font-mono-num whitespace-nowrap">
                        <div className="font-bold text-[#FF6B00]">{tx.refId}</div>
                        <div className="text-[10px] text-[#2B3635]">
                          {formatDateTime(tx.createdAt)}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-[#062323]">{tx.customerName}</div>
                        <div className="font-mono-num text-[11px] text-[#2B3635]">
                          {tx.accountNumber}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono-num text-[#062323]">{tx.channel}</td>
                      <td
                        className={`py-2.5 pr-3 font-bold ${
                          tx.status === 'SETTLED'
                            ? 'text-[#0E6F4E]'
                            : tx.status === 'PENDING_APPROVAL'
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                        }`}
                      >
                        {tx.status === 'PENDING_APPROVAL' ? 'Pending Checker' : tx.status}
                      </td>
                      <td
                        className={`py-2.5 text-right font-mono-num font-bold whitespace-nowrap ${
                          tx.type === 'CREDIT' ? 'text-[#0E6F4E]' : 'text-[#062323]'
                        }`}
                      >
                        {tx.type === 'CREDIT' ? '+' : '-'}
                        {formatInr(tx.amount)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
