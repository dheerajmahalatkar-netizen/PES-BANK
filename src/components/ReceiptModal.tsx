import React, { useState } from 'react';
import { Check, Copy, Printer, X } from 'lucide-react';
import { BRANCH_IFSC, BRANCH_NAME, formatDateTime, formatInr } from '../lib/cbsEngine';
import { ReceiptData } from '../lib/cbsTypes';
import { BrandLogo, SparkleIcon } from './EditorialMotifs';

interface ReceiptModalProps {
  receipt: ReceiptData | null;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ receipt, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!receipt) return null;

  const formattedReceiptText = [
    '==========================================',
    '           PES BANK — BRANCH CBS          ',
    `   ${BRANCH_NAME} (${BRANCH_IFSC})`,
    '==========================================',
    `Receipt Type   : ${receipt.title}`,
    `Reference ID   : ${receipt.refId}`,
    `Timestamp      : ${formatDateTime(receipt.timestamp)}`,
    `Channel        : ${receipt.channel}`,
    `Status         : ${receipt.status}`,
    `Customer       : ${receipt.customerName}`,
    `Account No.    : ${receipt.accountNumber}`,
    receipt.counterparty ? `Counterparty   : ${receipt.counterparty}` : '',
    receipt.counterpartyIfsc ? `CP IFSC        : ${receipt.counterpartyIfsc}` : '',
    `Entry Type     : ${receipt.type}`,
    `Amount         : ${formatInr(receipt.amount)}`,
    `Updated Bal    : ${formatInr(receipt.balanceAfter)}`,
    `Purpose        : ${receipt.purpose}`,
    `Teller / Maker : ${receipt.makerName} (${receipt.tellerId})`,
    '==========================================',
  ]
    .filter(Boolean)
    .join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedReceiptText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#062323]/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cbs-receipt-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-[#062323]/15 p-6 shadow-2xl text-[#062323]">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#062323]/12">
          <div className="flex items-start gap-3">
            <BrandLogo sizeClass="w-9 h-9" />
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#FF6B00]">
                <SparkleIcon className="w-3.5 h-3.5 text-[#FF6B00]" />
                <span>Official Transaction Receipt</span>
              </div>
              <h3 id="cbs-receipt-title" className="font-display text-lg font-extrabold text-[#062323] mt-0.5">
                {receipt.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt modal"
            className="w-8 h-8 rounded-lg bg-[#E8EAE9] hover:bg-[#062323] text-[#062323] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 rounded-xl bg-[#E8EAE9] border border-[#062323]/12 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#2B3635]">Reference ID</span>
            <span className="font-mono-num font-bold text-[#FF6B00]">{receipt.refId}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#2B3635]">Timestamp</span>
            <span className="font-mono-num text-[#062323]">{formatDateTime(receipt.timestamp)}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#2B3635]">Customer Name</span>
            <span className="font-semibold text-[#062323] text-right">{receipt.customerName}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#2B3635]">Account Number</span>
            <span className="font-mono-num font-semibold text-[#062323]">{receipt.accountNumber}</span>
          </div>
          {receipt.counterparty && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#2B3635]">Counterparty</span>
              <span className="text-[#062323] text-right">{receipt.counterparty}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#2B3635]">Channel / Status</span>
            <span className="font-mono-num text-[#062323]">
              {receipt.channel} · {receipt.status}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#062323]/12">
            <span className="text-[#2B3635]">Transaction Amount</span>
            <span
              className={`font-mono-num text-base font-bold ${
                receipt.type === 'CREDIT' ? 'text-[#0E6F4E]' : 'text-[#062323]'
              }`}
            >
              {receipt.type === 'CREDIT' ? '+' : '-'}
              {formatInr(receipt.amount)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#2B3635]">Updated Balance</span>
            <span className="font-mono-num font-bold text-[#062323]">
              {formatInr(receipt.balanceAfter)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#2B3635]">Authorized Teller / Maker</span>
            <span className="font-mono-num text-[#2B3635]">
              {receipt.makerName} · {receipt.tellerId}
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#062323]/25 bg-[#E8EAE9] hover:bg-[#062323] hover:text-white text-[#062323] text-xs font-semibold px-4 py-2 cursor-pointer transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied Receipt' : 'Copy Receipt'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF6B00] hover:bg-[#E05E00] text-white text-xs font-bold px-4 py-2 cursor-pointer transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Receipt</span>
          </button>
        </div>
      </div>
    </div>
  );
};
