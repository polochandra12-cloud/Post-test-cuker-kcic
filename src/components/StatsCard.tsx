import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from 'lucide-react';

export type StatsCardTone = 'blue' | 'green' | 'red' | 'purple' | 'cyan';
export type StatsCardGlyph = 'bars' | 'gauge' | 'dots' | 'ratio' | 'icon';

export interface StatsCardProps {
  title: string;
  value: string | number;
  change?: string | number;
  changeLabel?: string;
  subtitle?: string;
  icon: LucideIcon;
  accentTone?: StatsCardTone;
  trendDirection?: 'up' | 'down' | 'neutral';
  gradient?: string;
  glyph?: StatsCardGlyph;
  glyphRatio?: number;
  onAction?: () => void;
  actionLabel?: string;
  className?: string;
}

const TONE_MAP: Record<
  StatsCardTone,
  {
    changeColor: string;
    primaryFill: string;
    secondaryFill: string;
  }
> = {
  blue: {
    changeColor: 'text-[#6366F1] dark:text-[#A5B4FC]',
    primaryFill: '#818CF8',
    secondaryFill: '#A7F3D0',
  },
  green: {
    changeColor: 'text-[#16A34A] dark:text-[#4ADE80]',
    primaryFill: '#EA580C',
    secondaryFill: '#FDE68A',
  },
  red: {
    changeColor: 'text-[#C2410C] dark:text-[#FB923C]',
    primaryFill: '#EA580C',
    secondaryFill: '#FDBA74',
  },
  purple: {
    changeColor: 'text-[#16A34A] dark:text-[#4ADE80]',
    primaryFill: '#EA580C',
    secondaryFill: '#E5E4DE',
  },
  cyan: {
    changeColor: 'text-[#0891B2] dark:text-[#22D3EE]',
    primaryFill: '#22D3EE',
    secondaryFill: '#A5B4FC',
  },
};

