/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BadgeIndianRupee,
  ClipboardList,
  Landmark,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import { DemoAuthPage } from './components/DemoAuthPage';
import { LandingPage } from './components/LandingPage';
import { LoginView } from './components/LoginView';
import { ReceiptModal } from './components/ReceiptModal';
import { BrandLogo, ConcentricArcs } from './components/EditorialMotifs';
import { AuditEodModule } from './components/modules/AuditEodModule';
import { BranchOpsModule, CbsModuleId } from './components/modules/BranchOpsModule';
import { CustomersKycModule } from './components/modules/CustomersKycModule';
import { LoansDepositsModule } from './components/modules/LoansDepositsModule';
import { TellerCounterModule, TellerMode } from './components/modules/TellerCounterModule';
import { TransfersApprovalsModule } from './components/modules/TransfersApprovalsModule';
import {
  BRANCH_IFSC,
  BRANCH_NAME,
  calculateEmi,
  calculateFdMaturity,
  formatInr,
  generateAccountNumber,
  generateCustomerId,
  generateRefId,
  loadCbsState,
  MAKER_CHECKER_THRESHOLD,
  resetCbsState,
  saveCbsState,
  STAFF_PROFILES,
} from './lib/cbsEngine';
import {
  AccountType,
  CbsDatabaseState,
  CustomerAccount,
  KycStatus,
  ReceiptData,
  StaffRole,
} from './lib/cbsTypes';

type AppScreen = 'landing' | 'login' | 'demo-auth' | 'workspace';

interface ToastState {
  id: number;
  message: string;
  isError: boolean;
}

