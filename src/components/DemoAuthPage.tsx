import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { BRANCH_IFSC, BRANCH_NAME, STAFF_PROFILES } from '../lib/cbsEngine';
import { StaffRole } from '../lib/cbsTypes';
import { BrandLogo, ConcentricArcs, SparkleIcon } from './EditorialMotifs';

interface DemoAuthPageProps {
  onAuthorizeDemo: (role: StaffRole) => void;
  onOpenStaffPortal: () => void;
  onBackToLanding: () => void;
}

const ROLE_ORDER: StaffRole[] = [
  'BRANCH_MANAGER',
  'TELLER',
  'LOAN_OFFICER',
  'COMPLIANCE_OFFICER',
];

const ROLE_CAPABILITIES: Record<StaffRole, string[]> = {
  BRANCH_MANAGER: [
    'Approve or reject Maker-Checker transfers above ₹50,000',
    'Run AI AML & Maker-Checker risk analysis before sign-off',
    'Execute End-of-Day close, rollover, and vault oversight',
  ],
  TELLER: [
    'Post counter cash deposits, withdrawals, and cheque clearing',
    'Manage teller cash drawer indents and drops with Main Vault',
    'Generate printable transaction vouchers and receipts',
  ],
  LOAN_OFFICER: [
    'Originate loans with live EMI and amortization schedules',
    'Run AI credit underwriting memos and apply suggested terms',
    'Collect EMIs and issue quarterly-compounded Fixed Deposits',
  ],
  COMPLIANCE_OFFICER: [
    'Onboard new customer CIFs and Savings/Current/FD accounts',
    'Verify or reject PAN/OVD KYC documents and clear AML alerts',
    'Place or lift account freeze locks across the branch ledger',
  ],
};

function generateDemoCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `DEMO-${num}`;
}

