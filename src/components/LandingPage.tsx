import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import { StaffRole } from '../lib/cbsTypes';
import {
  AboutVaultVisual,
  BrandLogo,
  ConcentricArcs,
  HeroArchVisual,
  SparkleIcon,
  WhyChooseCircleVisual,
} from './EditorialMotifs';

interface LandingPageProps {
  onLaunchCbs: (role?: StaffRole) => void;
  onOpenStaffPortal: () => void;
  onOpenDemoAuth: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onLaunchCbs,
  onOpenStaffPortal,
  onOpenDemoAuth,
}) => {
  const [parallax, setParallax] = useState({ rx: 0, ry: 0 });

  // Central Operations Desk Form State
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState('');
  const [contactSubmitted, setContactSubmitted] = useState(false);

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setParallax({
      rx: (0.5 - ny) * 7,
      ry: (nx - 0.5) * 9,
    });
  };

  const resetParallax = () => {
    setParallax({ rx: 0, ry: 0 });
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    if (contactName.trim().length < 2) {
      setContactError('Please enter staff or officer name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setContactError('Please enter a valid @pesbank.io or corporate email.');
      return;
    }
    if (contactMessage.trim().length < 8) {
      setContactError('Please describe your branch operations or access request.');
      return;
    }
    setContactSubmitted(true);
    setContactName('');
    setContactEmail('');
    setContactMessage('');
  };

  const formattedDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="min-h-screen bg-[#062323] text-white overflow-x-clip">
      {/* Top Minimal Institutional Header */}
      <header className="sticky top-0 z-40 bg-[#062323]/95 backdrop-blur-md border-b border-[#19403E]">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-4 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => scrollToSection('overview')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandLogo sizeClass="w-8 h-8" />
            <span className="font-display text-lg font-extrabold tracking-tight text-white">
              PES BANK
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#C7D0CE]">
            <button
              type="button"
              onClick={() => scrollToSection('overview')}
              className="hover:text-[#FF6B00] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('operations')}
              className="hover:text-[#FF6B00] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Operations
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('modules')}
              className="hover:text-[#FF6B00] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Modules
            </button>
            <button
              type="button"
              onClick={onOpenStaffPortal}
              className="hover:text-[#FF6B00] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Staff Portal Login
            </button>
            <button
              type="button"
              onClick={onOpenDemoAuth}
              className="hover:text-[#FF6B00] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Demo Auth
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onLaunchCbs('BRANCH_MANAGER')}
              className="rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs sm:text-sm font-bold px-5 py-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Launch Branch CBS
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <nav
          aria-label="Mobile sections"
          className="flex md:hidden items-center justify-center gap-5 px-4 pb-3 text-xs font-medium text-[#C7D0CE]"
        >
          <button
            type="button"
            onClick={() => scrollToSection('overview')}
            className="hover:text-[#FF6B00] whitespace-nowrap cursor-pointer"
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('operations')}
            className="hover:text-[#FF6B00] whitespace-nowrap cursor-pointer"
          >
            Operations
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('modules')}
            className="hover:text-[#FF6B00] whitespace-nowrap cursor-pointer"
          >
            Modules
          </button>
          <button
            type="button"
            onClick={onOpenStaffPortal}
            className="hover:text-[#FF6B00] whitespace-nowrap cursor-pointer"
          >
            Staff Login
          </button>
          <button
            type="button"
            onClick={onOpenDemoAuth}
            className="hover:text-[#FF6B00] whitespace-nowrap cursor-pointer"
          >
            Demo Auth
          </button>
        </nav>
      </header>

      {/* SECTION 1: Hero Split (60% Deep Forest Green Left / 40% Warm Architectural Grey Right) */}
      <section
        id="overview"
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={resetParallax}
        className="relative grid grid-cols-1 lg:grid-cols-12 min-h-[calc(100vh-72px)]"
      >
        {/* Left 60% (7 cols on 12-col grid) Deep Forest Green */}
        <div className="lg:col-span-7 relative bg-[#062323] px-6 sm:px-12 lg:px-16 py-16 lg:py-24 flex flex-col justify-center overflow-hidden">
          <ConcentricArcs
            corner="bottom-left"
            strokeColor="#D9DBDA"
            className="hidden sm:block absolute bottom-0 left-0 w-44 h-44 opacity-90"
          />

          <div className="relative z-10 max-w-2xl">
            <p className="text-xs sm:text-sm font-medium tracking-wide text-[#C7D0CE]">
              PES BANK · Commercial Main Branch
            </p>
            <p className="mt-4 text-2xl sm:text-3xl italic font-light text-white tracking-tight">
              Welcome To
            </p>
            <h1 className="font-display text-5xl sm:text-7xl font-extrabold text-[#FF6B00] leading-[0.98] tracking-tight mt-2 text-balance">
              Core Banking
              <br />
              Operations
            </h1>
            <p className="mt-6 text-xl sm:text-2xl font-medium text-white leading-snug max-w-xl">
              Institutional Financial Solutions For Everyday Banking
            </p>
            <p className="mt-4 text-sm sm:text-base text-[#C7D0CE] leading-relaxed max-w-lg">
              Unified commercial branch operations for Teller Cash Drawers, KYC Onboarding,
              NEFT/RTGS Maker-Checker controls, Lending, and End-of-Day reconciliation.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onLaunchCbs('BRANCH_MANAGER')}
                className="group inline-flex items-center gap-2.5 rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-sm font-bold px-6 py-3.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Launch Branch CBS</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                type="button"
                onClick={onOpenStaffPortal}
                className="inline-flex items-center gap-2 rounded-lg border border-[#C7D0CE]/45 bg-[#082726] hover:border-[#FF6B00] hover:text-[#FF6B00] text-white text-sm font-semibold px-6 py-3.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Lock className="w-4 h-4" />
                <span>Select Staff Role</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right 40% (5 cols on 12-col grid) Warm Architectural Grey with Overlapping U-Arch */}
        <div className="lg:col-span-5 relative bg-[#D9DBDA] px-6 sm:px-10 py-16 lg:py-20 flex items-center justify-center overflow-visible">
          <ConcentricArcs
            corner="top-right"
            strokeColor="#062323"
            className="hidden sm:block absolute top-0 right-0 w-40 h-40 z-30"
          />
          <div className="relative z-20 w-full lg:-ml-24">
            <HeroArchVisual parallax={parallax} />
          </div>
        </div>
      </section>

      {/* SECTION 2: About PES BANK CBS (Reversed Split: Warm Grey Left / Deep Forest Right) */}
      <section
        id="operations"
        className="relative grid grid-cols-1 lg:grid-cols-12 border-t border-[#19403E]"
      >
        {/* Left: Warm Architectural Grey with Rounded-Top Arch 3D Silver Vault */}
        <div className="lg:col-span-5 relative bg-[#D9DBDA] px-6 sm:px-10 py-16 lg:py-24 flex items-center justify-center overflow-hidden">
          <ConcentricArcs
            corner="bottom-left"
            strokeColor="#062323"
            className="hidden sm:block absolute bottom-0 left-0 w-44 h-44"
          />
          <div className="relative z-10 w-full">
            <AboutVaultVisual />
          </div>
        </div>

        {/* Right: Deep Forest Green with About PES BANK CBS */}
        <div className="lg:col-span-7 relative bg-[#062323] px-6 sm:px-12 lg:px-16 py-16 lg:py-24 flex flex-col justify-center overflow-hidden">
          <ConcentricArcs
            corner="top-right"
            strokeColor="#D9DBDA"
            className="hidden sm:block absolute top-0 right-0 w-44 h-44 opacity-90"
          />

          <div className="relative z-10 max-w-xl">
            <h2 className="font-display text-4xl sm:text-6xl font-extrabold text-[#FF6B00] leading-[1.03] tracking-tight text-balance">
              About PES BANK CBS
            </h2>
            <p className="mt-5 text-base sm:text-lg text-[#C7D0CE] leading-relaxed">
              PES BANK CBS delivers disciplined branch operations on a single shared double-entry
              ledger—empowering staff across cash counters, credit underwriting, and compliance.
            </p>

            <ul className="mt-8 space-y-3.5 text-base sm:text-lg font-medium text-white">
              {[
                'Branch Teller & Cash Management',
                'Customer Onboarding & KYC',
                'Interbank NEFT / RTGS / IMPS',
                'Maker-Checker Dual Control',
                'Loans, EMI & Fixed Deposits',
              ].map((item) => (
                <li key={item} className="flex items-center gap-3.5">
                  <SparkleIcon className="w-4 h-4 text-[#FF6B00] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* SECTION 3: Why Choose PES BANK CBS (Black Circle Cutout Left / Deep Forest Right) */}
      <section className="relative grid grid-cols-1 lg:grid-cols-12 border-t border-[#19403E]">
        {/* Left: Warm Grey Panel with High-Contrast Black Circular Cutout */}
        <div className="lg:col-span-5 relative bg-[#D9DBDA] px-6 sm:px-10 py-16 lg:py-24 flex items-center justify-center overflow-hidden">
          <ConcentricArcs
            corner="bottom-left"
            strokeColor="#062323"
            className="hidden sm:block absolute bottom-0 left-0 w-44 h-44"
          />
          <div className="relative z-10 w-full">
            <WhyChooseCircleVisual />
          </div>
        </div>

        {/* Right: Deep Forest Green with 4 Institutional Pillars */}
        <div className="lg:col-span-7 relative bg-[#062323] px-6 sm:px-12 lg:px-16 py-16 lg:py-24 flex flex-col justify-center overflow-hidden">
          <ConcentricArcs
            corner="top-right"
            strokeColor="#D9DBDA"
            className="hidden sm:block absolute top-0 right-0 w-44 h-44 opacity-90"
          />

          <div className="relative z-10 max-w-xl">
            <h2 className="font-display text-4xl sm:text-5xl font-extrabold text-[#FF6B00] leading-[1.05] tracking-tight text-balance">
              Why Choose
              <br />
              PES BANK CBS
            </h2>

            <div className="mt-8 space-y-6">
              {[
                {
                  title: 'Secure Transactions',
                  desc: 'Real-time overdraft protection, frozen-account enforcement, and double-entry ledger updates on every voucher.',
                },
                {
                  title: 'Maker-Checker Control',
                  desc: 'Transfers above ₹50,000 route automatically to the Branch Manager queue for verified dual sign-off.',
                },
                {
                  title: 'Flexible Credit Solutions',
                  desc: 'Instant EMI & amortization schedules, direct loan disbursement, and quarterly-compounded Fixed Deposits.',
                },
                {
                  title: 'Audit & EOD Ready',
                  desc: 'Immutable staff audit logs, CSV regulatory exports, and End-of-Day teller drawer & vault balancing.',
                },
              ].map((pillar) => (
                <div key={pillar.title} className="border-b border-[#1A4240] pb-4 last:border-b-0 last:pb-0">
                  <h3 className="font-display text-lg font-bold text-white">{pillar.title}</h3>
                  <p className="mt-1 text-sm text-[#C7D0CE] leading-relaxed">{pillar.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: Operational Roles & 6 Core Modules (Warm Grey Editorial Surface) */}
      <section id="modules" className="bg-[#E8EAE9] text-[#062323] px-6 sm:px-12 lg:px-16 py-20">
        <div className="max-w-[1280px] mx-auto space-y-16">
          {/* Instant Role Entry Strip */}
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#062323]/15 pb-6">
              <div>
                <p className="text-xs font-bold text-[#FF6B00] tracking-wide">
                  Role-Based Branch Terminal
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#062323] mt-1">
                  Enter Directly by Staff Desk
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenStaffPortal}
                className="inline-flex items-center gap-2 rounded-lg bg-[#062323] hover:bg-[#0B3433] text-white text-xs font-bold px-5 py-3 transition-colors cursor-pointer self-start md:self-auto"
              >
                <Lock className="w-3.5 h-3.5 text-[#FF6B00]" />
                <span>Open Staff Portal Login</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(
                [
                  [
                    'BRANCH_MANAGER',
                    'Branch Manager',
                    'EMP-1001 · Vikram Rao',
                    'Maker-Checker approvals above ₹50,000, overrides, and End-of-Day reconciliation.',
                  ],
                  [
                    'TELLER',
                    'Teller / Cashier',
                    'EMP-2042 · Ananya Iyer',
                    'Cash deposits, withdrawals, cheque clearing, cash drawer balancing, and receipts.',
                  ],
                  [
                    'LOAN_OFFICER',
                    'Loan Officer',
                    'EMP-3018 · Karthik Subramanian',
                    'Loan origination with live EMI schedules, disbursal, EMI collection, and FDs.',
                  ],
                  [
                    'COMPLIANCE_OFFICER',
                    'Compliance & KYC',
                    'EMP-4009 · Meera Deshmukh',
                    'Customer onboarding, PAN/KYC verification, freeze locks, and AML review.',
                  ],
                ] as Array<[StaffRole, string, string, string]>
              ).map(([role, title, meta, desc]) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => onLaunchCbs(role)}
                  className="cbs-card-3d text-left rounded-xl bg-white border border-[#062323]/12 p-5 hover:border-[#FF6B00] cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="font-mono-num text-[11px] font-semibold text-[#FF6B00]">
                      {meta}
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#062323] mt-1">{title}</h3>
                    <p className="mt-2 text-xs text-[#2B3635] leading-relaxed">{desc}</p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#062323]">
                    <span>Launch Desk</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#FF6B00]" />
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Six Integrated CBS Modules */}
          <div className="space-y-6">
            <div>
              <p className="text-xs font-bold text-[#FF6B00] tracking-wide">
                Complete Branch Workflow
              </p>
              <h2 className="font-display text-3xl font-extrabold text-[#062323] mt-1">
                Six Integrated CBS Modules
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                [
                  '01. Branch Operations Dashboard',
                  'Branch deposits, active loan portfolio, Cash-in-Vault, pending approvals, NPA ratio, and 6-day volume chart.',
                ],
                [
                  '02. Teller Counter & Cash Drawer',
                  'Live account lookup, cash deposit/withdrawal, cheque clearing, vault draw/drop, and printable vouchers.',
                ],
                [
                  '03. Customers & KYC Onboarding',
                  'Searchable Savings, Current, FD, and RD directory with + Open New Account and statement drawer.',
                ],
                [
                  '04. NEFT / RTGS & Maker-Checker',
                  'Interbank payment rails with IFSC validation and automated Manager approval queue above ₹50,000.',
                ],
                [
                  '05. Loans & Fixed Deposits',
                  'Live EMI calculator, 12-month amortization schedules, loan disbursal, EMI collection, and FD booking.',
                ],
                [
                  '06. Audit Trail & EOD Close',
                  'Immutable staff audit logs, CSV ledger exports, and End-of-Day cash drawer & vault reconciliation.',
                ],
              ].map(([title, body]) => (
                <div
                  key={title}
                  className="rounded-xl bg-[#062323] text-white p-5 border border-[#19403E]"
                >
                  <div className="flex items-center gap-2">
                    <SparkleIcon className="w-3.5 h-3.5 text-[#FF6B00] shrink-0" />
                    <h3 className="font-display text-sm font-bold text-white">{title}</h3>
                  </div>
                  <p className="mt-2.5 text-xs text-[#C7D0CE] leading-relaxed">{body}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Central Operations Desk Request Form */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start rounded-2xl bg-[#062323] text-white p-6 sm:p-10 border border-[#19403E]">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-bold text-[#FF6B00]">Central Operations Desk</p>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                Treasury & Branch Support
              </h3>
              <p className="text-sm text-[#C7D0CE] leading-relaxed">
                Log vault cash indents, clearing limit reviews, or staff terminal authorization
                tickets with central branch operations.
              </p>
              <div className="pt-2 space-y-1.5 text-xs font-mono-num text-[#C7D0CE]">
                <div>Branch Code 1042 · IFSC PESB0001042</div>
                <div>cbs-ops@pesbank.io · 1800-209-4480</div>
                <div>PES Financial Towers, Bengaluru 560085</div>
              </div>
            </div>

            <form onSubmit={handleContactSubmit} className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#C7D0CE] mb-1.5">
                    Officer Name
                  </label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Vikram Rao"
                    className="w-full rounded-lg bg-[#082726] border border-[#245350] px-3.5 py-2.5 text-sm text-white placeholder:text-[#8FA09D] focus:outline-none focus:border-[#FF6B00]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#C7D0CE] mb-1.5">
                    Staff Email
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="vikram.rao@pesbank.io"
                    className="w-full rounded-lg bg-[#082726] border border-[#245350] px-3.5 py-2.5 text-sm text-white placeholder:text-[#8FA09D] focus:outline-none focus:border-[#FF6B00]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#C7D0CE] mb-1.5">
                  Operations Request
                </label>
                <textarea
                  rows={3}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="Vault cash indent, clearing settlement query, or role authorization..."
                  className="w-full rounded-lg bg-[#082726] border border-[#245350] px-3.5 py-2.5 text-sm text-white placeholder:text-[#8FA09D] focus:outline-none focus:border-[#FF6B00]"
                />
              </div>

              {contactError && <p className="text-xs font-semibold text-red-400">{contactError}</p>}

              {contactSubmitted && (
                <div className="flex items-center gap-2 text-xs font-semibold text-[#FF6B00]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Ticket logged with PES BANK Central Operations Desk.</span>
                </div>
              )}

              <button
                type="submit"
                className="rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-sm font-bold px-6 py-2.5 transition-colors cursor-pointer"
              >
                Log Operations Request
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Quiet Editorial Footer */}
      <footer className="bg-[#062323] border-t border-[#19403E] px-6 lg:px-12 py-6">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-[#C7D0CE]">
          <div className="flex items-center gap-2.5 font-display font-bold text-white">
            <BrandLogo sizeClass="w-6 h-6" />
            <span>PES BANK — Core Bank Management System</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono-num">
            <span className="text-[#FF6B00]">cbs.pesbank.io</span>
            <span aria-hidden="true">·</span>
            <span>Branch Code 1042</span>
            <span aria-hidden="true">·</span>
            <span>IFSC PESB0001042</span>
            <span aria-hidden="true">·</span>
            <span>{formattedDate}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
