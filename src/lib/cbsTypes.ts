export type StaffRole =
  | 'BRANCH_MANAGER'
  | 'TELLER'
  | 'LOAN_OFFICER'
  | 'COMPLIANCE_OFFICER';

export interface StaffProfile {
  role: StaffRole;
  label: string;
  shortLabel: string;
  staffName: string;
  employeeId: string;
  branchCode: string;
  permissionsSummary: string;
}

export type AccountType = 'SAVINGS' | 'CURRENT' | 'FD' | 'RD';
export type KycStatus = 'VERIFIED' | 'PENDING' | 'REJECTED';

export interface CustomerAccount {
  id: number;
  customerId: string;
  accountNumber: string;
  ifsc: string;
  branchName: string;
  customerName: string;
  panNumber: string;
  phone: string;
  email: string;
  accountType: AccountType;
  balance: number;
  kycStatus: KycStatus;
  frozen: boolean;
  nomineeName: string;
  nomineeRelation: string;
  openedAt: string;
}

export type TxChannel =
  | 'CASH_DEPOSIT'
  | 'CASH_WITHDRAWAL'
  | 'CHEQUE_CLEARING'
  | 'INTERNAL'
  | 'NEFT'
  | 'RTGS'
  | 'IMPS'
  | 'LOAN_DISBURSAL'
  | 'EMI_PAYMENT'
  | 'FD_BOOKING';

export type TxStatus = 'SETTLED' | 'PENDING_APPROVAL' | 'REJECTED';

export interface CbsTransaction {
  id: number;
  refId: string;
  accountId: number;
  accountNumber: string;
  customerName: string;
  channel: TxChannel;
  type: 'CREDIT' | 'DEBIT';
  amount: number;
  balanceAfter: number;
  counterpartyName: string;
  counterpartyAccount: string;
  counterpartyIfsc: string;
  purpose: string;
  status: TxStatus;
  makerName: string;
  makerRole: StaffRole;
  checkerName?: string;
  createdAt: string;
}

export interface MakerCheckerRequest {
  id: number;
  refId: string;
  transactionId: number;
  sourceAccountId: number;
  sourceAccountNumber: string;
  sourceCustomerName: string;
  channel: 'NEFT' | 'RTGS' | 'IMPS' | 'INTERNAL';
  beneficiaryName: string;
  beneficiaryAccount: string;
  beneficiaryIfsc: string;
  amount: number;
  purpose: string;
  makerName: string;
  makerRole: StaffRole;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string;
  checkerName?: string;
  createdAt: string;
  resolvedAt?: string;
}

export type LoanStatus = 'ACTIVE' | 'OVERDUE' | 'CLOSED';

export interface LoanRecord {
  id: number;
  loanNumber: string;
  accountId: number;
  accountNumber: string;
  borrowerName: string;
  productName: string;
  principal: number;
  annualRate: number;
  tenureMonths: number;
  emiAmount: number;
  outstandingBalance: number;
  emisPaid: number;
  nextDueDate: string;
  creditScore: number;
  status: LoanStatus;
  disbursedAt: string;
}

export interface FixedDeposit {
  id: number;
  fdNumber: string;
  accountId: number;
  accountNumber: string;
  holderName: string;
  principal: number;
  annualRate: number;
  tenureMonths: number;
  maturityValue: number;
  maturityDate: string;
  status: 'ACTIVE' | 'MATURED';
  createdAt: string;
}

export interface ComplianceAlert {
  id: number;
  alertCode: string;
  accountId?: number;
  customerName: string;
  category: 'KYC_PENDING' | 'AML_HIGH_VALUE' | 'VELOCITY_SPIKE' | 'DORMANT_REACTIVATION';
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  summary: string;
  status: 'OPEN' | 'CLEARED' | 'ESCALATED';
  createdAt: string;
}

export interface CashDrawerState {
  tellerId: string;
  openingCash: number;
  cashIn: number;
  cashOut: number;
  vaultBalance: number;
  businessDate: string;
  dayClosed: boolean;
  closedBy?: string;
  closedAt?: string;
}

export interface CbsAuditLog {
  id: number;
  refId: string;
  actorName: string;
  actorRole: StaffRole;
  actionType: string;
  entityRef: string;
  amount?: number;
  status: 'SUCCESS' | 'PENDING' | 'REJECTED' | 'WARNING';
  details: string;
  createdAt: string;
}

export interface ReceiptData {
  refId: string;
  title: string;
  channel: TxChannel;
  accountNumber: string;
  customerName: string;
  counterparty?: string;
  counterpartyIfsc?: string;
  amount: number;
  type: 'CREDIT' | 'DEBIT';
  balanceAfter: number;
  tellerId: string;
  makerName: string;
  status: TxStatus;
  purpose: string;
  timestamp: string;
}

export interface CbsDatabaseState {
  branchCode: string;
  branchName: string;
  accounts: CustomerAccount[];
  transactions: CbsTransaction[];
  approvals: MakerCheckerRequest[];
  loans: LoanRecord[];
  fixedDeposits: FixedDeposit[];
  complianceAlerts: ComplianceAlert[];
  cashDrawer: CashDrawerState;
  auditLogs: CbsAuditLog[];
  nextIds: {
    account: number;
    tx: number;
    approval: number;
    loan: number;
    fd: number;
    alert: number;
    audit: number;
  };
}
