import React, { useState } from 'react';
import { DailyVolumePoint, formatCompactInr, formatInr } from '../lib/cbsEngine';
import { CustomerAccount } from '../lib/cbsTypes';

interface BranchVolumeChartProps {
  series: DailyVolumePoint[];
}

export const BranchVolumeChart: React.FC<BranchVolumeChartProps> = ({ series }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 660;
  const height = 220;
  const padL = 62;
  const padR = 14;
  const padT = 16;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxVal = Math.max(
    100000,
    ...series.flatMap((d) => [d.deposits, d.withdrawals, d.clearing])
  );
  const niceMax = Math.ceil(maxVal / 100000) * 100000;

  const groupW = plotW / Math.max(1, series.length);
  const barW = Math.min(14, (groupW - 18) / 3);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * niceMax);

  const activePoint = hoverIdx !== null ? series[hoverIdx] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-5 text-xs text-[#2B3635] font-medium">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#062323]" />
          <span>Deposits & FD</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#FF6B00]" />
          <span>Withdrawals & EMI</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#0E6F4E]" />
          <span>NEFT / RTGS / Clearing</span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-56 overflow-visible select-none"
        onMouseLeave={() => setHoverIdx(null)}
      >
        {yTicks.map((val, idx) => {
          const y = padT + (1 - val / niceMax) * plotH;
          return (
            <g key={idx}>
              <line
                x1={padL}
                x2={width - padR}
                y1={y}
                y2={y}
                stroke="rgba(6, 35, 35, 0.1)"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-[#2B3635] text-[10px] font-mono-num"
              >
                {val === 0 ? '₹0' : formatCompactInr(val).replace(' ', '')}
              </text>
            </g>
          );
        })}

        {series.map((pt, i) => {
          const cx = padL + i * groupW + groupW / 2;
          const baseY = padT + plotH;
          const hDep = (pt.deposits / niceMax) * plotH;
          const hWdl = (pt.withdrawals / niceMax) * plotH;
          const hClr = (pt.clearing / niceMax) * plotH;

          return (
            <g
              key={pt.dateLabel}
              onMouseEnter={() => setHoverIdx(i)}
              className="cursor-pointer"
            >
              <rect
                x={padL + i * groupW + 2}
                y={padT}
                width={Math.max(10, groupW - 4)}
                height={plotH}
                rx="6"
                fill={hoverIdx === i ? 'rgba(6, 35, 35, 0.05)' : 'transparent'}
              />
              <rect
                x={cx - barW * 1.65}
                y={baseY - Math.max(2, hDep)}
                width={barW}
                height={Math.max(2, hDep)}
                rx="2"
                fill="#062323"
              />
              <rect
                x={cx - barW * 0.45}
                y={baseY - Math.max(2, hWdl)}
                width={barW}
                height={Math.max(2, hWdl)}
                rx="2"
                fill="#FF6B00"
              />
              <rect
                x={cx + barW * 0.75}
                y={baseY - Math.max(2, hClr)}
                width={barW}
                height={Math.max(2, hClr)}
                rx="2"
                fill="#0E6F4E"
              />
              <text
                x={cx}
                y={height - 8}
                textAnchor="middle"
                className="fill-[#062323] text-[10px] font-mono-num font-semibold"
              >
                {pt.dateLabel}
              </text>
            </g>
          );
        })}
      </svg>

      {activePoint ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs border-t border-[#062323]/12 pt-2.5">
          <span className="font-bold text-[#062323] font-mono-num">{activePoint.dateLabel}</span>
          <div className="flex flex-wrap items-center gap-4 font-mono-num font-semibold">
            <span className="text-[#062323]">Deposits: {formatInr(activePoint.deposits)}</span>
            <span className="text-[#FF6B00]">Withdrawals: {formatInr(activePoint.withdrawals)}</span>
            <span className="text-[#0E6F4E]">Clearing: {formatInr(activePoint.clearing)}</span>
          </div>
        </div>
      ) : (
        <div className="text-[11px] text-[#2B3635] border-t border-[#062323]/12 pt-2.5">
          Hover over any business day column to inspect Deposits, Withdrawals, and NEFT/RTGS
          Clearing totals.
        </div>
      )}
    </div>
  );
};

export const DepositCompositionCard: React.FC<{ accounts: CustomerAccount[] }> = ({
  accounts,
}) => {
  const buckets: Array<{ key: CustomerAccount['accountType']; label: string; color: string }> = [
    { key: 'CURRENT', label: 'Current / Corporate', color: '#062323' },
    { key: 'FD', label: 'Fixed Deposits', color: '#FF6B00' },
    { key: 'SAVINGS', label: 'Savings CASA', color: '#0E6F4E' },
    { key: 'RD', label: 'Recurring Deposits', color: '#4B5E5B' },
  ];

  const total = accounts.reduce((s, a) => s + a.balance, 0);

  return (
    <div className="space-y-3.5">
      {buckets.map((b) => {
        const sum = accounts
          .filter((a) => a.accountType === b.key)
          .reduce((s, a) => s + a.balance, 0);
        const pct = total > 0 ? (sum / total) * 100 : 0;
        return (
          <div key={b.key} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: b.color }}
                />
                <span className="text-[#062323] font-semibold truncate">{b.label}</span>
              </div>
              <div className="flex items-center gap-2 font-mono-num shrink-0">
                <span className="text-[#2B3635]">{pct.toFixed(1)}%</span>
                <span className="font-bold text-[#062323]">{formatCompactInr(sum)}</span>
              </div>
            </div>
            <div className="h-2 w-full rounded-full bg-[#D9DBDA] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.max(3, pct)}%`, backgroundColor: b.color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