export default function App() {
  const [db, setDb] = useState<CbsDatabaseState>(() => loadCbsState());
  const [screen, setScreen] = useState<AppScreen>('landing');
  const [activeRole, setActiveRole] = useState<StaffRole>('BRANCH_MANAGER');
  const [activeModule, setActiveModule] = useState<CbsModuleId>('branch-ops');

  // Navigation Deep-Link Helpers
  const [tellerInitialMode, setTellerInitialMode] = useState<TellerMode>('CASH_DEPOSIT');
  const [tellerAccountId, setTellerAccountId] = useState<number | null>(null);
  const [autoOpenNewAccount, setAutoOpenNewAccount] = useState(false);
  const [transfersInitialTab, setTransfersInitialTab] = useState<'INITIATE' | 'APPROVALS'>('INITIATE');

  const [headerSearch, setHeaderSearch] = useState('');
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((message: string, isError = false) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = Date.now();
    setToast({ id, message, isError });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
      toastTimerRef.current = null;
    }, 3600);
  }, []);

  const commitDb = useCallback((next: CbsDatabaseState) => {
    setDb(next);
    saveCbsState(next);
  }, []);

  const activeStaff = STAFF_PROFILES[activeRole];

  const handleRoleSwitch = (nextRole: StaffRole) => {
    setActiveRole(nextRole);
    const p = STAFF_PROFILES[nextRole];
    showToast(`Active Desk: ${p.label} (${p.staffName} · ${p.employeeId})`);
  };

  const handleNavigate = (
    module: CbsModuleId,
    options?: {
      tellerMode?: 'CASH_DEPOSIT' | 'CASH_WITHDRAWAL';
      openNewAccountModal?: boolean;
      transfersTab?: 'APPROVALS';
    }
  ) => {
    if (options?.tellerMode) setTellerInitialMode(options.tellerMode);
    if (options?.openNewAccountModal) setAutoOpenNewAccount(true);
    if (options?.transfersTab) setTransfersInitialTab(options.transfersTab);
    setActiveModule(module);
  };

  const consumeAutoOpenNewAccount = useCallback(() => {
    setAutoOpenNewAccount(false);
  }, []);

  const consumeTransfersTab = useCallback(() => {
    setTransfersInitialTab('INITIATE');
  }, []);

  // 1. Dismiss / Clear Compliance Alert
  const handleDismissAlert = (alertId: number) => {
    const now = new Date().toISOString();
    const target = db.complianceAlerts.find((a) => a.id === alertId);
    if (!target) return;
    commitDb({
      ...db,
      complianceAlerts: db.complianceAlerts.map((a) =>
        a.id === alertId ? { ...a, status: 'CLEARED' } : a
      ),
      auditLogs: [
        ...db.auditLogs,
        {
          id: db.nextIds.audit,
          refId: target.alertCode,
          actorName: activeStaff.staffName,
          actorRole: activeRole,
          actionType: 'ALERT_CLEARED',
          entityRef: target.customerName,
          status: 'SUCCESS',
          details: `Marked alert ${target.alertCode} (${target.category}) as reviewed.`,
          createdAt: now,
        },
      ],
      nextIds: { ...db.nextIds, audit: db.nextIds.audit + 1 },
    });
    showToast(`Cleared alert ${target.alertCode}`);
  };

  // 2. Teller Counter Transaction Handler
  const handleExecuteCounterTx = (params: {
    accountId: number;
    targetAccountId?: number;
    mode: TellerMode;
    amount: number;
    purpose: string;
    chequeRef?: string;
  }): { ok: boolean; error?: string; receipt?: ReceiptData } => {
    if (db.cashDrawer.dayClosed) {
      return {
        ok: false,
        error: 'Business day is closed for EOD. Roll over to next business day in Audit & EOD to post entries.',
      };
    }

    const source = db.accounts.find((a) => a.id === params.accountId);
    if (!source) return { ok: false, error: 'Customer account not found.' };

    const isDebit = params.mode === 'CASH_WITHDRAWAL' || params.mode === 'INTERNAL';
    if (source.frozen) {
      return { ok: false, error: `Account ${source.accountNumber} is frozen. Unfreeze in Customers & KYC.` };
    }
    if (isDebit && params.amount > source.balance) {
      return {
        ok: false,
        error: `Insufficient account balance. Available: ${formatInr(source.balance)}.`,
      };
    }

    const closingDrawer =
      db.cashDrawer.openingCash + db.cashDrawer.cashIn - db.cashDrawer.cashOut;
    if (params.mode === 'CASH_WITHDRAWAL' && params.amount > closingDrawer) {
      return {
        ok: false,
        error: `Teller cash drawer has ${formatInr(closingDrawer)}. Draw cash from Vault first.`,
      };
    }

    const now = new Date().toISOString();
    const refId = generateRefId('TXN');
    const cleanPurpose =
      params.purpose ||
      (params.mode === 'CASH_DEPOSIT'
        ? 'Counter Cash Deposit'
        : params.mode === 'CASH_WITHDRAWAL'
          ? 'Counter Cash Withdrawal'
          : params.mode === 'CHEQUE_CLEARING'
            ? `CTS Cheque Clearing (${params.chequeRef})`
            : 'Internal Intra-Branch Transfer');

    let nextTxId = db.nextIds.tx;
    const newSourceBalance =
      Math.round((source.balance + (isDebit ? -params.amount : params.amount)) * 100) / 100;

    const target =
      params.mode === 'INTERNAL' && params.targetAccountId
        ? db.accounts.find((a) => a.id === params.targetAccountId)
        : undefined;

    if (params.mode === 'INTERNAL' && !target) {
      return { ok: false, error: 'Destination account not found.' };
    }

    const updatedAccounts = db.accounts.map((acc) => {
      if (acc.id === source.id) return { ...acc, balance: newSourceBalance };
      if (target && acc.id === target.id) {
        return { ...acc, balance: Math.round((acc.balance + params.amount) * 100) / 100 };
      }
      return acc;
    });

    const newTxs = [...db.transactions];
    newTxs.push({
      id: nextTxId++,
      refId,
      accountId: source.id,
      accountNumber: source.accountNumber,
      customerName: source.customerName,
      channel: params.mode,
      type: isDebit ? 'DEBIT' : 'CREDIT',
      amount: params.amount,
      balanceAfter: newSourceBalance,
      counterpartyName: target
        ? target.customerName
        : params.mode === 'CHEQUE_CLEARING'
          ? `CTS Clearing ${params.chequeRef}`
          : 'Branch Cash Counter #1',
      counterpartyAccount: target ? target.accountNumber : 'CASH-DRAWER-01',
      counterpartyIfsc: BRANCH_IFSC,
      purpose: cleanPurpose,
      status: 'SETTLED',
      makerName: activeStaff.staffName,
      makerRole: activeRole,
      createdAt: now,
    });

    if (target) {
      const targetBalAfter = Math.round((target.balance + params.amount) * 100) / 100;
      newTxs.push({
        id: nextTxId++,
        refId,
        accountId: target.id,
        accountNumber: target.accountNumber,
        customerName: target.customerName,
        channel: 'INTERNAL',
        type: 'CREDIT',
        amount: params.amount,
        balanceAfter: targetBalAfter,
        counterpartyName: source.customerName,
        counterpartyAccount: source.accountNumber,
        counterpartyIfsc: BRANCH_IFSC,
        purpose: cleanPurpose,
        status: 'SETTLED',
        makerName: activeStaff.staffName,
        makerRole: activeRole,
        createdAt: now,
      });
    }

    const nextCashDrawer = {
      ...db.cashDrawer,
      cashIn:
        params.mode === 'CASH_DEPOSIT'
          ? db.cashDrawer.cashIn + params.amount
          : db.cashDrawer.cashIn,
      cashOut:
        params.mode === 'CASH_WITHDRAWAL'
          ? db.cashDrawer.cashOut + params.amount
          : db.cashDrawer.cashOut,
    };

    commitDb({
      ...db,
      accounts: updatedAccounts,
      transactions: newTxs,
      cashDrawer: nextCashDrawer,
      auditLogs: [
        ...db.auditLogs,
        {
          id: db.nextIds.audit,
          refId,
          actorName: activeStaff.staffName,
          actorRole: activeRole,
          actionType: params.mode,
          entityRef: source.accountNumber,
          amount: params.amount,
          status: 'SUCCESS',
          details: `${params.mode.replace('_', ' ')} ${formatInr(params.amount)} for ${source.customerName}. ${cleanPurpose}`,
          createdAt: now,
        },
      ],
      nextIds: {
        ...db.nextIds,
        tx: nextTxId,
        audit: db.nextIds.audit + 1,
      },
    });

    const generatedReceipt: ReceiptData = {
      refId,
      title: `${params.mode.replace('_', ' ')} Receipt`,
      channel: params.mode,
      accountNumber: source.accountNumber,
      customerName: source.customerName,
      counterparty: target ? `${target.customerName} (${target.accountNumber})` : undefined,
      counterpartyIfsc: target ? target.ifsc : undefined,
      amount: params.amount,
      type: isDebit ? 'DEBIT' : 'CREDIT',
      balanceAfter: newSourceBalance,
      tellerId: db.cashDrawer.tellerId,
      makerName: activeStaff.staffName,
      status: 'SETTLED',
      purpose: cleanPurpose,
      timestamp: now,
    };

    showToast(`${params.mode.replace('_', ' ')} ${formatInr(params.amount)} posted (${refId})`);
    return { ok: true, receipt: generatedReceipt };
  };

  // 3. Vault Replenishment / Sweep
  const handleVaultReplenish = (
    amount: number,
    direction: 'TO_DRAWER' | 'TO_VAULT'
  ): { ok: boolean; error?: string } => {
    if (db.cashDrawer.dayClosed) {
      return {
        ok: false,
        error: 'Business day is closed for EOD. Roll over to next business day in Audit & EOD first.',
      };
    }
    const closingDrawer =
      db.cashDrawer.openingCash + db.cashDrawer.cashIn - db.cashDrawer.cashOut;

    if (direction === 'TO_DRAWER' && amount > db.cashDrawer.vaultBalance) {
      return { ok: false, error: 'Insufficient cash in main vault.' };
    }
    if (direction === 'TO_VAULT' && amount > closingDrawer) {
      return { ok: false, error: 'Drawer cash is lower than drop amount.' };
    }

    const now = new Date().toISOString();
    const refId = generateRefId('VLT');

    const nextDrawer =
      direction === 'TO_DRAWER'
        ? {
            ...db.cashDrawer,
            openingCash: db.cashDrawer.openingCash + amount,
            vaultBalance: db.cashDrawer.vaultBalance - amount,
          }
        : {
            ...db.cashDrawer,
            openingCash: db.cashDrawer.openingCash - amount,
            vaultBalance: db.cashDrawer.vaultBalance + amount,
          };

    commitDb({
      ...db,
      cashDrawer: nextDrawer,
      auditLogs: [
        ...db.auditLogs,
        {
          id: db.nextIds.audit,
          refId,
          actorName: activeStaff.staffName,
          actorRole: activeRole,
          actionType: direction === 'TO_DRAWER' ? 'VAULT_INDENT' : 'VAULT_DROP',
          entityRef: db.cashDrawer.tellerId,
          amount,
          status: 'SUCCESS',
          details: `${direction === 'TO_DRAWER' ? 'Drew' : 'Deposited'} ${formatInr(amount)} between Main Vault and Teller Drawer.`,
          createdAt: now,
        },
      ],
      nextIds: { ...db.nextIds, audit: db.nextIds.audit + 1 },
    });

    showToast(
      direction === 'TO_DRAWER'
        ? `Drew ${formatInr(amount)} from Vault to Teller Drawer`
        : `Dropped ${formatInr(amount)} from Drawer to Vault`
    );
    return { ok: true };
  };

  // 4. Customer Onboarding & KYC
  const handleCreateAccount = (payload: {
    customerName: string;
    panNumber: string;
    phone: string;
    email: string;
    accountType: AccountType;
    initialDeposit: number;
    kycStatus: KycStatus;
    nomineeName: string;
    nomineeRelation: string;
  }): { ok: boolean; error?: string; createdAccount?: CustomerAccount } => {
    const now = new Date().toISOString();
    const accountId = db.nextIds.account;
    const customerId = generateCustomerId(accountId);
    const accountNumber = generateAccountNumber(payload.accountType);
    const refId = generateRefId('CIF');

    const newAccount: CustomerAccount = {
      id: accountId,
      customerId,
      accountNumber,
      ifsc: BRANCH_IFSC,
      branchName: BRANCH_NAME,
      customerName: payload.customerName,
      panNumber: payload.panNumber,
      phone: payload.phone,
      email: payload.email,
      accountType: payload.accountType,
      balance: payload.initialDeposit,
      kycStatus: payload.kycStatus,
      frozen: false,
      nomineeName: payload.nomineeName,
      nomineeRelation: payload.nomineeRelation,
      openedAt: now,
    };

    let nextTxId = db.nextIds.tx;
    const nextTxs = [...db.transactions];
    if (payload.initialDeposit > 0) {
      nextTxs.push({
        id: nextTxId++,
        refId,
        accountId,
        accountNumber,
        customerName: payload.customerName,
        channel: 'CASH_DEPOSIT',
        type: 'CREDIT',
        amount: payload.initialDeposit,
        balanceAfter: payload.initialDeposit,
        counterpartyName: 'Branch Cash Counter #1',
        counterpartyAccount: 'CASH-DRAWER-01',
        counterpartyIfsc: BRANCH_IFSC,
        purpose: 'Account Opening Initial Deposit',
        status: 'SETTLED',
        makerName: activeStaff.staffName,
        makerRole: activeRole,
        createdAt: now,
      });
    }

    let nextAlertId = db.nextIds.alert;
    const nextAlerts = [...db.complianceAlerts];
    if (payload.kycStatus === 'PENDING') {
      nextAlerts.unshift({
        id: nextAlertId++,
        alertCode: `KYC-${new Date().getFullYear()}-${nextAlertId + 80}`,
        accountId,
        customerName: payload.customerName,
        category: 'KYC_PENDING',
        severity: 'HIGH',
        summary: `New ${payload.accountType} account ${accountNumber} opened awaiting PAN/OVD KYC sign-off.`,
        status: 'OPEN',
        createdAt: now,
      });
    }

    commitDb({
      ...db,
      accounts: [newAccount, ...db.accounts],
      transactions: nextTxs,
      complianceAlerts: nextAlerts,
      cashDrawer:
        payload.initialDeposit > 0
          ? { ...db.cashDrawer, cashIn: db.cashDrawer.cashIn + payload.initialDeposit }
          : db.cashDrawer,
      auditLogs: [
        ...db.auditLogs,
        {
          id: db.nextIds.audit,
          refId,
          actorName: activeStaff.staffName,
          actorRole: activeRole,
          actionType: 'OPEN_ACCOUNT',
          entityRef: accountNumber,
          amount: payload.initialDeposit,
          status: 'SUCCESS',
          details: `Onboarded ${payload.customerName} (${customerId}) · ${payload.accountType} · KYC ${payload.kycStatus}.`,
          createdAt: now,
        },
      ],
      nextIds: {
        ...db.nextIds,
        account: accountId + 1,
        tx: nextTxId,
        alert: nextAlertId,
        audit: db.nextIds.audit + 1,
      },
    });

    showToast(`Opened ${payload.accountType} account ${accountNumber} for ${payload.customerName}`);
    return { ok: true, createdAccount: newAccount };
  };

  const handleUpdateKyc = (accountId: number, status: KycStatus) => {
    const target = db.accounts.find((a) => a.id === accountId);
    if (!target) return;
    const now = new Date().toISOString();
    const refId = generateRefId('KYC');

    commitDb({
      ...db,
      accounts: db.accounts.map((a) => (a.id === accountId ? { ...a, kycStatus: status } : a)),
      complianceAlerts:
        status === 'VERIFIED'
          ? db.complianceAlerts.map((al) =>
              al.accountId === accountId && al.category === 'KYC_PENDING'
                ? { ...al, status: 'CLEARED' }
                : al
            )
          : db.complianceAlerts,
      auditLogs: [
        ...db.auditLogs,
        {
          id: db.nextIds.audit,
          refId,
          actorName: activeStaff.staffName,
          actorRole: activeRole,
          actionType: `KYC_${status}`,
          entityRef: target.accountNumber,
          status: status === 'REJECTED' ? 'WARNING' : 'SUCCESS',
          details: `Updated KYC status to ${status} for ${target.customerName} (${target.customerId}).`,
          createdAt: now,
        },
      ],
      nextIds: { ...db.nextIds, audit: db.nextIds.audit + 1 },
    });
    showToast(`KYC marked ${status} for ${target.customerName}`, status === 'REJECTED');
  };

  const handleToggleFreeze = (accountId: number) => {
    const target = db.accounts.find((a) => a.id === accountId);
    if (!target) return;
    const nextFrozen = !target.frozen;
    const now = new Date().toISOString();
    const refId = generateRefId('FRZ');

    commitDb({
      ...db,
      accounts: db.accounts.map((a) => (a.id === accountId ? { ...a, frozen: nextFrozen } : a)),
      auditLogs: [
        ...db.auditLogs,
        {
          id: db.nextIds.audit,
          refId,
          actorName: activeStaff.staffName,
          actorRole: activeRole,
          actionType: nextFrozen ? 'ACCOUNT_FROZEN' : 'ACCOUNT_UNFROZEN',
          entityRef: target.accountNumber,
          status: nextFrozen ? 'WARNING' : 'SUCCESS',
          details: `${nextFrozen ? 'Froze' : 'Unfroze'} account ${target.accountNumber} (${target.customerName}).`,
          createdAt: now,
        },
      ],
      nextIds: { ...db.nextIds, audit: db.nextIds.audit + 1 },
    });
    showToast(
      `${target.customerName} (${target.accountNumber}) ${nextFrozen ? 'frozen' : 'unfrozen'}.`,
      nextFrozen
    );
  };

  // 5. Interbank Transfers & Maker-Checker Approvals
  const handleSubmitTransfer = (payload: {
    sourceAccountId: number;
    channel: 'NEFT' | 'RTGS' | 'IMPS' | 'INTERNAL';
    beneficiaryName: string;
    beneficiaryAccount: string;
    beneficiaryIfsc: string;
    amount: number;
    purpose: string;
  }): {
    ok: boolean;
    error?: string;
    routedToMakerChecker?: boolean;
    receipt?: ReceiptData;
  } => {
    if (db.cashDrawer.dayClosed) {
      return {
        ok: false,
        error: 'Business day is closed. Roll over to next business day in Audit & EOD to initiate payments.',
      };
    }

    const source = db.accounts.find((a) => a.id === payload.sourceAccountId);
    if (!source) return { ok: false, error: 'Source account not found.' };
    if (source.frozen) {
      return { ok: false, error: `Source account ${source.accountNumber} is frozen.` };
    }

    const pendingHeld = db.approvals
      .filter((ap) => ap.status === 'PENDING' && ap.sourceAccountId === source.id)
      .reduce((s, ap) => s + ap.amount, 0);
    const usableBalance = source.balance - pendingHeld;

    if (payload.amount > usableBalance) {
      return {
        ok: false,
        error: `Insufficient available funds (${formatInr(usableBalance)} usable after ${formatInr(pendingHeld)} pending approvals).`,
      };
    }

    const now = new Date().toISOString();
    const refId = generateRefId('TXN');
    const needsChecker = payload.amount > MAKER_CHECKER_THRESHOLD;

    if (needsChecker) {
      const txId = db.nextIds.tx;
      const approvalId = db.nextIds.approval;
      let nextAlertId = db.nextIds.alert;

      const nextAlerts = [...db.complianceAlerts];
      if (payload.amount >= 200000) {
        nextAlerts.unshift({
          id: nextAlertId++,
          alertCode: `AML-${new Date().getFullYear()}-${nextAlertId + 40}`,
          accountId: source.id,
          customerName: source.customerName,
          category: 'AML_HIGH_VALUE',
          severity: 'MEDIUM',
          summary: `${payload.channel} ${formatInr(payload.amount)} to ${payload.beneficiaryName} queued for Maker-Checker review.`,
          status: 'OPEN',
          createdAt: now,
        });
      }

      commitDb({
        ...db,
        transactions: [
          ...db.transactions,
          {
            id: txId,
            refId,
            accountId: source.id,
            accountNumber: source.accountNumber,
            customerName: source.customerName,
            channel: payload.channel,
            type: 'DEBIT',
            amount: payload.amount,
            balanceAfter: source.balance,
            counterpartyName: payload.beneficiaryName,
            counterpartyAccount: payload.beneficiaryAccount,
            counterpartyIfsc: payload.beneficiaryIfsc,
            purpose: payload.purpose,
            status: 'PENDING_APPROVAL',
            makerName: activeStaff.staffName,
            makerRole: activeRole,
            createdAt: now,
          },
        ],
        approvals: [
          {
            id: approvalId,
            refId,
            transactionId: txId,
            sourceAccountId: source.id,
            sourceAccountNumber: source.accountNumber,
            sourceCustomerName: source.customerName,
            channel: payload.channel,
            beneficiaryName: payload.beneficiaryName,
            beneficiaryAccount: payload.beneficiaryAccount,
            beneficiaryIfsc: payload.beneficiaryIfsc,
            amount: payload.amount,
            purpose: payload.purpose,
            makerName: activeStaff.staffName,
            makerRole: activeRole,
            status: 'PENDING',
            createdAt: now,
          },
          ...db.approvals,
        ],
        complianceAlerts: nextAlerts,
        auditLogs: [
          ...db.auditLogs,
          {
            id: db.nextIds.audit,
            refId,
            actorName: activeStaff.staffName,
            actorRole: activeRole,
            actionType: `MAKER_SUBMIT_${payload.channel}`,
            entityRef: `${source.accountNumber} -> ${payload.beneficiaryAccount}`,
            amount: payload.amount,
            status: 'PENDING',
            details: `Routed ${payload.channel} ${formatInr(payload.amount)} to ${payload.beneficiaryName} into Maker-Checker queue.`,
            createdAt: now,
          },
        ],
        nextIds: {
          ...db.nextIds,
          tx: txId + 1,
          approval: approvalId + 1,
          alert: nextAlertId,
          audit: db.nextIds.audit + 1,
        },
      });

      showToast(
        `${payload.channel} ${formatInr(payload.amount)} routed to Branch Manager Approval Queue (${refId})`
      );
      return { ok: true, routedToMakerChecker: true };
    }

    // Immediate straight-through settlement (<= ₹50,000)
    const nextSourceBal = Math.round((source.balance - payload.amount) * 100) / 100;
    const internalTarget =
      payload.channel === 'INTERNAL'
        ? db.accounts.find((a) => a.accountNumber === payload.beneficiaryAccount)
        : undefined;

    let nextTxId = db.nextIds.tx;
    const newTxs = [...db.transactions];
    newTxs.push({
      id: nextTxId++,
      refId,
      accountId: source.id,
      accountNumber: source.accountNumber,
      customerName: source.customerName,
      channel: payload.channel,
      type: 'DEBIT',
      amount: payload.amount,
      balanceAfter: nextSourceBal,
      counterpartyName: payload.beneficiaryName,
      counterpartyAccount: payload.beneficiaryAccount,
      counterpartyIfsc: payload.beneficiaryIfsc,
      purpose: payload.purpose,
      status: 'SETTLED',
      makerName: activeStaff.staffName,
      makerRole: activeRole,
      createdAt: now,
    });

    if (internalTarget) {
      const targetBalAfter = Math.round((internalTarget.balance + payload.amount) * 100) / 100;
      newTxs.push({
        id: nextTxId++,
        refId,
        accountId: internalTarget.id,
        accountNumber: internalTarget.accountNumber,
        customerName: internalTarget.customerName,
        channel: 'INTERNAL',
        type: 'CREDIT',
        amount: payload.amount,
        balanceAfter: targetBalAfter,
        counterpartyName: source.customerName,
        counterpartyAccount: source.accountNumber,
        counterpartyIfsc: BRANCH_IFSC,
        purpose: payload.purpose,
        status: 'SETTLED',
        makerName: activeStaff.staffName,
        makerRole: activeRole,
        createdAt: now,
      });
    }

    const updatedAccounts = db.accounts.map((acc) => {
      if (acc.id === source.id) return { ...acc, balance: nextSourceBal };
      if (internalTarget && acc.id === internalTarget.id) {
        return { ...acc, balance: Math.round((acc.balance + payload.amount) * 100) / 100 };
      }
      return acc;
    });

    commitDb({
      ...db,
      accounts: updatedAccounts,
      transactions: newTxs,
      auditLogs: [
        ...db.auditLogs,
        {
          id: db.nextIds.audit,
          refId,
          actorName: activeStaff.staffName,
          actorRole: activeRole,
          actionType: `SETTLE_${payload.channel}`,
          entityRef: `${source.accountNumber} -> ${payload.beneficiaryAccount}`,
          amount: payload.amount,
          status: 'SUCCESS',
          details: `Settled ${payload.channel} ${formatInr(payload.amount)} to ${payload.beneficiaryName} (${payload.beneficiaryIfsc}).`,
          createdAt: now,
        },
      ],
      nextIds: {
        ...db.nextIds,
        tx: nextTxId,
        audit: db.nextIds.audit + 1,
      },
    });

    const receiptData: ReceiptData = {
      refId,
      title: `${payload.channel} Settlement Advice`,
      channel: payload.channel,
      accountNumber: source.accountNumber,
      customerName: source.customerName,
      counterparty: `${payload.beneficiaryName} (${payload.beneficiaryAccount})`,
      counterpartyIfsc: payload.beneficiaryIfsc,
      amount: payload.amount,
      type: 'DEBIT',
      balanceAfter: nextSourceBal,
      tellerId: db.cashDrawer.tellerId,
      makerName: activeStaff.staffName,
      status: 'SETTLED',
      purpose: payload.purpose,
      timestamp: now,
    };

    showToast(`Settled ${payload.channel} ${formatInr(payload.amount)} (${refId})`);
    return { ok: true, routedToMakerChecker: false, receipt: receiptData };
  };

  const handleApproveRequest = (approvalId: number): { ok: boolean; error?: string } => {
    if (activeRole !== 'BRANCH_MANAGER') {
      return {
        ok: false,
        error: 'Only Branch Manager can authorize Maker-Checker transfers. Switch role above.',
      };
    }
    const item = db.approvals.find((a) => a.id === approvalId && a.status === 'PENDING');
    if (!item) return { ok: false, error: 'Approval item not found.' };

    const source = db.accounts.find((a) => a.id === item.sourceAccountId);
    if (!source) return { ok: false, error: 'Source account no longer exists.' };
    if (source.balance < item.amount) {
      return {
        ok: false,
        error: `Insufficient balance (${formatInr(source.balance)}) to approve ${formatInr(item.amount)}.`,
      };
    }

    const now = new Date().toISOString();
    const nextSourceBal = Math.round((source.balance - item.amount) * 100) / 100;
    const internalTarget =
      item.channel === 'INTERNAL'
        ? db.accounts.find((a) => a.accountNumber === item.beneficiaryAccount)
        : undefined;

    let nextTxId = db.nextIds.tx;
    let updatedTxs = db.transactions.map((t) =>
      t.id === item.transactionId
        ? {
            ...t,
            status: 'SETTLED' as const,
            balanceAfter: nextSourceBal,
            checkerName: activeStaff.staffName,
          }
        : t
    );

    if (internalTarget) {
      const targetBalAfter = Math.round((internalTarget.balance + item.amount) * 100) / 100;
      updatedTxs = [
        ...updatedTxs,
        {
          id: nextTxId++,
          refId: item.refId,
          accountId: internalTarget.id,
          accountNumber: internalTarget.accountNumber,
          customerName: internalTarget.customerName,
          channel: 'INTERNAL',
          type: 'CREDIT',
          amount: item.amount,
          balanceAfter: targetBalAfter,
          counterpartyName: source.customerName,
          counterpartyAccount: source.accountNumber,
          counterpartyIfsc: BRANCH_IFSC,
          purpose: item.purpose,
          status: 'SETTLED',
          makerName: item.makerName,
          makerRole: item.makerRole,
          checkerName: activeStaff.staffName,
          createdAt: now,
        },
      ];
    }

    const updatedAccounts = db.accounts.map((acc) => {
      if (acc.id === source.id) return { ...acc, balance: nextSourceBal };
      if (internalTarget && acc.id === internalTarget.id) {
        return { ...acc, balance: Math.round((acc.balance + item.amount) * 100) / 100 };
      }
      return acc;
    });

    commitDb({
      ...db,
      accounts: updatedAccounts,
      transactions: updatedTxs,
      approvals: db.approvals.map((ap) =>
        ap.id === approvalId
          ? {
              ...ap,
              status: 'APPROVED',
              checkerName: activeStaff.staffName,
              resolvedAt: now,
            }
          : ap
      ),
      complianceAlerts: db.complianceAlerts.map((al) =>
        al.accountId === source.id && al.category === 'AML_HIGH_VALUE'
          ? { ...al, status: 'CLEARED' }
          : al
      ),
      auditLogs: [
        ...db.auditLogs,
        {
          id: db.nextIds.audit,
          refId: item.refId,
          actorName: activeStaff.staffName,
          actorRole: activeRole,
          actionType: `CHECKER_APPROVE_${item.channel}`,
          entityRef: `${item.sourceAccountNumber} -> ${item.beneficiaryAccount}`,
          amount: item.amount,
          status: 'SUCCESS',
          details: `Approved and settled ${item.channel} ${formatInr(item.amount)} to ${item.beneficiaryName}.`,
          createdAt: now,
        },
      ],
      nextIds: { ...db.nextIds, tx: nextTxId, audit: db.nextIds.audit + 1 },
    });

    showToast(`Approved & settled ${item.channel} ${formatInr(item.amount)} (${item.refId})`);
    return { ok: true };
  };

  const handleRejectRequest = (
    approvalId: number,
    reason: string
  ): { ok: boolean; error?: string } => {
    if (activeRole !== 'BRANCH_MANAGER') {
      return {
        ok: false,
        error: 'Only Branch Manager can reject Maker-Checker items. Switch role above.',
      };
    }
    const item = db.approvals.find((a) => a.id === approvalId && a.status === 'PENDING');
    if (!item) return { ok: false, error: 'Approval item not found.' };

    const now = new Date().toISOString();
    commitDb({
      ...db,
      transactions: db.transactions.map((t) =>
        t.id === item.transactionId
          ? { ...t, status: 'REJECTED', checkerName: activeStaff.staffName }
          : t
      ),
      approvals: db.approvals.map((ap) =>
        ap.id === approvalId
          ? {
              ...ap,
              status: 'REJECTED',
              rejectionReason: reason,
              checkerName: activeStaff.staffName,
              resolvedAt: now,
            }
          : ap
      ),
      auditLogs: [
        ...db.auditLogs,
        {
          id: db.nextIds.audit,
          refId: item.refId,
          actorName: activeStaff.staffName,
          actorRole: activeRole,
          actionType: `CHECKER_REJECT_${item.channel}`,
          entityRef: item.sourceAccountNumber,
          amount: item.amount,
          status: 'REJECTED',
          details: `Rejected ${item.channel} ${formatInr(item.amount)} to ${item.beneficiaryName}. Reason: ${reason}`,
          createdAt: now,
        },
      ],
      nextIds: { ...db.nextIds, audit: db.nextIds.audit + 1 },
    });

    showToast(`Rejected ${item.refId} and released funds.`, true);
    return { ok: true };
  };

  // 6. Loans & Fixed Deposits
  const handleDisburseLoan = (payload: {
    accountId: number;
    productName: string;
    principal: number;
    annualRate: number;
    tenureMonths: number;
    creditScore: number;
  }): { ok: boolean; error?: string } => {
    const acc = db.accounts.find((a) => a.id === payload.accountId);
    if (!acc) return { ok: false, error: 'Borrower account not found.' };
    if (acc.frozen) return { ok: false, error: 'Cannot disburse loan into a frozen account.' };

    const now = new Date().toISOString();
    const loanId = db.nextIds.loan;
    const loanNumber = `LN-${8840 + loanId}`;
    const refId = generateRefId('LN');
    const emiAmount = calculateEmi(payload.principal, payload.annualRate, payload.tenureMonths);
    const nextDue = new Date();
    nextDue.setMonth(nextDue.getMonth() + 1);
    const nextBalance = Math.round((acc.balance + payload.principal) * 100) / 100;

    commitDb({
      ...db,
      accounts: db.accounts.map((a) =>
        a.id === acc.id ? { ...a, balance: nextBalance } : a
      ),
      loans: [
        {
          id: loanId,
          loanNumber,
          accountId: acc.id,
          accountNumber: acc.accountNumber,
          borrowerName: acc.customerName,
          productName: payload.productName,
          principal: payload.principal,
          annualRate: payload.annualRate,
          tenureMonths: payload.tenureMonths,
          emiAmount,
          outstandingBalance: payload.principal,
          emisPaid: 0,
          nextDueDate: nextDue.toISOString().slice(0, 10),
          creditScore: payload.creditScore,
          status: 'ACTIVE',
          disbursedAt: now,
        },
        ...db.loans,
      ],
      transactions: [
        ...db.transactions,
        {
          id: db.nextIds.tx,
          refId,
          accountId: acc.id,
          accountNumber: acc.accountNumber,
          customerName: acc.customerName,
          channel: 'LOAN_DISBURSAL',
          type: 'CREDIT',
          amount: payload.principal,
          balanceAfter: nextBalance,
          counterpartyName: `${loanNumber} Credit Facility`,
          counterpartyAccount: loanNumber,
          counterpartyIfsc: BRANCH_IFSC,
          purpose: `Disbursal of ${payload.productName} (${payload.tenureMonths}m @ ${payload.annualRate}%)`,
          status: 'SETTLED',
          makerName: activeStaff.staffName,
          makerRole: activeRole,
          createdAt: now,
        },
      ],
      auditLogs: [
        ...db.auditLogs,
        {
          id: db.nextIds.audit,
          refId: loanNumber,
          actorName: activeStaff.staffName,
          actorRole: activeRole,
          actionType: 'LOAN_DISBURSAL',
          entityRef: acc.accountNumber,
          amount: payload.principal,
          status: 'SUCCESS',
          details: `Sanctioned & disbursed ${loanNumber} (${formatInr(payload.principal)}, EMI ${formatInr(emiAmount)}) to ${acc.customerName}.`,
          createdAt: now,
        },
      ],
      nextIds: {
        ...db.nextIds,
        loan: loanId + 1,
        tx: db.nextIds.tx + 1,
        audit: db.nextIds.audit + 1,
      },
    });

    showToast(`Disbursed ${loanNumber} (${formatInr(payload.principal)}) to ${acc.customerName}`);
    return { ok: true };
  };

  const handleRecordEmi = (loanId: number): { ok: boolean; error?: string } => {
    const loan = db.loans.find((l) => l.id === loanId);
    if (!loan || loan.status === 'CLOSED') {
      return { ok: false, error: 'Loan facility is already closed.' };
    }
    const acc = db.accounts.find((a) => a.id === loan.accountId);
    if (!acc) return { ok: false, error: 'Linked borrower account not found.' };

    const paymentAmount = Math.min(loan.emiAmount, loan.outstandingBalance);
    if (acc.balance < paymentAmount) {
      return {
        ok: false,
        error: `Borrower account balance (${formatInr(acc.balance)}) is below EMI due (${formatInr(paymentAmount)}).`,
      };
    }

    const now = new Date().toISOString();
    const refId = generateRefId('EMI');
    const nextAccBal = Math.round((acc.balance - paymentAmount) * 100) / 100;
    const nextOutstanding = Math.max(
      0,
      Math.round((loan.outstandingBalance - paymentAmount) * 100) / 100
    );
    const nextStatus = nextOutstanding <= 0 ? 'CLOSED' : 'ACTIVE';
    const nextDue = new Date(loan.nextDueDate);
    nextDue.setMonth(nextDue.getMonth() + 1);

    commitDb({
      ...db,
      accounts: db.accounts.map((a) => (a.id === acc.id ? { ...a, balance: nextAccBal } : a)),
      loans: db.loans.map((l) =>
        l.id === loanId
          ? {
              ...l,
              outstandingBalance: nextOutstanding,
              emisPaid: l.emisPaid + 1,
              nextDueDate: nextDue.toISOString().slice(0, 10),
              status: nextStatus,
            }
          : l
      ),
      transactions: [
        ...db.transactions,
        {
          id: db.nextIds.tx,
          refId,
          accountId: acc.id,
          accountNumber: acc.accountNumber,
          customerName: acc.customerName,
          channel: 'EMI_PAYMENT',
          type: 'DEBIT',
          amount: paymentAmount,
          balanceAfter: nextAccBal,
          counterpartyName: `${loan.loanNumber} Repayment`,
          counterpartyAccount: loan.loanNumber,
          counterpartyIfsc: BRANCH_IFSC,
          purpose: `EMI #${loan.emisPaid + 1} Collection for ${loan.productName}`,
          status: 'SETTLED',
          makerName: activeStaff.staffName,
          makerRole: activeRole,
          createdAt: now,
        },
      ],
      auditLogs: [
        ...db.auditLogs,
        {
          id: db.nextIds.audit,
          refId,
          actorName: activeStaff.staffName,
          actorRole: activeRole,
          actionType: 'EMI_COLLECTED',
          entityRef: loan.loanNumber,
          amount: paymentAmount,
          status: 'SUCCESS',
          details: `Collected EMI ${formatInr(paymentAmount)} for ${loan.loanNumber}; remaining balance ${formatInr(nextOutstanding)}.`,
          createdAt: now,
        },
      ],
      nextIds: {
        ...db.nextIds,
        tx: db.nextIds.tx + 1,
        audit: db.nextIds.audit + 1,
      },
    });

    showToast(
      `Recorded EMI ${formatInr(paymentAmount)} for ${loan.loanNumber}${nextStatus === 'CLOSED' ? ' — Loan Closed' : ''}`
    );
    return { ok: true };
  };

  const handleBookFd = (payload: {
    accountId: number;
    principal: number;
    annualRate: number;
    tenureMonths: number;
    fundFromAccount: boolean;
  }): { ok: boolean; error?: string } => {
    const acc = db.accounts.find((a) => a.id === payload.accountId);
    if (!acc) return { ok: false, error: 'Depositor account not found.' };
    if (payload.fundFromAccount && acc.balance < payload.principal) {
      return {
        ok: false,
        error: `Account balance (${formatInr(acc.balance)}) is lower than FD principal.`,
      };
    }

    const now = new Date().toISOString();
    const fdId = db.nextIds.fd;
    const fdNumber = `FD-${5025 + fdId}`;
    const refId = generateRefId('FD');
    const maturityValue = calculateFdMaturity(
      payload.principal,
      payload.annualRate,
      payload.tenureMonths
    );
    const matDate = new Date();
    matDate.setMonth(matDate.getMonth() + payload.tenureMonths);

    const nextAccBalance = payload.fundFromAccount
      ? Math.round((acc.balance - payload.principal) * 100) / 100
      : acc.balance;

    commitDb({
      ...db,
      accounts: payload.fundFromAccount
        ? db.accounts.map((a) => (a.id === acc.id ? { ...a, balance: nextAccBalance } : a))
        : db.accounts,
      fixedDeposits: [
        {
          id: fdId,
          fdNumber,
          accountId: acc.id,
          accountNumber: acc.accountNumber,
          holderName: acc.customerName,
          principal: payload.principal,
          annualRate: payload.annualRate,
          tenureMonths: payload.tenureMonths,
          maturityValue,
          maturityDate: matDate.toISOString().slice(0, 10),
          status: 'ACTIVE',
          createdAt: now,
        },
        ...db.fixedDeposits,
      ],
      transactions: [
        ...db.transactions,
        {
          id: db.nextIds.tx,
          refId,
          accountId: acc.id,
          accountNumber: acc.accountNumber,
          customerName: acc.customerName,
          channel: 'FD_BOOKING',
          type: payload.fundFromAccount ? 'DEBIT' : 'CREDIT',
          amount: payload.principal,
          balanceAfter: nextAccBalance,
          counterpartyName: `${fdNumber} Term Deposit`,
          counterpartyAccount: fdNumber,
          counterpartyIfsc: BRANCH_IFSC,
          purpose: `Booked ${payload.tenureMonths}m Fixed Deposit @ ${payload.annualRate}% p.a.`,
          status: 'SETTLED',
          makerName: activeStaff.staffName,
          makerRole: activeRole,
          createdAt: now,
        },
      ],
      auditLogs: [
        ...db.auditLogs,
        {
          id: db.nextIds.audit,
          refId: fdNumber,
          actorName: activeStaff.staffName,
          actorRole: activeRole,
          actionType: 'FD_ISSUED',
          entityRef: acc.accountNumber,
          amount: payload.principal,
          status: 'SUCCESS',
          details: `Booked ${fdNumber} (${formatInr(payload.principal)} @ ${payload.annualRate}% -> Maturity ${formatInr(maturityValue)}) for ${acc.customerName}.`,
          createdAt: now,
        },
      ],
      nextIds: {
        ...db.nextIds,
        fd: fdId + 1,
        tx: db.nextIds.tx + 1,
        audit: db.nextIds.audit + 1,
      },
    });

    showToast(`Issued ${fdNumber} · Maturity ${formatInr(maturityValue)}`);
    return { ok: true };
  };

  // 7. End-of-Day Reconciliation
  const handleCloseBusinessDay = (): { ok: boolean; error?: string } => {
    const now = new Date().toISOString();
    const refId = generateRefId('EOD');
    const closingCash =
      db.cashDrawer.openingCash + db.cashDrawer.cashIn - db.cashDrawer.cashOut;

    commitDb({
      ...db,
      cashDrawer: {
        ...db.cashDrawer,
        dayClosed: true,
        closedBy: `${activeStaff.staffName} (${activeStaff.employeeId})`,
        closedAt: now,
      },
      auditLogs: [
        ...db.auditLogs,
        {
          id: db.nextIds.audit,
          refId,
          actorName: activeStaff.staffName,
          actorRole: activeRole,
          actionType: 'EOD_DAY_CLOSED',
          entityRef: `BRANCH-${db.branchCode}`,
          amount: closingCash,
          status: 'SUCCESS',
          details: `Closed Business Date ${db.cashDrawer.businessDate}. Drawer Closing: ${formatInr(closingCash)}, Vault: ${formatInr(db.cashDrawer.vaultBalance)}.`,
          createdAt: now,
        },
      ],
      nextIds: { ...db.nextIds, audit: db.nextIds.audit + 1 },
    });

    showToast(`EOD closed for ${db.cashDrawer.businessDate}`);
    return { ok: true };
  };

  const handleReopenNextDay = () => {
    const now = new Date().toISOString();
    const refId = generateRefId('BOD');
    const closingCash =
      db.cashDrawer.openingCash + db.cashDrawer.cashIn - db.cashDrawer.cashOut;
    const nextDate = new Date(db.cashDrawer.businessDate);
    nextDate.setDate(nextDate.getDate() + 1);
    const nextDateIso = nextDate.toISOString().slice(0, 10);

    commitDb({
      ...db,
      cashDrawer: {
        ...db.cashDrawer,
        openingCash: closingCash,
        cashIn: 0,
        cashOut: 0,
        businessDate: nextDateIso,
        dayClosed: false,
        closedBy: undefined,
        closedAt: undefined,
      },
      auditLogs: [
        ...db.auditLogs,
        {
          id: db.nextIds.audit,
          refId,
          actorName: activeStaff.staffName,
          actorRole: activeRole,
          actionType: 'BOD_NEXT_DAY_OPENED',
          entityRef: `BRANCH-${db.branchCode}`,
          amount: closingCash,
          status: 'SUCCESS',
          details: `Opened new Business Date ${nextDateIso} with carried-forward drawer balance ${formatInr(closingCash)}.`,
          createdAt: now,
        },
      ],
      nextIds: { ...db.nextIds, audit: db.nextIds.audit + 1 },
    });

    showToast(`Rolled over to Business Date ${nextDateIso}`);
  };

  const handleResetDemo = () => {
    const fresh = resetCbsState();
    setDb(fresh);
    setReceipt(null);
    showToast('Branch CBS ledger reset to baseline seed data.');
  };

  if (screen === 'landing') {
    return (
      <LandingPage
        onLaunchCbs={(role) => {
          if (role) setActiveRole(role);
          setActiveModule('branch-ops');
          setScreen('workspace');
          showToast(
            `Entered PES BANK CBS as ${STAFF_PROFILES[role || activeRole].label}`
          );
        }}
        onOpenStaffPortal={() => setScreen('login')}
        onOpenDemoAuth={() => setScreen('demo-auth')}
      />
    );
  }

  if (screen === 'demo-auth') {
    return (
      <DemoAuthPage
        onAuthorizeDemo={(role) => {
          setActiveRole(role);
          setActiveModule('branch-ops');
          setScreen('workspace');
          showToast(`Demo session authorized: ${STAFF_PROFILES[role].label} (${STAFF_PROFILES[role].employeeId})`);
        }}
        onOpenStaffPortal={() => setScreen('login')}
        onBackToLanding={() => setScreen('landing')}
      />
    );
  }

  if (screen === 'login') {
    return (
      <LoginView
        onLoginSuccess={(role) => {
          setActiveRole(role);
          setActiveModule('branch-ops');
          setScreen('workspace');
          showToast(`Authorized ${STAFF_PROFILES[role].label} (${STAFF_PROFILES[role].staffName})`);
        }}
        onBackToLanding={() => setScreen('landing')}
        onOpenDemoAuth={() => setScreen('demo-auth')}
      />
    );
  }

  const pendingApprovalsCount = db.approvals.filter((a) => a.status === 'PENDING').length;

  const dockModules: Array<{
    id: CbsModuleId;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'branch-ops', label: 'Branch Ops', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'teller', label: 'Teller Counter', icon: <BadgeIndianRupee className="w-4 h-4" /> },
    { id: 'customers', label: 'Customers & KYC', icon: <Users className="w-4 h-4" /> },
    {
      id: 'transfers',
      label: 'Transfers & Approvals',
      icon: <ArrowLeftRight className="w-4 h-4" />,
      badge: pendingApprovalsCount,
    },
    { id: 'loans', label: 'Loans & Deposits', icon: <Landmark className="w-4 h-4" /> },
    { id: 'audit', label: 'Audit & EOD', icon: <ClipboardList className="w-4 h-4" /> },
  ];

  return (
    <div className="relative min-h-screen flex flex-col bg-[#062323] text-white">
      <ConcentricArcs
        corner="top-right"
        strokeColor="#C7D0CE"
        className="hidden lg:block fixed top-14 right-0 w-44 h-44 opacity-10 pointer-events-none z-0"
      />

      {/* Top Institutional Header with Seamless Role Switcher */}
      <header className="sticky top-0 z-40 bg-[#062323]/95 backdrop-blur-md border-b border-[#19403E] px-4 sm:px-6 py-3">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <BrandLogo sizeClass="w-8 h-8" />
            <span className="font-display text-sm sm:text-base font-extrabold tracking-tight text-white whitespace-nowrap">
              PES BANK
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end">
            {/* Quick CIF / Account Lookup */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const q = headerSearch.trim().toLowerCase();
                if (!q) return;
                const matched = db.accounts.find(
                  (a) =>
                    a.accountNumber.toLowerCase().includes(q) ||
                    a.customerId.toLowerCase().includes(q) ||
                    a.customerName.toLowerCase().includes(q)
                );
                if (matched) {
                  setTellerAccountId(matched.id);
                  setActiveModule('teller');
                  showToast(`Loaded ${matched.customerName} (${matched.accountNumber}) in Teller`);
                } else {
                  setActiveModule('customers');
                  showToast('Account not found — opened Customer Directory.', true);
                }
                setHeaderSearch('');
              }}
              className="relative hidden xl:block w-56"
            >
              <Search className="w-3.5 h-3.5 text-[#C7D0CE] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={headerSearch}
                onChange={(e) => setHeaderSearch(e.target.value)}
                placeholder="Jump to Acc # or CIF..."
                className="w-full rounded-lg bg-[#082726] border border-[#245350] pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-[#8FA09D] focus:outline-none focus:border-[#FF6B00]"
              />
            </form>

            {/* Seamless Role Switcher */}
            <div className="flex items-center gap-2">
              <label htmlFor="cbs-role-select" className="hidden md:inline text-xs text-[#C7D0CE]">
                Desk Role:
              </label>
              <select
                id="cbs-role-select"
                value={activeRole}
                onChange={(e) => handleRoleSwitch(e.target.value as StaffRole)}
                aria-label="Switch active banking staff role"
                className="rounded-lg bg-[#082726] border border-[#FF6B00]/60 px-3 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-[#FF6B00] cursor-pointer"
              >
                <option value="BRANCH_MANAGER">Branch Manager · Vikram Rao</option>
                <option value="TELLER">Teller / Cashier · Ananya Iyer</option>
                <option value="LOAN_OFFICER">Loan Officer · Karthik S.</option>
                <option value="COMPLIANCE_OFFICER">Compliance &amp; KYC · Meera D.</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset Branch Demo Data"
              className="p-2 rounded-lg border border-[#245350] bg-[#082726] hover:border-[#FF6B00] text-[#C7D0CE] hover:text-white cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setScreen('landing')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs font-bold px-3.5 py-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exit CBS</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Module Stage */}
      <main className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-28">
        {activeModule === 'branch-ops' && (
          <BranchOpsModule
            db={db}
            activeRole={activeRole}
            onNavigate={handleNavigate}
            onDismissAlert={handleDismissAlert}
          />
        )}

        {activeModule === 'teller' && (
          <TellerCounterModule
            db={db}
            initialMode={tellerInitialMode}
            preselectedAccountId={tellerAccountId}
            onExecuteCounterTx={handleExecuteCounterTx}
            onVaultReplenish={handleVaultReplenish}
            onShowReceipt={(r) => setReceipt(r)}
          />
        )}

        {activeModule === 'customers' && (
          <CustomersKycModule
            db={db}
            autoOpenNewAccount={autoOpenNewAccount}
            onConsumeAutoOpen={consumeAutoOpenNewAccount}
            onCreateAccount={handleCreateAccount}
            onUpdateKyc={handleUpdateKyc}
            onToggleFreeze={handleToggleFreeze}
            onJumpToTeller={(accId, mode) => {
              setTellerAccountId(accId);
              setTellerInitialMode(mode);
              setActiveModule('teller');
            }}
          />
        )}

        {activeModule === 'transfers' && (
          <TransfersApprovalsModule
            db={db}
            activeRole={activeRole}
            initialTab={transfersInitialTab}
            onConsumeInitialTab={consumeTransfersTab}
            onSwitchRole={handleRoleSwitch}
            onSubmitTransfer={handleSubmitTransfer}
            onApproveRequest={handleApproveRequest}
            onRejectRequest={handleRejectRequest}
            onShowReceipt={(r) => setReceipt(r)}
          />
        )}

        {activeModule === 'loans' && (
          <LoansDepositsModule
            db={db}
            onDisburseLoan={handleDisburseLoan}
            onRecordEmi={handleRecordEmi}
            onBookFd={handleBookFd}
          />
        )}

        {activeModule === 'audit' && (
          <AuditEodModule
            db={db}
            activeRole={activeRole}
            onCloseBusinessDay={handleCloseBusinessDay}
            onReopenNextDay={handleReopenNextDay}
            onShowReceipt={(r) => setReceipt(r)}
          />
        )}
      </main>

      {/* Bottom Single-Row 6-Module CBS Navigation Dock */}
      <footer className="fixed bottom-0 inset-x-0 z-40 px-3 pb-3 pt-1 flex justify-center pointer-events-none">
        <nav
          aria-label="Core Banking Modules"
          className="pointer-events-auto flex items-center gap-1.5 max-w-full overflow-x-auto rounded-2xl bg-[#082726] border border-[#1E4745] px-2.5 py-2 shadow-[0_20px_44px_rgba(0,0,0,0.48)]"
        >
          {dockModules.map((mod) => {
            const active = activeModule === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setActiveModule(mod.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  active
                    ? 'bg-[#FF6B00] text-white'
                    : 'text-[#C7D0CE] hover:bg-[#062323] hover:text-white'
                }`}
              >
                {mod.icon}
                <span className="hidden md:inline">{mod.label}</span>
                {mod.badge !== undefined && mod.badge > 0 && (
                  <span
                    className={`font-mono-num text-[11px] font-bold ${
                      active ? 'text-white' : 'text-[#FF6B00]'
                    }`}
                  >
                    ({mod.badge})
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </footer>

      {/* Official Transaction Receipt Modal */}
      <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />

      {/* Non-Blocking Feedback Toast */}
      {toast && (
        <div
          className={`fixed top-16 right-6 z-[110] rounded-xl px-4 py-2.5 text-xs font-bold shadow-2xl border ${
            toast.isError
              ? 'bg-[#B91C1C] border-red-300 text-white'
              : 'bg-[#E8EAE9] border-[#FF6B00] text-[#062323]'
          }`}
          role="status"
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
