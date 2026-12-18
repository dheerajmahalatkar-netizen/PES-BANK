import {
  AccountType,
  CbsAuditLog,
  CbsDatabaseState,
  CbsTransaction,
  ComplianceAlert,
  CustomerAccount,
  FixedDeposit,
  LoanRecord,
  MakerCheckerRequest,
  StaffProfile,
  StaffRole,
} from './cbsTypes';

const CBS_STORAGE_KEY = 'pesbank_cbs_v3';
export const MAKER_CHECKER_THRESHOLD = 50000;
export const BRANCH_CODE = '1042';
export const BRANCH_IFSC = 'PESB0001042';
export const BRANCH_NAME = 'Bengaluru Commercial Main Branch';

export const STAFF_PROFILES: Record<StaffRole, StaffProfile> = {
  BRANCH_MANAGER: {
    role: 'BRANCH_MANAGER',
    label: 'Branch Manager',
    shortLabel: 'Manager',
    staffName: 'Vikram Rao',
    employeeId: 'EMP-1001',
    branchCode: BRANCH_CODE,
    permissionsSummary: 'Maker-Checker approvals, EOD close & overrides, full ledger visibility',
  },
  TELLER: {
    role: 'TELLER',
    label: 'Teller / Cashier',
    shortLabel: 'Teller',
    staffName: 'Ananya Iyer',
    employeeId: 'EMP-2042',
    branchCode: BRANCH_CODE,
    permissionsSummary: 'Cash deposits, withdrawals, cheque clearing, drawer balancing & receipts',
  },
  LOAN_OFFICER: {
    role: 'LOAN_OFFICER',
    label: 'Loan Officer',
    shortLabel: 'Loans',
    staffName: 'Karthik Subramanian',
    employeeId: 'EMP-3018',
    branchCode: BRANCH_CODE,
    permissionsSummary: 'Loan origination, EMI schedules, disbursements & term deposit booking',
  },
  COMPLIANCE_OFFICER: {
    role: 'COMPLIANCE_OFFICER',
    label: 'Compliance & KYC Officer',
    shortLabel: 'KYC / AML',
    staffName: 'Meera Deshmukh',
    employeeId: 'EMP-4009',
    branchCode: BRANCH_CODE,
    permissionsSummary: 'Customer onboarding, PAN/KYC verification & AML alert disposition',
  },
};

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatCompactInr(amount: number): string {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`;
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)} L`;
  }
  return formatInr(amount);
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function generateRefId(prefix = 'TXN'): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
    d.getDate()
  ).padStart(2, '0')}`;
  const seq = String(Math.floor(1000 + Math.random() * 9000));
  return `${prefix}-${ymd}-${seq}`;
}

export function generateAccountNumber(type: AccountType): string {
  const prefix =
    type === 'CURRENT' ? '4092' : type === 'FD' ? '4095' : type === 'RD' ? '4096' : '4091';
  const suffix = String(Math.floor(10000000 + Math.random() * 89999999));
  return `${prefix}${suffix}`;
}

export function generateCustomerId(seq: number): string {
  return `CIF-${10420 + seq}`;
}

export function calculateEmi(principal: number, annualRate: number, tenureMonths: number): number {
  if (principal <= 0 || tenureMonths <= 0) return 0;
  if (annualRate <= 0) return Math.round((principal / tenureMonths) * 100) / 100;
  const r = annualRate / 12 / 100;
  const factor = Math.pow(1 + r, tenureMonths);
  const emi = (principal * r * factor) / (factor - 1);
  return Math.round(emi * 100) / 100;
}

export interface AmortizationRow {
  month: number;
  emi: number;
  principalPart: number;
  interestPart: number;
  closingBalance: number;
}

export function buildAmortizationSchedule(
  principal: number,
  annualRate: number,
  tenureMonths: number,
  maxRows = 12
): AmortizationRow[] {
  const emi = calculateEmi(principal, annualRate, tenureMonths);
  if (emi <= 0) return [];
  const r = annualRate / 12 / 100;
  let balance = principal;
  const rows: AmortizationRow[] = [];

  const count = Math.min(tenureMonths, maxRows);
  for (let m = 1; m <= count; m++) {
    const interestPart = Math.round(balance * r * 100) / 100;
    const principalPart =
      m === tenureMonths
        ? Math.round(balance * 100) / 100
        : Math.round(Math.min(balance, emi - interestPart) * 100) / 100;
    balance = Math.max(0, Math.round((balance - principalPart) * 100) / 100);
    rows.push({
      month: m,
      emi: Math.round((principalPart + interestPart) * 100) / 100,
      principalPart,
      interestPart,
      closingBalance: balance,
    });
  }
  return rows;
}

export function calculateFdMaturity(
  principal: number,
  annualRate: number,
  tenureMonths: number
): number {
  if (principal <= 0 || tenureMonths <= 0) return 0;
  const years = tenureMonths / 12;
  const n = 4; // Quarterly compounding per standard Indian bank FD convention
  const maturity = principal * Math.pow(1 + annualRate / 100 / n, n * years);
  return Math.round(maturity * 100) / 100;
}

function isoOffset(daysAgo: number, hour = 10, minute = 30): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function futureIsoMonths(monthsAhead: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + monthsAhead);
  return d.toISOString().slice(0, 10);
}

export function createCbsSeedState(): CbsDatabaseState {
  const todayIsoDate = new Date().toISOString().slice(0, 10);

  const accounts: CustomerAccount[] = [
    {
      id: 1,
      customerId: 'CIF-10421',
      accountNumber: '409200184712',
      ifsc: BRANCH_IFSC,
      branchName: BRANCH_NAME,
      customerName: 'Kaveri Precision Castings Pvt. Ltd.',
      panNumber: 'AABCK4821M',
      phone: '+91 98450 22104',
      email: 'treasury@kaveriprecision.in',
      accountType: 'CURRENT',
      balance: 4875000.0,
      kycStatus: 'VERIFIED',
      frozen: false,
      nomineeName: 'Raghavendra Rao (Director)',
      nomineeRelation: 'Authorized Signatory',
      openedAt: isoOffset(320),
    },
    {
      id: 2,
      customerId: 'CIF-10422',
      accountNumber: '409200391045',
      ifsc: BRANCH_IFSC,
      branchName: BRANCH_NAME,
      customerName: 'Nandi Agro Logistics LLP',
      panNumber: 'AAEFN7392Q',
      phone: '+91 98801 44519',
      email: 'accounts@nandiagro.co.in',
      accountType: 'CURRENT',
      balance: 2240000.0,
      kycStatus: 'VERIFIED',
      frozen: false,
      nomineeName: 'Mahesh Gowda',
      nomineeRelation: 'Managing Partner',
      openedAt: isoOffset(215),
    },
    {
      id: 3,
      customerId: 'CIF-10423',
      accountNumber: '409200612980',
      ifsc: BRANCH_IFSC,
      branchName: BRANCH_NAME,
      customerName: 'Bengaluru MedTech Diagnostics',
      panNumber: 'AADCB9104H',
      phone: '+91 99002 78120',
      email: 'finance@blrmedtech.in',
      accountType: 'CURRENT',
      balance: 1980500.0,
      kycStatus: 'VERIFIED',
      frozen: false,
      nomineeName: 'Dr. Kavitha Hegde',
      nomineeRelation: 'Director',
      openedAt: isoOffset(180),
    },
    {
      id: 4,
      customerId: 'CIF-10424',
      accountNumber: '409100849205',
      ifsc: BRANCH_IFSC,
      branchName: BRANCH_NAME,
      customerName: 'Arjun Mehta',
      panNumber: 'BGHPM4412K',
      phone: '+91 98452 11904',
      email: 'arjun.mehta@koramangala.in',
      accountType: 'SAVINGS',
      balance: 485200.0,
      kycStatus: 'VERIFIED',
      frozen: false,
      nomineeName: 'Neha Mehta',
      nomineeRelation: 'Spouse',
      openedAt: isoOffset(410),
    },
    {
      id: 5,
      customerId: 'CIF-10425',
      accountNumber: '409100931482',
      ifsc: BRANCH_IFSC,
      branchName: BRANCH_NAME,
      customerName: 'Priya Nair',
      panNumber: 'CDLPN8820R',
      phone: '+91 97400 55832',
      email: 'priya.nair@indiranagar.in',
      accountType: 'SAVINGS',
      balance: 642000.0,
      kycStatus: 'VERIFIED',
      frozen: false,
      nomineeName: 'Suresh Nair',
      nomineeRelation: 'Father',
      openedAt: isoOffset(265),
    },
    {
      id: 6,
      customerId: 'CIF-10426',
      accountNumber: '409200774109',
      ifsc: BRANCH_IFSC,
      branchName: BRANCH_NAME,
      customerName: 'Shree Ganesh Textiles',
      panNumber: 'AAHFS6219P',
      phone: '+91 98441 67230',
      email: 'billing@shreeganeshtextiles.in',
      accountType: 'CURRENT',
      balance: 350000.0,
      kycStatus: 'PENDING',
      frozen: false,
      nomineeName: 'Sandeep Agarwal',
      nomineeRelation: 'Proprietor',
      openedAt: isoOffset(4),
    },
    {
      id: 7,
      customerId: 'CIF-10427',
      accountNumber: '409600518230',
      ifsc: BRANCH_IFSC,
      branchName: BRANCH_NAME,
      customerName: 'Suresh Kulkarni',
      panNumber: 'AFKPK2918D',
      phone: '+91 94480 39102',
      email: 'suresh.kulkarni@jayanagar.in',
      accountType: 'RD',
      balance: 180000.0,
      kycStatus: 'VERIFIED',
      frozen: false,
      nomineeName: 'Vandana Kulkarni',
      nomineeRelation: 'Spouse',
      openedAt: isoOffset(150),
    },
    {
      id: 8,
      customerId: 'CIF-10428',
      accountNumber: '409500284910',
      ifsc: BRANCH_IFSC,
      branchName: BRANCH_NAME,
      customerName: 'Deccan Solar Components',
      panNumber: 'AABCD5510L',
      phone: '+91 99804 12890',
      email: 'treasury@deccansolar.in',
      accountType: 'FD',
      balance: 1500000.0,
      kycStatus: 'VERIFIED',
      frozen: false,
      nomineeName: 'Prakash Shetty',
      nomineeRelation: 'Managing Director',
      openedAt: isoOffset(90),
    },
  ];

  const transactions: CbsTransaction[] = [
    {
      id: 1,
      refId: 'TXN-20261212-1041',
      accountId: 1,
      accountNumber: '409200184712',
      customerName: 'Kaveri Precision Castings Pvt. Ltd.',
      channel: 'RTGS',
      type: 'CREDIT',
      amount: 1450000,
      balanceAfter: 5225000,
      counterpartyName: 'Bharat Heavy Forgings Ltd.',
      counterpartyAccount: '309188240011',
      counterpartyIfsc: 'SBIN0004412',
      purpose: 'Invoice #BHF-8824 Supply Settlement',
      status: 'SETTLED',
      makerName: 'Ananya Iyer',
      makerRole: 'TELLER',
      checkerName: 'Vikram Rao',
      createdAt: isoOffset(5, 11, 15),
    },
    {
      id: 2,
      refId: 'TXN-20261213-1102',
      accountId: 1,
      accountNumber: '409200184712',
      customerName: 'Kaveri Precision Castings Pvt. Ltd.',
      channel: 'NEFT',
      type: 'DEBIT',
      amount: 350000,
      balanceAfter: 4875000,
      counterpartyName: 'Jindal Alloy Traders',
      counterpartyAccount: '502000419284',
      counterpartyIfsc: 'HDFC0000240',
      purpose: 'Raw Steel Billet Procurement',
      status: 'SETTLED',
      makerName: 'Ananya Iyer',
      makerRole: 'TELLER',
      checkerName: 'Vikram Rao',
      createdAt: isoOffset(4, 14, 22),
    },
    {
      id: 3,
      refId: 'TXN-20261214-2084',
      accountId: 2,
      accountNumber: '409200391045',
      customerName: 'Nandi Agro Logistics LLP',
      channel: 'CASH_DEPOSIT',
      type: 'CREDIT',
      amount: 280000,
      balanceAfter: 2240000,
      counterpartyName: 'Branch Cash Counter #1',
      counterpartyAccount: 'CASH-DRAWER-01',
      counterpartyIfsc: BRANCH_IFSC,
      purpose: 'Mandi Fleet Freight Collections',
      status: 'SETTLED',
      makerName: 'Ananya Iyer',
      makerRole: 'TELLER',
      createdAt: isoOffset(3, 12, 40),
    },
    {
      id: 4,
      refId: 'TXN-20261215-3190',
      accountId: 3,
      accountNumber: '409200612980',
      customerName: 'Bengaluru MedTech Diagnostics',
      channel: 'CHEQUE_CLEARING',
      type: 'CREDIT',
      amount: 420000,
      balanceAfter: 1980500,
      counterpartyName: 'Manipal Hospital Clearing',
      counterpartyAccount: '912020038122',
      counterpartyIfsc: 'UTIB0000009',
      purpose: 'CTS Cheque #448912 Pathology Contract',
      status: 'SETTLED',
      makerName: 'Ananya Iyer',
      makerRole: 'TELLER',
      createdAt: isoOffset(2, 15, 10),
    },
    {
      id: 5,
      refId: 'TXN-20261216-4418',
      accountId: 4,
      accountNumber: '409100849205',
      customerName: 'Arjun Mehta',
      channel: 'CASH_WITHDRAWAL',
      type: 'DEBIT',
      amount: 45000,
      balanceAfter: 485200,
      counterpartyName: 'Branch Cash Counter #1',
      counterpartyAccount: 'CASH-DRAWER-01',
      counterpartyIfsc: BRANCH_IFSC,
      purpose: 'Self Cash Withdrawal',
      status: 'SETTLED',
      makerName: 'Ananya Iyer',
      makerRole: 'TELLER',
      createdAt: isoOffset(1, 16, 5),
    },
    {
      id: 6,
      refId: 'TXN-20261216-4490',
      accountId: 5,
      accountNumber: '409100931482',
      customerName: 'Priya Nair',
      channel: 'IMPS',
      type: 'CREDIT',
      amount: 95000,
      balanceAfter: 642000,
      counterpartyName: 'Infosys Consulting Payout',
      counterpartyAccount: '000405119201',
      counterpartyIfsc: 'ICIC0000004',
      purpose: 'Retainer Advisory Credit',
      status: 'SETTLED',
      makerName: 'Ananya Iyer',
      makerRole: 'TELLER',
      createdAt: isoOffset(1, 17, 18),
    },
    {
      id: 7,
      refId: 'TXN-20261217-5012',
      accountId: 1,
      accountNumber: '409200184712',
      customerName: 'Kaveri Precision Castings Pvt. Ltd.',
      channel: 'RTGS',
      type: 'DEBIT',
      amount: 425000,
      balanceAfter: 4875000,
      counterpartyName: 'Kirloskar CNC Systems',
      counterpartyAccount: '601900284110',
      counterpartyIfsc: 'BARB0PUNE01',
      purpose: 'CNC Spindle Turbine Invoice #KC-904',
      status: 'PENDING_APPROVAL',
      makerName: 'Ananya Iyer',
      makerRole: 'TELLER',
      createdAt: isoOffset(0, 9, 45),
    },
    {
      id: 8,
      refId: 'TXN-20261217-5029',
      accountId: 2,
      accountNumber: '409200391045',
      customerName: 'Nandi Agro Logistics LLP',
      channel: 'NEFT',
      type: 'DEBIT',
      amount: 165000,
      balanceAfter: 2240000,
      counterpartyName: 'Ashok Leyland Fleet Spares',
      counterpartyAccount: '204100991234',
      counterpartyIfsc: 'CNRB0000401',
      purpose: 'Commercial Axle & Tyre Settlement',
      status: 'PENDING_APPROVAL',
      makerName: 'Ananya Iyer',
      makerRole: 'TELLER',
      createdAt: isoOffset(0, 10, 12),
    },
    {
      id: 9,
      refId: 'TXN-20261217-5041',
      accountId: 6,
      accountNumber: '409200774109',
      customerName: 'Shree Ganesh Textiles',
      channel: 'CASH_DEPOSIT',
      type: 'CREDIT',
      amount: 120000,
      balanceAfter: 350000,
      counterpartyName: 'Branch Cash Counter #1',
      counterpartyAccount: 'CASH-DRAWER-01',
      counterpartyIfsc: BRANCH_IFSC,
      purpose: 'Opening Working Capital Cash Deposit',
      status: 'SETTLED',
      makerName: 'Ananya Iyer',
      makerRole: 'TELLER',
      createdAt: isoOffset(0, 10, 50),
    },
  ];

  const approvals: MakerCheckerRequest[] = [
    {
      id: 1,
      refId: 'TXN-20261217-5012',
      transactionId: 7,
      sourceAccountId: 1,
      sourceAccountNumber: '409200184712',
      sourceCustomerName: 'Kaveri Precision Castings Pvt. Ltd.',
      channel: 'RTGS',
      beneficiaryName: 'Kirloskar CNC Systems',
      beneficiaryAccount: '601900284110',
      beneficiaryIfsc: 'BARB0PUNE01',
      amount: 425000,
      purpose: 'CNC Spindle Turbine Invoice #KC-904',
      makerName: 'Ananya Iyer',
      makerRole: 'TELLER',
      status: 'PENDING',
      createdAt: isoOffset(0, 9, 45),
    },
    {
      id: 2,
      refId: 'TXN-20261217-5029',
      transactionId: 8,
      sourceAccountId: 2,
      sourceAccountNumber: '409200391045',
      sourceCustomerName: 'Nandi Agro Logistics LLP',
      channel: 'NEFT',
      beneficiaryName: 'Ashok Leyland Fleet Spares',
      beneficiaryAccount: '204100991234',
      beneficiaryIfsc: 'CNRB0000401',
      amount: 165000,
      purpose: 'Commercial Axle & Tyre Settlement',
      makerName: 'Ananya Iyer',
      makerRole: 'TELLER',
      status: 'PENDING',
      createdAt: isoOffset(0, 10, 12),
    },
  ];

  const loans: LoanRecord[] = [
    {
      id: 1,
      loanNumber: 'LN-8841',
      accountId: 1,
      accountNumber: '409200184712',
      borrowerName: 'Kaveri Precision Castings Pvt. Ltd.',
      productName: 'MSME Term Equipment Loan',
      principal: 3500000,
      annualRate: 9.8,
      tenureMonths: 36,
      emiAmount: calculateEmi(3500000, 9.8, 36),
      outstandingBalance: 2480000,
      emisPaid: 11,
      nextDueDate: futureIsoMonths(1),
      creditScore: 792,
      status: 'ACTIVE',
      disbursedAt: isoOffset(330),
    },
    {
      id: 2,
      loanNumber: 'LN-8842',
      accountId: 2,
      accountNumber: '409200391045',
      borrowerName: 'Nandi Agro Logistics LLP',
      productName: 'Commercial Fleet Working Capital',
      principal: 1800000,
      annualRate: 10.5,
      tenureMonths: 24,
      emiAmount: calculateEmi(1800000, 10.5, 24),
      outstandingBalance: 1140000,
      emisPaid: 9,
      nextDueDate: isoOffset(4).slice(0, 10),
      creditScore: 741,
      status: 'OVERDUE',
      disbursedAt: isoOffset(275),
    },
    {
      id: 3,
      loanNumber: 'LN-8843',
      accountId: 3,
      accountNumber: '409200612980',
      borrowerName: 'Bengaluru MedTech Diagnostics',
      productName: 'Medical Imaging Capex Loan',
      principal: 2400000,
      annualRate: 9.4,
      tenureMonths: 48,
      emiAmount: calculateEmi(2400000, 9.4, 48),
      outstandingBalance: 1925000,
      emisPaid: 10,
      nextDueDate: futureIsoMonths(1),
      creditScore: 810,
      status: 'ACTIVE',
      disbursedAt: isoOffset(300),
    },
  ];

  const fixedDeposits: FixedDeposit[] = [
    {
      id: 1,
      fdNumber: 'FD-5018',
      accountId: 8,
      accountNumber: '409500284910',
      holderName: 'Deccan Solar Components',
      principal: 1500000,
      annualRate: 7.45,
      tenureMonths: 24,
      maturityValue: calculateFdMaturity(1500000, 7.45, 24),
      maturityDate: futureIsoMonths(21),
      status: 'ACTIVE',
      createdAt: isoOffset(90),
    },
    {
      id: 2,
      fdNumber: 'FD-5024',
      accountId: 5,
      accountNumber: '409100931482',
      holderName: 'Priya Nair',
      principal: 500000,
      annualRate: 7.25,
      tenureMonths: 12,
      maturityValue: calculateFdMaturity(500000, 7.25, 12),
      maturityDate: futureIsoMonths(8),
      status: 'ACTIVE',
      createdAt: isoOffset(120),
    },
  ];

  const complianceAlerts: ComplianceAlert[] = [
    {
      id: 1,
      alertCode: 'KYC-2026-81',
      accountId: 6,
      customerName: 'Shree Ganesh Textiles',
      category: 'KYC_PENDING',
      severity: 'HIGH',
      summary: 'New Current Account opened with ₹1,20,000 cash deposit pending PAN & GSTIN verification.',
      status: 'OPEN',
      createdAt: isoOffset(0, 10, 52),
    },
    {
      id: 2,
      alertCode: 'AML-2026-44',
      accountId: 1,
      customerName: 'Kaveri Precision Castings Pvt. Ltd.',
      category: 'AML_HIGH_VALUE',
      severity: 'MEDIUM',
      summary: 'RTGS ₹4,25,000 outbound to new beneficiary Kirloskar CNC Systems queued for Manager verification.',
      status: 'OPEN',
      createdAt: isoOffset(0, 9, 46),
    },
    {
      id: 3,
      alertCode: 'NPA-2026-19',
      accountId: 2,
      customerName: 'Nandi Agro Logistics LLP',
      category: 'VELOCITY_SPIKE',
      severity: 'MEDIUM',
      summary: 'Commercial Fleet Loan LN-8842 installment past due by 4 days; collection follow-up flagged.',
      status: 'OPEN',
      createdAt: isoOffset(1, 11, 10),
    },
  ];

  const auditLogs: CbsAuditLog[] = [
    {
      id: 1,
      refId: 'TXN-20261217-5012',
      actorName: 'Ananya Iyer',
      actorRole: 'TELLER',
      actionType: 'MAKER_SUBMIT_RTGS',
      entityRef: '409200184712 -> 601900284110',
      amount: 425000,
      status: 'PENDING',
      details: 'Initiated ₹4,25,000 RTGS to Kirloskar CNC Systems; routed to Branch Manager Maker-Checker queue.',
      createdAt: isoOffset(0, 9, 45),
    },
    {
      id: 2,
      refId: 'TXN-20261217-5029',
      actorName: 'Ananya Iyer',
      actorRole: 'TELLER',
      actionType: 'MAKER_SUBMIT_NEFT',
      entityRef: '409200391045 -> 204100991234',
      amount: 165000,
      status: 'PENDING',
      details: 'Initiated ₹1,65,000 NEFT to Ashok Leyland Fleet Spares; awaiting Checker approval.',
      createdAt: isoOffset(0, 10, 12),
    },
    {
      id: 3,
      refId: 'TXN-20261217-5041',
      actorName: 'Ananya Iyer',
      actorRole: 'TELLER',
      actionType: 'CASH_DEPOSIT',
      entityRef: '409200774109',
      amount: 120000,
      status: 'SUCCESS',
      details: 'Accepted cash deposit ₹1,20,000 for Shree Ganesh Textiles; KYC verification alert generated.',
      createdAt: isoOffset(0, 10, 50),
    },
    {
      id: 4,
      refId: 'LN-8842',
      actorName: 'Karthik Subramanian',
      actorRole: 'LOAN_OFFICER',
      actionType: 'LOAN_OVERDUE_NOTICE',
      entityRef: 'LN-8842',
      amount: 83518,
      status: 'WARNING',
      details: 'Flagged Commercial Fleet Working Capital loan LN-8842 as 4 days overdue.',
      createdAt: isoOffset(1, 11, 10),
    },
  ];

  return {
    branchCode: BRANCH_CODE,
    branchName: BRANCH_NAME,
    accounts,
    transactions,
    approvals,
    loans,
    fixedDeposits,
    complianceAlerts,
    cashDrawer: {
      tellerId: 'CTR-01 (EMP-2042)',
      openingCash: 1850000,
      cashIn: 120000,
      cashOut: 0,
      vaultBalance: 14500000,
      businessDate: todayIsoDate,
      dayClosed: false,
    },
    auditLogs,
    nextIds: {
      account: 9,
      tx: 10,
      approval: 3,
      loan: 4,
      fd: 3,
      alert: 4,
      audit: 5,
    },
  };
}

export function loadCbsState(): CbsDatabaseState {
  try {
    const raw = localStorage.getItem(CBS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CbsDatabaseState;
      if (parsed && Array.isArray(parsed.accounts) && parsed.cashDrawer) {
        return parsed;
      }
    }
  } catch {
    // fall through to seed
  }
  const seeded = createCbsSeedState();
  saveCbsState(seeded);
  return seeded;
}

export function saveCbsState(state: CbsDatabaseState): void {
  try {
    localStorage.setItem(CBS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore private mode storage limits
  }
}

export function resetCbsState(): CbsDatabaseState {
  const seeded = createCbsSeedState();
  saveCbsState(seeded);
  return seeded;
}

export interface DailyVolumePoint {
  dateLabel: string;
  deposits: number;
  withdrawals: number;
  clearing: number;
}

export function computeDailyVolumeSeries(transactions: CbsTransaction[]): DailyVolumePoint[] {
  const days = 6;
  const points: DailyVolumePoint[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let offset = days - 1; offset >= 0; offset--) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const isoDay = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

    let deposits = 0;
    let withdrawals = 0;
    let clearing = 0;

    for (const tx of transactions) {
      if (tx.status === 'REJECTED') continue;
      if (tx.createdAt.slice(0, 10) !== isoDay) continue;
      if (tx.channel === 'CASH_DEPOSIT' || tx.channel === 'FD_BOOKING') {
        deposits += tx.amount;
      } else if (tx.channel === 'CASH_WITHDRAWAL' || tx.channel === 'EMI_PAYMENT') {
        withdrawals += tx.amount;
      } else {
        clearing += tx.amount;
      }
    }

    points.push({ dateLabel: label, deposits, withdrawals, clearing });
  }

  return points;
}

export function exportCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
