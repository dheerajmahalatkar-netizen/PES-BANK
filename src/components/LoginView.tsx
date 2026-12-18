import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, KeyRound, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { BRANCH_IFSC, BRANCH_NAME, STAFF_PROFILES } from '../lib/cbsEngine';
import { StaffRole } from '../lib/cbsTypes';
import { BrandLogo, ConcentricArcs, SparkleIcon } from './EditorialMotifs';

interface LoginViewProps {
  onLoginSuccess: (role: StaffRole) => void;
  onBackToLanding: () => void;
  onOpenDemoAuth: () => void;
}

const ROLE_ORDER: StaffRole[] = [
  'BRANCH_MANAGER',
  'TELLER',
  'LOAN_OFFICER',
  'COMPLIANCE_OFFICER',
];

export const LoginView: React.FC<LoginViewProps> = ({
  onLoginSuccess,
  onBackToLanding,
  onOpenDemoAuth,
}) => {
  const [selectedRole, setSelectedRole] = useState<StaffRole>('BRANCH_MANAGER');
  const [employeeId, setEmployeeId] = useState(STAFF_PROFILES.BRANCH_MANAGER.employeeId);
  const [passcode, setPasscode] = useState('PESB@2026');
  const [error, setError] = useState('');

  const activeProfile = STAFF_PROFILES[selectedRole];

  const handleSelectRole = (role: StaffRole) => {
    setSelectedRole(role);
    setEmployeeId(STAFF_PROFILES[role].employeeId);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!employeeId.trim()) {
      setError('Enter your Employee ID (e.g. EMP-1001).');
      return;
    }
    if (passcode.trim().length < 4) {
      setError('Enter a valid staff terminal passcode (min 4 characters).');
      return;
    }
    onLoginSuccess(selectedRole);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#062323] text-white">
      {/* Left Branch Terminal Panel (Deep Forest Green) */}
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

          <div className="mt-10 flex items-center gap-3">
            <BrandLogo sizeClass="w-10 h-10" />
            <span className="font-display text-2xl font-extrabold tracking-tight text-white">
              PES BANK CBS
            </span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#FF6B00] mt-4 leading-tight text-balance">
            Branch Staff Operations & Maker-Checker Gateway
          </h1>

          <div className="mt-8 rounded-xl bg-[#082726] border border-[#1E4745] p-5 space-y-3">
            <div className="text-xs font-bold text-[#FF6B00]">Branch Terminal Details</div>
            <div className="flex items-center justify-between text-xs gap-4">
              <span className="text-[#C7D0CE]">Branch</span>
              <span className="font-semibold text-white text-right">{BRANCH_NAME}</span>
            </div>
            <div className="flex items-center justify-between text-xs gap-4">
              <span className="text-[#C7D0CE]">IFSC Code</span>
              <span className="font-mono-num font-semibold text-white">{BRANCH_IFSC}</span>
            </div>
            <div className="flex items-center justify-between text-xs gap-4">
              <span className="text-[#C7D0CE]">Maker-Checker Limit</span>
              <span className="font-mono-num font-semibold text-[#FF6B00]">₹50,000.00</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-8 rounded-xl bg-[#082726] border border-[#1E4745] p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#FF6B00]">
            <ShieldCheck className="w-4 h-4" />
            <span>Active Role Permissions</span>
          </div>
          <p className="mt-2 text-xs text-[#C7D0CE] leading-relaxed">
            <span className="font-semibold text-white">{activeProfile.label}</span> (
            <span className="font-mono-num text-[#FF6B00]">{activeProfile.staffName}</span>):{' '}
            {activeProfile.permissionsSummary}.
          </p>
        </div>
      </div>

      {/* Right Staff Role Sign-In Panel (Warm Architectural Grey) */}
      <div className="lg:col-span-7 relative bg-[#D9DBDA] text-[#062323] flex items-center justify-center p-6 sm:p-12 overflow-hidden">
        <ConcentricArcs
          corner="top-right"
          strokeColor="#062323"
          className="hidden sm:block absolute top-0 right-0 w-40 h-40 opacity-20"
        />

        <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white border border-[#062323]/12 p-8 shadow-[0_24px_48px_rgba(6,35,35,0.14)]">
          <div className="flex items-center gap-2 text-xs font-bold text-[#FF6B00]">
            <SparkleIcon className="w-3.5 h-3.5 text-[#FF6B00]" />
            <span>Core Banking Terminal</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-[#062323] mt-1">
            Staff Terminal Sign In
          </h2>
          <p className="mt-1 text-xs text-[#2B3635]">
            Choose an operational desk role to launch the Core Bank Management System. You can
            switch roles anytime from the workspace header.
          </p>

          <div className="mt-5">
            <label className="block text-xs font-bold text-[#062323] mb-2">
              Select Operational Role
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ROLE_ORDER.map((role) => {
                const profile = STAFF_PROFILES[role];
                const active = selectedRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => handleSelectRole(role)}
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
                      {profile.staffName}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#062323] mb-1">
                  Employee ID
                </label>
                <input
                  type="text"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3.5 py-2.5 text-sm text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#062323] mb-1">
                  Terminal Passcode
                </label>
                <input
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  className="w-full rounded-lg bg-[#E8EAE9] border border-[#062323]/20 px-3.5 py-2.5 text-sm text-[#062323] font-mono-num focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs font-semibold text-[#B91C1C]" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-sm font-bold py-3 px-4 transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>Authorize & Enter Branch CBS</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-[#062323]/12 space-y-2.5">
            <button
              type="button"
              onClick={() => onLoginSuccess(selectedRole)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#062323]/25 bg-[#E8EAE9] hover:bg-[#062323] hover:text-white text-[#062323] text-xs font-bold py-2.5 px-4 transition-colors cursor-pointer"
            >
              <UserCheck className="w-4 h-4 text-[#FF6B00]" />
              <span>Instant Staff Sign-In as {activeProfile.label}</span>
            </button>
            <button
              type="button"
              onClick={onOpenDemoAuth}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#FF6B00]/50 bg-white hover:bg-[#FF6B00]/10 text-[#062323] text-xs font-bold py-2.5 px-4 transition-colors cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-[#FF6B00]" />
              <span>Open Demo Authorization Page</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
