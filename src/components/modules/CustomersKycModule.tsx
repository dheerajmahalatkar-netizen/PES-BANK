import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Search,
  Snowflake,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { formatDateTime, formatInr, formatShortDate } from '../../lib/cbsEngine';
import {
  AccountType,
  CbsDatabaseState,
  CustomerAccount,
  KycStatus,
} from '../../lib/cbsTypes';
import { SparkleIcon } from '../EditorialMotifs';

interface CustomersKycModuleProps {
  db: CbsDatabaseState;
  autoOpenNewAccount?: boolean;
  onConsumeAutoOpen?: () => void;
  onCreateAccount: (payload: {
    customerName: string;
    panNumber: string;
    phone: string;
    email: string;
    accountType: AccountType;
    initialDeposit: number;
    kycStatus: KycStatus;
    nomineeName: string;
    nomineeRelation: string;
  }) => { ok: boolean; error?: string; createdAccount?: CustomerAccount };
  onUpdateKyc: (accountId: number, status: KycStatus) => void;
  onToggleFreeze: (accountId: number) => void;
  onJumpToTeller: (accountId: number, mode: 'CASH_DEPOSIT' | 'CASH_WITHDRAWAL') => void;
}

export const CustomersKycModule: React.FC<CustomersKycModuleProps> = ({
  db,
  autoOpenNewAccount = false,
  onConsumeAutoOpen,
  onCreateAccount,
  onUpdateKyc,
  onToggleFreeze,
  onJumpToTeller,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | AccountType>('ALL');
  const [kycFilter, setKycFilter] = useState<'ALL' | KycStatus>('ALL');
  const [drawerAccountId, setDrawerAccountId] = useState<number | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // New Account Form State
  const [customerName, setCustomerName] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('SAVINGS');
  const [initialDepositStr, setInitialDepositStr] = useState('25000');
  const [kycStatus, setKycStatus] = useState<KycStatus>('PENDING');
  const [nomineeName, setNomineeName] = useState('');
  const [nomineeRelation, setNomineeRelation] = useState('Spouse');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (autoOpenNewAccount) {
      setShowCreateModal(true);
      onConsumeAutoOpen?.();
    }
  }, [autoOpenNewAccount, onConsumeAutoOpen]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.accounts.filter((acc) => {
      if (typeFilter !== 'ALL' && acc.accountType !== typeFilter) return false;
      if (kycFilter !== 'ALL' && acc.kycStatus !== kycFilter) return false;
      if (!q) return true;
      return (
        acc.customerName.toLowerCase().includes(q) ||
        acc.accountNumber.toLowerCase().includes(q) ||
        acc.customerId.toLowerCase().includes(q) ||
        acc.panNumber.toLowerCase().includes(q) ||
        acc.phone.toLowerCase().includes(q)
      );
    });
  }, [db.accounts, search, typeFilter, kycFilter]);

  const drawerAccount = useMemo(
    () => db.accounts.find((a) => a.id === drawerAccountId) || null,
    [db.accounts, drawerAccountId]
  );

  const drawerTransactions = useMemo(() => {
    if (!drawerAccount) return [];
    return [...db.transactions]
      .filter((t) => t.accountId === drawerAccount.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [db.transactions, drawerAccount]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (customerName.trim().length < 2) {
      setFormError('Enter full customer or corporate legal name.');
      return;
    }
    const cleanPan = panNumber.trim().toUpperCase();
    if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(cleanPan)) {
      setFormError('Enter a valid 10-character PAN (e.g. ABCDE1234F).');
      return;
    }
    if (phone.trim().length < 8) {
      setFormError('Enter a valid contact phone number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Enter a valid email address.');
      return;
    }
    const deposit = parseFloat(initialDepositStr.replace(/,/g, ''));
    if (Number.isNaN(deposit) || deposit < 0) {
      setFormError('Initial deposit cannot be negative.');
      return;
    }

    const res = onCreateAccount({
      customerName: customerName.trim(),
      panNumber: cleanPan,
      phone: phone.trim(),
      email: email.trim(),
      accountType,
      initialDeposit: deposit,
      kycStatus,
      nomineeName: nomineeName.trim() || 'Authorized Nominee',
      nomineeRelation: nomineeRelation.trim() || 'Family',
    });

    if (!res.ok) {
      setFormError(res.error || 'Could not open account.');
      return;
    }

    setCustomerName('');
    setPanNumber('');
    setPhone('');
    setEmail('');
    setInitialDepositStr('25000');
    setNomineeName('');
    setShowCreateModal(false);
    if (res.createdAccount) {
      setDrawerAccountId(res.createdAccount.id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C7D0CE]">
            <SparkleIcon className="w-3.5 h-3.5 text-[#FF6B00] shrink-0" />
            <span>Customer Master (CIF) · KYC & Account Controls</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1">
            Customer Accounts & KYC Onboarding
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError('');
            setShowCreateModal(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs font-bold px-4 py-2.5 cursor-pointer transition-colors self-start sm:self-auto whitespace-nowrap"
        >
          <UserPlus className="w-4 h-4" />
          <span>Open New Account</span>
        </button>
      </div>

      {/* Filter Toolbar (Warm Grey Surface) */}
      <div className="rounded-xl bg-[#E8EAE9] text-[#062323] border border-[#062323]/12 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-[#2B3635] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, account #, CIF, PAN, or phone..."
            className="w-full rounded-lg bg-white border border-[#062323]/20 pl-8 pr-3 py-2 text-xs text-[#062323] focus:outline-none focus:border-[#FF6B00]"
          />
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-white border border-[#062323]/15">
          {(['ALL', 'SAVINGS', 'CURRENT', 'FD', 'RD'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                typeFilter === t
                  ? 'bg-[#062323] text-white'
                  : 'text-[#2B3635] hover:text-[#062323]'
              }`}
            >
              {t === 'ALL' ? 'All Types' : t}
            </button>
          ))}
        </div>

        <select
          value={kycFilter}
          onChange={(e) => setKycFilter(e.target.value as 'ALL' | KycStatus)}
          className="rounded-lg bg-white border border-[#062323]/20 px-3 py-2 text-xs font-semibold text-[#062323] focus:outline-none focus:border-[#FF6B00]"
        >
          <option value="ALL">All KYC Status</option>
          <option value="VERIFIED">Verified</option>
          <option value="PENDING">Pending Review</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {/* Customer Directory Table (Crisp White Card) */}
      <div className="rounded-xl bg-white text-[#062323] border border-[#062323]/12 p-5 overflow-x-auto">
        {filteredAccounts.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#2B3635]">
            No customer accounts match your current search or filters.
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#062323]/15 text-[11px] font-bold text-[#2B3635]">
                <th className="py-2.5 pr-3">CIF / Account #</th>
                <th className="py-2.5 pr-3">Customer / Entity</th>
                <th className="py-2.5 pr-3">PAN / Contact</th>
                <th className="py-2.5 pr-3">Product</th>
                <th className="py-2.5 pr-3">KYC Status</th>
                <th className="py-2.5 pr-3 text-right">Balance</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#062323]/10 text-xs">
              {filteredAccounts.map((acc) => (
                <tr key={acc.id} className="hover:bg-[#E8EAE9]/55 transition-colors">
                  <td className="py-3 pr-3 font-mono-num whitespace-nowrap">
                    <div className="font-bold text-[#FF6B00]">{acc.accountNumber}</div>
                    <div className="text-[11px] text-[#2B3635]">{acc.customerId}</div>
                  </td>
                  <td className="py-3 pr-3">
                    <div className="font-bold text-[#062323]">{acc.customerName}</div>
                    <div className="text-[11px] text-[#2B3635]">
                      {acc.frozen ? 'Account Frozen' : 'Operative'} · Opened{' '}
                      {formatShortDate(acc.openedAt)}
                    </div>
                  </td>
                  <td className="py-3 pr-3 font-mono-num">
                    <div className="text-[#062323]">{acc.panNumber}</div>
                    <div className="text-[11px] text-[#2B3635]">{acc.phone}</div>
                  </td>
                  <td className="py-3 pr-3 font-bold text-[#062323]">{acc.accountType}</td>
                  <td className="py-3 pr-3">
                    <span
                      className={`font-bold ${
                        acc.kycStatus === 'VERIFIED'
                          ? 'text-[#0E6F4E]'
                          : acc.kycStatus === 'PENDING'
                            ? 'text-[#B45309]'
                            : 'text-[#B91C1C]'
                      }`}
                    >
                      {acc.kycStatus}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-right font-mono-num font-bold text-[#062323] whitespace-nowrap">
                    {formatInr(acc.balance)}
                  </td>
                  <td className="py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setDrawerAccountId(acc.id)}
                      className="rounded-lg border border-[#062323]/20 bg-[#E8EAE9] hover:bg-[#062323] hover:text-white text-[#062323] text-xs font-bold px-3 py-1.5 cursor-pointer transition-colors"
                    >
                      Inspect / KYC
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* + Open New Account Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-[#062323]/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl rounded-2xl bg-white border border-[#062323]/15 p-6 shadow-2xl text-[#062323] max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#062323]/12">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#FF6B00]">
                  <SparkleIcon className="w-3.5 h-3.5 text-[#FF6B00]" />
                  <span>Customer Onboarding Desk</span>
                </div>
                <h2 className="font-display text-lg font-extrabold text-[#062323] mt-0.5">
                  Open New Commercial / Retail Account
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="w-8 h-8 rounded-lg bg-[#E8EAE9] hover:bg-[#062323] text-[#062323] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Close new account form"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#062323] mb-1">
                    Customer / Legal Entity Name
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Mysore Precision Tools Pvt. Ltd."
                    className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] focus:outline-none focus:border-[#FF6B00]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#062323] mb-1">
                    PAN / Tax ID Number
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={panNumber}
                    onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                    placeholder="AABCM4920K"
                    className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#062323] mb-1">
                    Mobile / Contact Phone
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98450 11223"
                    className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#062323] mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="finance@company.in"
                    className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] focus:outline-none focus:border-[#FF6B00]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#062323] mb-1">
                    Account Type
                  </label>
                  <select
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as AccountType)}
                    className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] focus:outline-none focus:border-[#FF6B00]"
                  >
                    <option value="SAVINGS">Savings Account</option>
                    <option value="CURRENT">Current / Corporate</option>
                    <option value="FD">Fixed Deposit</option>
                    <option value="RD">Recurring Deposit</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#062323] mb-1">
                    Initial Deposit (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={initialDepositStr}
                    onChange={(e) => setInitialDepositStr(e.target.value)}
                    className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#062323] mb-1">
                    KYC Status
                  </label>
                  <select
                    value={kycStatus}
                    onChange={(e) => setKycStatus(e.target.value as KycStatus)}
                    className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] focus:outline-none focus:border-[#FF6B00]"
                  >
                    <option value="PENDING">Pending Verification</option>
                    <option value="VERIFIED">Verified</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#062323] mb-1">
                    Nominee / Authorized Signatory
                  </label>
                  <input
                    type="text"
                    value={nomineeName}
                    onChange={(e) => setNomineeName(e.target.value)}
                    placeholder="e.g. Rajesh Kulkarni"
                    className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] focus:outline-none focus:border-[#FF6B00]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#062323] mb-1">
                    Nominee Relationship
                  </label>
                  <input
                    type="text"
                    value={nomineeRelation}
                    onChange={(e) => setNomineeRelation(e.target.value)}
                    placeholder="Spouse / Director"
                    className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3 py-2 text-xs text-[#062323] focus:outline-none focus:border-[#FF6B00]"
                  />
                </div>
              </div>

              {formError && (
                <p className="text-xs font-semibold text-[#B91C1C]" role="alert">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-[#062323]/25 bg-[#E8EAE9] hover:bg-[#062323] hover:text-white px-4 py-2 text-xs font-bold text-[#062323] cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] px-5 py-2 text-xs font-bold text-white cursor-pointer transition-colors"
                >
                  Provision Account & CIF
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Account Detail & Statement Slide-Over Drawer */}
      {drawerAccount && (
        <div
          className="fixed inset-0 z-[90] flex justify-end bg-[#062323]/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl bg-white text-[#062323] border-l border-[#062323]/15 h-full overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#062323]/12">
              <div>
                <p className="font-mono-num text-xs font-bold text-[#FF6B00]">
                  {drawerAccount.customerId} · {drawerAccount.accountNumber} · {drawerAccount.ifsc}
                </p>
                <h2 className="font-display text-xl font-extrabold text-[#062323] mt-1">
                  {drawerAccount.customerName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerAccountId(null)}
                className="w-8 h-8 rounded-lg bg-[#E8EAE9] hover:bg-[#062323] text-[#062323] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Close account detail drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Balance & Metadata Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-[#062323] text-white p-4 text-xs">
              <div>
                <div className="text-[11px] text-[#C7D0CE]">Ledger Balance</div>
                <div className="font-mono-num text-base font-bold text-[#FF6B00] mt-0.5">
                  {formatInr(drawerAccount.balance)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#C7D0CE]">PAN / Phone</div>
                <div className="font-mono-num font-semibold text-white mt-0.5">
                  {drawerAccount.panNumber}
                </div>
                <div className="font-mono-num text-[11px] text-[#C7D0CE]">
                  {drawerAccount.phone}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#C7D0CE]">Nominee</div>
                <div className="font-semibold text-white mt-0.5">{drawerAccount.nomineeName}</div>
                <div className="text-[11px] text-[#C7D0CE]">{drawerAccount.nomineeRelation}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#C7D0CE]">KYC & Status</div>
                <div
                  className={`font-semibold mt-0.5 ${
                    drawerAccount.kycStatus === 'VERIFIED'
                      ? 'text-emerald-400'
                      : drawerAccount.kycStatus === 'PENDING'
                        ? 'text-amber-300'
                        : 'text-red-400'
                  }`}
                >
                  KYC {drawerAccount.kycStatus}
                </div>
                <div
                  className={`text-[11px] font-semibold ${
                    drawerAccount.frozen ? 'text-red-400' : 'text-[#C7D0CE]'
                  }`}
                >
                  {drawerAccount.frozen ? 'Frozen' : 'Operative'}
                </div>
              </div>
            </div>

            {/* Instant KYC & Account Control Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onUpdateKyc(drawerAccount.id, 'VERIFIED')}
                disabled={drawerAccount.kycStatus === 'VERIFIED'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E6F4E] hover:bg-[#0A573D] text-white text-xs font-bold px-3.5 py-2 cursor-pointer disabled:opacity-40 transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Verify KYC</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateKyc(drawerAccount.id, 'REJECTED')}
                disabled={drawerAccount.kycStatus === 'REJECTED'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-bold px-3.5 py-2 cursor-pointer disabled:opacity-40 transition-colors"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Reject KYC</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleFreeze(drawerAccount.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg text-xs font-bold px-3.5 py-2 cursor-pointer border transition-colors ${
                  drawerAccount.frozen
                    ? 'bg-[#062323] text-white border-[#062323]'
                    : 'bg-[#E8EAE9] hover:bg-[#062323] hover:text-white text-[#062323] border-[#062323]/20'
                }`}
              >
                {drawerAccount.frozen ? (
                  <Lock className="w-3.5 h-3.5 text-[#FF6B00]" />
                ) : (
                  <Snowflake className="w-3.5 h-3.5 text-[#FF6B00]" />
                )}
                <span>{drawerAccount.frozen ? 'Unfreeze Account' : 'Freeze Account'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const id = drawerAccount.id;
                  setDrawerAccountId(null);
                  onJumpToTeller(id, 'CASH_DEPOSIT');
                }}
                className="ml-auto rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs font-bold px-3.5 py-2 cursor-pointer transition-colors"
              >
                Post Teller Entry
              </button>
            </div>

            {/* Account Ledger Statement */}
            <div className="space-y-2.5">
              <h3 className="font-display text-sm font-extrabold text-[#062323]">
                Account Ledger Statement ({drawerTransactions.length} Entries)
              </h3>
              {drawerTransactions.length === 0 ? (
                <div className="rounded-xl bg-[#E8EAE9] border border-[#062323]/12 p-6 text-center text-xs text-[#2B3635]">
                  No transactions posted to this account yet.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#062323]/15">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[#E8EAE9]">
                      <tr className="border-b border-[#062323]/15 text-[11px] font-bold text-[#2B3635]">
                        <th className="py-2.5 px-3">Timestamp</th>
                        <th className="py-2.5 px-3">Ref / Channel</th>
                        <th className="py-2.5 px-3">Particulars</th>
                        <th className="py-2.5 px-3 text-right">Amount</th>
                        <th className="py-2.5 px-3 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#062323]/10 text-xs">
                      {drawerTransactions.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-2.5 px-3 font-mono-num text-[#2B3635] whitespace-nowrap">
                            {formatDateTime(tx.createdAt)}
                          </td>
                          <td className="py-2.5 px-3 font-mono-num">
                            <div className="font-bold text-[#FF6B00]">{tx.refId}</div>
                            <div className="text-[11px] text-[#2B3635]">{tx.channel}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="text-[#062323] font-semibold">{tx.counterpartyName}</div>
                            <div className="text-[11px] text-[#2B3635]">{tx.purpose}</div>
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono-num font-bold whitespace-nowrap ${
                              tx.type === 'CREDIT' ? 'text-[#0E6F4E]' : 'text-[#062323]'
                            }`}
                          >
                            {tx.type === 'CREDIT' ? '+' : '-'}
                            {formatInr(tx.amount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num text-[#2B3635] whitespace-nowrap">
                            {formatInr(tx.balanceAfter)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