const MiniGlyphSvg: React.FC<{
  glyph: StatsCardGlyph;
  ratio: number;
  tone: (typeof TONE_MAP)[StatsCardTone];
  Icon: LucideIcon;
}> = ({ glyph, ratio, tone, Icon }) => {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(ratio) ? ratio : 0));

  if (glyph === 'bars') {
    return (
      <svg
        width="62"
        height="52"
        viewBox="0 0 62 52"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="4" y="6" width="24" height="42" rx="7" fill="#A5B4FC" fillOpacity="0.88" />
        <rect x="33" y="20" width="24" height="28" rx="7" fill="#86EFAC" fillOpacity="0.92" />
      </svg>
    );
  }

  if (glyph === 'gauge') {
    const r = 24;
    const circ = Math.PI * r;
    const filled = (clamped / 100) * circ;
    return (
      <svg
        width="68"
        height="50"
        viewBox="0 0 68 50"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M 10 40 A 24 24 0 0 1 58 40"
          stroke="currentColor"
          strokeOpacity="0.12"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M 10 40 A 24 24 0 0 1 58 40"
          stroke="#FBBF24"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circ}`}
        />
        <text
          x="34"
          y="42"
          textAnchor="middle"
          fontSize="9"
          fontWeight="700"
          fill="currentColor"
          opacity="0.72"
        >
          {Math.round(clamped)}%
        </text>
      </svg>
    );
  }

  if (glyph === 'dots') {
    const totalDots = 20;
    const activeDots = Math.max(
      clamped > 0 ? 1 : 0,
      Math.round((clamped / 100) * totalDots)
    );
    return (
      <svg
        width="62"
        height="48"
        viewBox="0 0 62 48"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        {Array.from({ length: totalDots }, (_, idx) => {
          const col = idx % 5;
          const row = Math.floor(idx / 5);
          const cx = 7 + col * 12;
          const cy = 7 + row * 11;
          const highlighted = idx >= totalDots - activeDots;
          return (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r="3.2"
              fill={highlighted ? '#EA580C' : '#CBD5E1'}
              fillOpacity={highlighted ? 0.92 : 0.65}
            />
          );
        })}
      </svg>
    );
  }

  if (glyph === 'ratio') {
    return (
      <svg
        width="68"
        height="52"
        viewBox="0 0 68 52"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="4" y="14" width="32" height="32" rx="8" fill="#EA580C" />
        <rect x="38" y="24" width="26" height="22" rx="7" fill="#FDBA74" fillOpacity="0.55" />
        <text
          x="51"
          y="18"
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fill="currentColor"
          opacity="0.82"
        >
          {Math.round(clamped)}%
        </text>
      </svg>
    );
  }

  return (
    <div
      className="w-11 h-11 rounded-2xl border border-[var(--kcic-border)] bg-[var(--kcic-card-2)] flex items-center justify-center shrink-0 text-[#18181B] dark:text-[#F4F4F5]"
      style={{ borderColor: `${tone.primaryFill}33` }}
    >
      <Icon className="w-5 h-5" aria-hidden="true" />
    </div>
  );
};

export const StatsCard: React.FC<StatsCardProps> = ({
  title,
  value,
  change,
  changeLabel,
  subtitle,
  icon: Icon,
  accentTone = 'blue',
  trendDirection = 'up',
  glyph = 'icon',
  glyphRatio = 65,
  onAction,
  actionLabel,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const hasChange = change !== undefined && change !== null && change !== '';
  const tone = TONE_MAP[accentTone];

  return (
    <motion.div
      whileHover={prefersReducedMotion ? undefined : { y: -2 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className={`worktail-card relative overflow-hidden p-5 flex flex-col justify-between min-h-[146px] ${className}`.trim()}
    >
      {/* Top Row: Clean Title + Diagonal Action Arrow */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-[13px] font-bold text-[#18181B] dark:text-[#F4F4F5] truncate">
          {title}
        </h2>

        {onAction ? (
          <button
            type="button"
            onClick={onAction}
            aria-label={actionLabel || `Buka detail ${title}`}
            title={actionLabel || `Lihat detail ${title}`}
            className="w-7 h-7 rounded-full border border-[var(--kcic-border)] bg-white dark:bg-[#22252C] hover:border-[var(--kcic-border-strong)] hover:bg-[#18181B] hover:text-white dark:hover:bg-[#F4F3EE] dark:hover:text-[#18181B] text-[#52525B] dark:text-[#A1A1AA] flex items-center justify-center transition-colors shrink-0"
          >
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        ) : (
          <span
            aria-hidden="true"
            className="w-7 h-7 rounded-full border border-[var(--kcic-border)] bg-[var(--kcic-card-2)] text-[#52525B] dark:text-[#A1A1AA] flex items-center justify-center shrink-0"
          >
            <Icon className="w-3.5 h-3.5" />
          </span>
        )}
      </div>

      {/* Bottom Row: Big Metric + Subcaption on Left, Worktail Micro-Glyph on Right */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-2xl sm:text-[32px] leading-none font-extrabold text-[#18181B] dark:text-[#F4F4F5] font-mono-nums tracking-tight">
            {value}
          </p>

          {hasChange ? (
            <p
              className={`flex items-center gap-1 text-[11px] font-bold font-mono-nums mt-2.5 ${tone.changeColor}`}
            >
              {trendDirection === 'down' ? (
                <ArrowDownRight size={14} className="shrink-0" aria-hidden="true" />
              ) : (
                <ArrowUpRight size={14} className="shrink-0" aria-hidden="true" />
              )}
              <span>{change}%</span>
              {changeLabel && (
                <span className="text-[var(--kcic-text-secondary)] font-semibold ml-0.5 truncate">
                  {changeLabel}
                </span>
              )}
            </p>
          ) : subtitle ? (
            <p className="text-[11px] font-semibold text-[var(--kcic-text-secondary)] font-mono-nums mt-2.5 truncate">
              {subtitle}
            </p>
          ) : null}
        </div>

        <MiniGlyphSvg glyph={glyph} ratio={glyphRatio} tone={tone} Icon={Icon} />
      </div>
    </motion.div>
  );
};