export const DemoAuthPage: React.FC<DemoAuthPageProps> = ({
  onAuthorizeDemo,
  onOpenStaffPortal,
  onBackToLanding,
}) => {
  const [selectedRole, setSelectedRole] = useState<StaffRole>('BRANCH_MANAGER');
  const [issuedCode, setIssuedCode] = useState<string>('DEMO-1042');
  const [enteredCode, setEnteredCode] = useState<string>('DEMO-1042');
  const [acceptedSandboxTerms, setAcceptedSandboxTerms] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const activeProfile = STAFF_PROFILES[selectedRole];
  const capabilities = useMemo(() => ROLE_CAPABILITIES[selectedRole], [selectedRole]);

  const handleRegenerate = () => {
    const next = generateDemoCode();
    setIssuedCode(next);
    setEnteredCode(next);
    setError('');
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(issuedCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleAuthorize = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (enteredCode.trim().toUpperCase() !== issuedCode) {
      setError(`Verification code mismatch. Enter ${issuedCode} to authorize this demo session.`);
      return;
    }
    if (!acceptedSandboxTerms) {
      setError('Confirm the sandbox session acknowledgment before entering the CBS workspace.');
      return;
    }
    onAuthorizeDemo(selectedRole);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#062323] text-white">
      {/* Left Institutional Overview Panel (Deep Forest Green) */}
      <div className="lg:col-span-5 relative bg-[#062323] border-b lg:border-b-0 lg:border-r border-[#19403E] p-8 lg:p-12 flex flex-col justify-between overflow-hidden">
        <ConcentricArcs
          corner="bottom-left"
          strokeColor="#C7D0CE"
          className="hidden sm:block absolute bottom-0 left-0 w-40 h-40 opacity-35"
        />

        <div className="relative z-10">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#C7D0CE] hover:text-[#FF6B00] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to PES BANK Overview</span>
          </button>

          <div className="mt-9 flex items-center gap-3">
            <BrandLogo sizeClass="w-10 h-10" />
            <div>
              <div className="font-display text-2xl font-extrabold tracking-tight text-white leading-none">
                PES BANK
              </div>
              <div className="text-[11px] font-semibold text-[#FF6B00] mt-1">
                Demo Authorization Gateway
              </div>
            </div>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#FF6B00] mt-5 leading-tight text-balance">
            Authorize Your Sandbox CBS Session
          </h1>
          <p className="mt-3 text-sm text-[#C7D0CE] leading-relaxed">
            Preview any operational desk with pre-seeded commercial accounts, Maker-Checker queues,
            loans, Fixed Deposits, and live AI underwriting &amp; AML risk review.
          </p>

          <div className="mt-7 rounded-xl bg-[#082726] border border-[#1E4745] p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#FF6B00]">
              <ShieldCheck className="w-4 h-4" />
              <span>Selected Desk Permissions · {activeProfile.label}</span>
            </div>
            <div className="flex items-center justify-between text-xs border-b border-[#19403E] pb-2.5">
              <span className="text-[#C7D0CE]">Assigned Officer</span>
              <span className="font-mono-num font-semibold text-white">
                {activeProfile.staffName} ({activeProfile.employeeId})
              </span>
            </div>
            <ul className="space-y-2 text-xs text-[#C7D0CE]">
              {capabilities.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <SparkleIcon className="w-3.5 h-3.5 text-[#FF6B00] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="relative z-10 mt-8 rounded-xl bg-[#082726] border border-[#1E4745] p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#C7D0CE]">{BRANCH_NAME}</span>
          <span className="font-mono-num font-semibold text-[#FF6B00]">{BRANCH_IFSC}</span>
        </div>
      </div>

      {/* Right Interactive Authorization Form Panel (Warm Architectural Grey) */}
      <div className="lg:col-span-7 relative bg-[#D9DBDA] text-[#062323] flex items-center justify-center p-6 sm:p-12 overflow-hidden">
        <ConcentricArcs
          corner="top-right"
          strokeColor="#062323"
          className="hidden sm:block absolute top-0 right-0 w-40 h-40 opacity-20"
        />

        <div className="relative z-10 w-full max-w-xl rounded-2xl bg-white border border-[#062323]/12 p-7 sm:p-8 shadow-[0_24px_48px_rgba(6,35,35,0.14)]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#FF6B00]">
                <KeyRound className="w-3.5 h-3.5" />
                <span>Sandbox Environment · Local Demo Data</span>
              </div>
              <h2 className="font-display text-2xl font-extrabold text-[#062323] mt-1">
                Demo Access Authorization
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenStaffPortal}
              className="text-xs font-bold text-[#062323] hover:text-[#FF6B00] underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              Staff Login
            </button>
          </div>

          <p className="mt-1.5 text-xs text-[#2B3635] leading-relaxed">
            Pick a pre-configured demo staff profile, verify the one-time sandbox authorization
            code, and launch the live branch ledger. No real credentials are required.
          </p>

          {/* Role Directory */}
          <div className="mt-5">
            <div className="text-xs font-bold text-[#062323] mb-2">
              1. Choose Demo Staff Profile
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ROLE_ORDER.map((role) => {
                const profile = STAFF_PROFILES[role];
                const active = selectedRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => {
                      setSelectedRole(role);
                      setError('');
                    }}
                    className={`text-left rounded-xl p-3 border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#062323] border-[#062323] text-white'
                        : 'bg-[#E8EAE9] border-[#062323]/15 text-[#062323] hover:border-[#FF6B00]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{profile.label}</span>
                      <span className="font-mono-num text-[11px] font-semibold text-[#FF6B00]">
                        {profile.employeeId}
                      </span>
                    </div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        active ? 'text-[#C7D0CE]' : 'text-[#2B3635]'
                      }`}
                    >
                      {profile.staffName} · Branch {profile.branchCode}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleAuthorize} className="mt-5 space-y-4">
            {/* Demo Authorization Token Box */}
            <div className="rounded-xl bg-[#E8EAE9] border border-[#062323]/15 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#062323]">
                  2. Verify Sandbox Authorization Code
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-num text-xs font-extrabold text-[#FF6B00] bg-white border border-[#FF6B00]/40 rounded-md px-2.5 py-1">
                    {issuedCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    title="Copy demo code"
                    className="p-1.5 rounded-md bg-white border border-[#062323]/15 hover:border-[#FF6B00] text-[#062323] cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#0E6F4E]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleRegenerate}
                    title="Generate new demo code"
                    className="p-1.5 rounded-md bg-white border border-[#062323]/15 hover:border-[#FF6B00] text-[#062323] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="demo-auth-code"
                  className="block text-[11px] font-semibold text-[#2B3635] mb-1"
                >
                  Enter Demo Access Code
                </label>
                <input
                  id="demo-auth-code"
                  type="text"
                  value={enteredCode}
                  onChange={(e) => {
                    setEnteredCode(e.target.value.toUpperCase());
                    setError('');
                  }}
                  placeholder="DEMO-1042"
                  className="w-full rounded-lg bg-white border border-[#062323]/20 px-3.5 py-2.5 text-sm font-mono-num font-bold text-[#062323] focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
            </div>

            {/* Sandbox Acknowledgment */}
            <label className="flex items-start gap-2.5 text-xs text-[#2B3635] cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedSandboxTerms}
                onChange={(e) => {
                  setAcceptedSandboxTerms(e.target.checked);
                  setError('');
                }}
                className="accent-[#FF6B00] mt-0.5 shrink-0"
              />
              <span>
                I understand this is an interactive PES BANK sandbox environment using simulated
                ledger accounts stored locally in my browser, with server-side AI analysis features.
              </span>
            </label>

            {error && (
              <p className="text-xs font-semibold text-[#B91C1C]" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-sm font-bold py-3 px-4 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Authorize Demo Session as {activeProfile.label}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
