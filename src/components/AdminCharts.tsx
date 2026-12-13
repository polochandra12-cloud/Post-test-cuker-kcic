import React from 'react';
import { Award, BarChart3, CheckCircle2, PieChart as PieChartIcon, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardAnalytics, DivisionStats } from '../types.ts';
import { GlassyNavTabs } from './GlassyNavTabs.tsx';
import { useTheme } from './ThemeContext.tsx';

function getChartThemeTokens(isDark: boolean) {
  return {
    gridStroke: isDark ? 'rgba(255,255,255,0.08)' : '#E5E4DE',
    axisStroke: isDark ? 'rgba(255,255,255,0.12)' : '#D4D3CB',
    tickPrimary: isDark ? '#F4F4F5' : '#18181B',
    tickSecondary: isDark ? '#A1A1AA' : '#6B7280',
    primaryBar: isDark ? '#818CF8' : '#6366F1',
    coralBar: isDark ? '#FB923C' : '#EA580C',
    mintBar: isDark ? '#4ADE80' : '#16A34A',
    purpleColor: isDark ? '#A5B4FC' : '#6366F1',
    navyBar: isDark ? '#F4F3EE' : '#18181B',
    redColor: isDark ? '#F87171' : '#E10600',
    greenColor: isDark ? '#4ADE80' : '#16A34A',
    trackFill: isDark ? '#22252C' : '#EAE8E0',
    tooltipStyle: {
      borderRadius: '14px',
      border: `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#E5E4DE'}`,
      backgroundColor: isDark ? '#1A1C21' : '#FFFFFF',
      color: isDark ? '#F4F4F5' : '#18181B',
      boxShadow: isDark
        ? '0 10px 25px -5px rgba(0, 0, 0, 0.55)'
        : '0 10px 25px -5px rgba(24, 24, 27, 0.1)',
      fontSize: '12px',
      fontWeight: 600,
    },
  };
}

/**
 * Worktail Middle-Left Card: Attendance-Rate style pill bars with diagonal hatched tracks
 * and highlighted coral peak bar + dark charcoal floating badge.
 */
interface WorktailCategoryRateProps {
  categoryAverages: DashboardAnalytics['categoryAverages'];
  selectedDivision: string;
  onSelectDivision: (div: string) => void;
}

export const WorktailCategoryRateCard: React.FC<WorktailCategoryRateProps> = ({
  categoryAverages,
  selectedDivision,
  onSelectDivision,
}) => {
  const shortLabel = (cat: string) => {
    if (cat === 'Pengetahuan KAI Services & KCIC') return 'KAI & KCIC';
    if (cat === 'Basic Cleaning') return 'Cleaning';
    return cat;
  };

  const items = categoryAverages.map((item) => ({
    name: shortLabel(item.category),
    fullName: item.category,
    value: Math.max(0, Math.min(100, Number(item.average.toFixed(1)))),
  }));

  const maxVal = items.reduce((m, it) => (it.value > m ? it.value : m), 0);
  const peakIndex = items.findIndex((it) => it.value === maxVal && maxVal > 0);

  return (
    <div className="worktail-card p-5 sm:p-6 flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base font-extrabold text-[#18181B] dark:text-[#F4F4F5] tracking-tight">
            Rata-rata Nilai per Kategori
          </h2>
          <p className="text-xs text-[var(--kcic-text-secondary)] mt-0.5 font-medium">
            Capaian skor harian peserta per materi evaluasi
          </p>
        </div>

        <select
          aria-label="Filter divisi grafik kategori"
          value={selectedDivision}
          onChange={(e) => onSelectDivision(e.target.value)}
          className="px-3 py-1.5 rounded-full border border-[var(--kcic-border)] bg-white dark:bg-[#22252C] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
        >
          <option value="Semua">Semua Divisi</option>
          <option value="Regular">Divisi Regular</option>
          <option value="Salonisasi">Divisi Salonisasi</option>
          <option value="Boggie">Divisi Boggie</option>
        </select>
      </div>

      {/* Worktail Hatched Capsule Bar Chart */}
      <div className="flex items-stretch gap-3 pt-4">
        {/* Y-Axis Scale */}
        <div className="flex flex-col justify-between text-[11px] font-semibold text-[var(--kcic-text-secondary)] font-mono-nums pb-7 select-none">
          <span>100%</span>
          <span>75%</span>
          <span>50%</span>
          <span>25%</span>
          <span>0%</span>
        </div>

        {/* Columns */}
        <div className="flex-1 grid grid-cols-4 gap-3 sm:gap-5 items-end">
          {items.map((item, idx) => {
            const isPeak = idx === peakIndex;
            const heightPct = Math.max(item.value > 0 ? 12 : 4, item.value);

            return (
              <div key={item.fullName} className="flex flex-col items-center gap-2.5 min-w-0">
                <div
                  className="relative w-full max-w-[52px] h-48 rounded-2xl worktail-bar-hatch border border-[var(--kcic-border)] overflow-visible flex items-end p-1"
                  title={`${item.fullName}: ${item.value.toFixed(1)}%`}
                >
                  <div
                    className={`relative w-full rounded-xl transition-all duration-500 ${
                      isPeak
                        ? 'bg-[#EA580C] dark:bg-[#FB923C] shadow-[0_8px_20px_-6px_rgba(234,88,12,0.5)]'
                        : 'bg-[#BBF7D0] dark:bg-emerald-500/35'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  >
                    <span
                      className={`absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-extrabold font-mono-nums whitespace-nowrap shadow-xs ${
                        isPeak
                          ? 'bg-[#18181B] text-white dark:bg-[#F4F3EE] dark:text-[#18181B]'
                          : 'bg-white/95 dark:bg-[#1A1C21] text-[#18181B] dark:text-[#F4F4F5] border border-[var(--kcic-border)]'
                      }`}
                    >
                      {item.value.toFixed(0)}%
                    </span>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-[var(--kcic-text-secondary)] truncate max-w-full">
                  {item.name}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/**
 * Worktail Middle-Right Card: Workforce Summary smooth coral spline area chart
 * mapped to real division & section averages (zero dummy figures).
 */
interface WorktailSummaryTrendProps {
  analytics: DashboardAnalytics;
  selectedDivision: string;
  onSelectDivision: (div: string) => void;
}

export const WorktailSummaryTrendCard: React.FC<WorktailSummaryTrendProps> = ({
  analytics,
  selectedDivision,
  onSelectDivision,
}) => {
  const { resolvedTheme } = useTheme();
  const ct = getChartThemeTokens(resolvedTheme === 'dark');

  const divisions = [
    { key: 'Semua', label: 'Semua' },
    { key: 'Regular', label: 'Regular' },
    { key: 'Salonisasi', label: 'Salonisasi' },
    { key: 'Boggie', label: 'Boggie' },
  ];

  const trendPoints = [
    ...analytics.categoryAverages.map((c) => ({
      name:
        c.category === 'Pengetahuan KAI Services & KCIC'
          ? 'KAI/KCIC'
          : c.category === 'Basic Cleaning'
          ? 'Cleaning'
          : c.category,
      nilai: Number(c.average.toFixed(1)),
    })),
    {
      name: 'Rata-rata',
      nilai: Number(analytics.rataRataAkhir.toFixed(1)),
    },
    {
      name: 'Kelulusan',
      nilai: Number(analytics.persentaseKelulusan.toFixed(1)),
    },
  ];

  const peakVal = trendPoints.reduce((max, p) => (p.nilai > max ? p.nilai : max), 0);

  return (
    <div className="worktail-card p-5 sm:p-6 flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-extrabold text-[#18181B] dark:text-[#F4F4F5] tracking-tight">
              Ringkasan Performa Evaluasi
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-[#EA580C]/12 text-[#C2410C] dark:text-[#FB923C] text-[11px] font-extrabold font-mono-nums">
              {analytics.rataRataAkhir.toFixed(1)}%
            </span>
          </div>
          <p className="text-xs text-[var(--kcic-text-secondary)] mt-0.5 font-medium">
            Tren skor kategori, rata-rata gabungan, dan kelulusan
          </p>
        </div>

        <GlassyNavTabs
          ariaLabel="Filter divisi ringkasan performa"
          variant="worktail"
          selectionMode="toggle"
          size="xs"
          layoutId="worktail-summary-division-tabs"
          activeId={selectedDivision}
          onChange={onSelectDivision}
          items={divisions.map((d) => ({
            id: d.key,
            label: d.label,
          }))}
        />
      </div>

      <div className="w-full h-56 mt-auto">
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={0}
          minHeight={0}
          initialDimension={{ width: 460, height: 224 }}
        >
          <AreaChart data={trendPoints} margin={{ top: 18, right: 16, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="worktailCoralArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={ct.coralBar} stopOpacity={0.28} />
                <stop offset="100%" stopColor={ct.coralBar} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke={ct.gridStroke} />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11, fill: ct.tickSecondary, fontWeight: 600 }}
              axisLine={{ stroke: ct.axisStroke, strokeWidth: 1 }}
              tickLine={false}
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fontSize: 11, fill: ct.tickSecondary, fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(value) => [`${value ?? 0}%`, 'Skor']}
              contentStyle={ct.tooltipStyle}
              itemStyle={{ color: ct.tickPrimary }}
            />
            <Area
              type="monotone"
              dataKey="nilai"
              stroke={ct.coralBar}
              strokeWidth={2.5}
              fill="url(#worktailCoralArea)"
              dot={(props) => {
                const { cx, cy, value } = props;
                if (typeof cx !== 'number' || typeof cy !== 'number') return <g />;
                const isPeak = value === peakVal && peakVal > 0;
                return (
                  <g key={`dot-${cx}-${cy}`}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isPeak ? 5.5 : 3.5}
                      fill={isPeak ? ct.coralBar : '#FFFFFF'}
                      stroke={ct.coralBar}
                      strokeWidth={2}
                    />
                  </g>
                );
              }}
              activeDot={{ r: 6, fill: ct.coralBar, stroke: '#FFFFFF', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

interface DonutProps {
  lulus: number;
  tidakLulus: number;
  total: number;
  passRate: number;
  selectedDivision: string;
  onSelectDivision: (div: string) => void;
}

export const PassFailDonutCard: React.FC<DonutProps> = ({
  lulus,
  tidakLulus,
  total,
  passRate,
  selectedDivision,
  onSelectDivision,
}) => {
  const { resolvedTheme } = useTheme();
  const ct = getChartThemeTokens(resolvedTheme === 'dark');

  const divisions = [
    { key: 'Semua', label: 'Semua Divisi' },
    { key: 'Regular', label: 'Regular' },
    { key: 'Salonisasi', label: 'Salonisasi' },
    { key: 'Boggie', label: 'Boggie' },
  ];

  const chartData = [
    { name: 'Lulus (> 85%)', value: lulus, color: '#16A34A' },
    { name: 'Tidak Lulus (<= 85%)', value: tidakLulus, color: '#EA580C' },
  ];

  return (
    <div className="worktail-card p-5 flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#EA580C]" />
          <h2 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
            Grafik Hasil Ujian
          </h2>
        </div>
        <GlassyNavTabs
          ariaLabel="Filter divisi grafik hasil ujian"
          variant="worktail"
          selectionMode="toggle"
          size="xs"
          layoutId="kcic-charts-division-tabs"
          activeId={selectedDivision}
          onChange={onSelectDivision}
          items={divisions.map((d) => ({
            id: d.key,
            label: d.label,
          }))}
        />
      </div>

      {total === 0 ? (
        <div className="py-12 text-center text-sm text-[var(--kcic-text-secondary)] my-auto">
          Belum ada data hasil ujian untuk filter ini.
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center justify-center gap-5 my-auto py-1">
          <div className="relative w-44 h-44 shrink-0">
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={0}
              minHeight={0}
              initialDimension={{ width: 176, height: 176 }}
            >
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={74}
                  paddingAngle={lulus > 0 && tidakLulus > 0 ? 3 : 0}
                  stroke="none"
                >
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [`${value ?? 0} peserta`, 'Jumlah']}
                  contentStyle={ct.tooltipStyle}
                  itemStyle={{ color: ct.tickPrimary }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-xl font-extrabold text-[#18181B] dark:text-[#F4F4F5] font-mono-nums">
                {passRate.toFixed(1)}%
              </span>
              <span className="text-[11px] font-semibold text-[var(--kcic-text-secondary)]">
                Lulus
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-2.5">
              <span className="w-3 h-3 rounded-full bg-[#16A34A] mt-1 shrink-0" />
              <div>
                <div className="text-xs font-medium text-[var(--kcic-text-secondary)]">
                  Lulus (&gt; 85%)
                </div>
                <div className="text-base font-bold text-[#18181B] dark:text-[#F4F4F5] font-mono-nums">
                  {lulus} ({passRate.toFixed(1)}%)
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="w-3 h-3 rounded-full bg-[#EA580C] mt-1 shrink-0" />
              <div>
                <div className="text-xs font-medium text-[var(--kcic-text-secondary)]">
                  Tidak Lulus (&le; 85%)
                </div>
                <div className="text-base font-bold text-[#18181B] dark:text-[#F4F4F5] font-mono-nums">
                  {tidakLulus} ({total > 0 ? (100 - passRate).toFixed(1) : '0.0'}%)
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface CategoryBarProps {
  categoryAverages: DashboardAnalytics['categoryAverages'];
}

export const CategoryBarCard: React.FC<CategoryBarProps> = ({ categoryAverages }) => {
  const { resolvedTheme } = useTheme();
  const ct = getChartThemeTokens(resolvedTheme === 'dark');

  const shortLabel = (cat: string) => {
    if (cat === 'Pengetahuan KAI Services & KCIC') return 'KAI & KCIC';
    if (cat === 'Basic Cleaning') return 'Cleaning';
    return cat;
  };

  const data = categoryAverages.map((item) => ({
    name: shortLabel(item.category),
    fullName: item.category,
    nilai: Number(item.average.toFixed(2)),
    fill: item.category === 'Psychotest' ? ct.coralBar : ct.mintBar,
  }));

  return (
    <div className="worktail-card p-5 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#EA580C]" />
          <h2 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
            Rata-rata Nilai per Kategori
          </h2>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold text-[var(--kcic-text-secondary)]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#16A34A] dark:bg-[#4ADE80]" />
            Kompetensi
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#EA580C] dark:bg-[#FB923C]" />
            Psychotest
          </span>
        </div>
      </div>

      <div className="w-full h-52">
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={0}
          minHeight={0}
          initialDimension={{ width: 320, height: 208 }}
        >
          <BarChart data={data} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={ct.gridStroke} />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11, fill: ct.tickPrimary, fontWeight: 600 }}
              axisLine={{ stroke: ct.axisStroke, strokeWidth: 1 }}
              tickLine={false}
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fontSize: 11, fill: ct.tickSecondary, fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(value) => [`${value ?? 0}%`, 'Rata-rata']}
              labelFormatter={(_label, payload) =>
                (payload?.[0]?.payload as { fullName?: string } | undefined)?.fullName || ''
              }
              contentStyle={ct.tooltipStyle}
              itemStyle={{ color: ct.tickPrimary }}
            />
            <Bar dataKey="nilai" radius={[10, 10, 4, 4]} maxBarSize={42}>
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

interface ScoreCompositionProps {
  avgKompetensi: number;
  avgPsychotest: number;
  avgAkhir: number;
  totalPeserta: number;
}

export const ScoreCompositionCard: React.FC<ScoreCompositionProps> = ({
  avgKompetensi,
  avgPsychotest,
  avgAkhir,
  totalPeserta,
}) => {
  const { resolvedTheme } = useTheme();
  const ct = getChartThemeTokens(resolvedTheme === 'dark');

  const compositionData = [
    {
      name: 'Kompetensi (Bobot ⅔)',
      value: 66.7,
      avg: avgKompetensi,
      color: ct.primaryBar,
    },
    {
      name: 'Psychotest (Bobot ⅓)',
      value: 33.3,
      avg: avgPsychotest,
      color: ct.coralBar,
    },
  ];

  return (
    <div className="worktail-card p-5 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <PieChartIcon className="w-4 h-4 text-[#6366F1] dark:text-[#A5B4FC]" />
          <h2 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
            Komposisi Nilai
          </h2>
        </div>
        <span className="text-[11px] font-bold text-[var(--kcic-text-secondary)] font-mono-nums">
          ⅔ + ⅓ = 100%
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-5 my-auto py-1">
        <div className="relative w-40 h-40 shrink-0">
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            minHeight={0}
            initialDimension={{ width: 160, height: 160 }}
          >
            <PieChart>
              <Pie
                data={compositionData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={46}
                outerRadius={68}
                paddingAngle={3}
                stroke="none"
              >
                {compositionData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value, _name, item) => {
                  const avgVal = (item?.payload as { avg?: number } | undefined)?.avg ?? 0;
                  return [
                    `${value ?? 0}% bobot · Rata-rata ${avgVal.toFixed(1)}%`,
                    item?.name ?? 'Komposisi',
                  ];
                }}
                contentStyle={ct.tooltipStyle}
                itemStyle={{ color: ct.tickPrimary }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-lg font-extrabold text-[#18181B] dark:text-[#F4F4F5] font-mono-nums">
              {totalPeserta > 0 ? `${avgAkhir.toFixed(1)}%` : '100%'}
            </span>
            <span className="text-[10px] font-semibold text-[var(--kcic-text-secondary)]">
              {totalPeserta > 0 ? 'Rata-rata Akhir' : 'Bobot Resmi'}
            </span>
          </div>
        </div>

        <div className="space-y-3.5 w-full sm:w-auto">
          <div className="flex items-start gap-2.5">
            <span className="w-3 h-3 rounded-full bg-[#6366F1] dark:bg-[#818CF8] mt-1 shrink-0" />
            <div>
              <div className="text-xs font-bold text-[#18181B] dark:text-[#F4F4F5]">
                Kompetensi
              </div>
              <div className="text-sm font-extrabold text-[#6366F1] dark:text-[#A5B4FC] font-mono-nums">
                66.7%
              </div>
              <div className="text-[11px] font-medium text-[var(--kcic-text-secondary)] font-mono-nums">
                Rata-rata aktual: {avgKompetensi.toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="w-3 h-3 rounded-full bg-[#EA580C] dark:bg-[#FB923C] mt-1 shrink-0" />
            <div>
              <div className="text-xs font-bold text-[#18181B] dark:text-[#F4F4F5]">
                Psychotest
              </div>
              <div className="text-sm font-extrabold text-[#C2410C] dark:text-[#FB923C] font-mono-nums">
                33.3%
              </div>
              <div className="text-[11px] font-medium text-[var(--kcic-text-secondary)] font-mono-nums">
                Rata-rata aktual: {avgPsychotest.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface GaugeProps {
  passRate: number;
  totalPeserta: number;
}

export const PassRateGaugeCard: React.FC<GaugeProps> = ({ passRate, totalPeserta }) => {
  const { resolvedTheme } = useTheme();
  const ct = getChartThemeTokens(resolvedTheme === 'dark');

  const clamped = Math.max(0, Math.min(100, passRate));
  const targetMet = totalPeserta > 0 && passRate > 85;
  const fillColor = passRate > 85 ? '#16A34A' : passRate >= 60 ? '#F59E0B' : '#EA580C';

  const radialData = [
    {
      name: 'Kelulusan',
      value: clamped,
      fill: fillColor,
    },
  ];

  return (
    <div className="worktail-card p-5 flex flex-col justify-between h-full">
      <div className="flex items-center gap-2 mb-2">
        <Award className="w-4 h-4 text-[#EA580C]" />
        <h2 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
          Statistik Kelulusan
        </h2>
      </div>

      <div className="relative w-full h-40 flex items-center justify-center my-auto">
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={0}
          minHeight={0}
          initialDimension={{ width: 220, height: 160 }}
        >
          <RadialBarChart
            cx="50%"
            cy="75%"
            innerRadius="72%"
            outerRadius="105%"
            barSize={16}
            data={radialData}
            startAngle={180}
            endAngle={0}
          >
            <RadialBar
              background={{ fill: ct.trackFill }}
              dataKey="value"
              cornerRadius={8}
            />
          </RadialBarChart>
        </ResponsiveContainer>
        <div className="absolute bottom-5 text-center pointer-events-none">
          <div className="text-2xl font-extrabold text-[#18181B] dark:text-[#F4F4F5] font-mono-nums">
            {passRate.toFixed(1)}%
          </div>
          <div className="text-xs text-[var(--kcic-text-secondary)] font-semibold">
            Tingkat Kelulusan
          </div>
        </div>
      </div>

      <div
        className={`mt-3 rounded-xl px-3 py-2.5 flex items-center justify-between text-xs font-bold border ${
          targetMet
            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-700/60 text-emerald-900 dark:text-emerald-300'
            : 'bg-[var(--kcic-card-2)] border-[var(--kcic-border)] text-[#18181B] dark:text-[#F4F4F5]'
        }`}
      >
        <span className="flex items-center gap-1.5">
          <CheckCircle2
            className={`w-4 h-4 ${
              targetMet ? 'text-[#16A34A] dark:text-emerald-400' : 'text-[var(--kcic-text-secondary)]'
            }`}
          />
          Target &gt; 85%
        </span>
        <span
          className={
            targetMet
              ? 'text-[#16A34A] dark:text-emerald-400 font-extrabold'
              : 'text-[var(--kcic-text-secondary)] font-extrabold'
          }
        >
          {totalPeserta === 0 ? 'MENUNGGU DATA' : targetMet ? 'TERCAPAI' : 'BELUM TERCAPAI'}
        </span>
      </div>
    </div>
  );
};

export const DivisionBreakdownGrid: React.FC<{ divisionStats: DivisionStats[] }> = ({
  divisionStats,
}) => {
  const { resolvedTheme } = useTheme();
  const ct = getChartThemeTokens(resolvedTheme === 'dark');

  const chartData = divisionStats.map((d) => ({
    divisi: d.divisi,
    Kompetensi: Number(d.avgKompetensi.toFixed(2)),
    Psychotest: Number(d.avgPsychotest.toFixed(2)),
    'Nilai Akhir': Number(d.avgAkhir.toFixed(2)),
  }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {divisionStats.map((d) => (
          <div key={d.divisi} className="worktail-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                Divisi {d.divisi}
              </h3>
              <span className="text-xs font-bold text-[var(--kcic-text-secondary)] font-mono-nums">
                {d.total} peserta
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center py-3 border-y border-[var(--kcic-border)] mb-3">
              <div>
                <div className="text-[11px] font-semibold text-[var(--kcic-text-secondary)]">
                  Kompetensi
                </div>
                <div className="text-sm font-extrabold text-[#6366F1] dark:text-[#A5B4FC] font-mono-nums">
                  {d.avgKompetensi.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-[var(--kcic-text-secondary)]">
                  Psychotest
                </div>
                <div className="text-sm font-extrabold text-[#C2410C] dark:text-[#FB923C] font-mono-nums">
                  {d.avgPsychotest.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-[var(--kcic-text-secondary)]">
                  Nilai Akhir
                </div>
                <div className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5] font-mono-nums">
                  {d.avgAkhir.toFixed(1)}%
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#16A34A] dark:text-emerald-400 font-mono-nums">
                Lulus: {d.lulus}
              </span>
              <span className="font-bold text-[#E10600] dark:text-rose-400 font-mono-nums">
                Tidak Lulus: {d.tidakLulus}
              </span>
              <span className="font-extrabold text-[#18181B] dark:text-[#F4F4F5] font-mono-nums">
                {d.passRate.toFixed(1)}%
              </span>
            </div>
            <div className="mt-2.5 pt-2.5 border-t border-[var(--kcic-border)] flex items-center justify-between text-[11px] text-[var(--kcic-text-secondary)]">
              <span className="font-semibold">Rata-rata Durasi</span>
              <span className="font-extrabold text-[#18181B] dark:text-[#F4F4F5] font-mono-nums">
                {d.avgDurationSeconds > 0
                  ? `${Math.floor(d.avgDurationSeconds / 60)}m ${d.avgDurationSeconds % 60}d`
                  : '-'}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="worktail-card p-5">
        <h3 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5] mb-3">
          Perbandingan Nilai Rata-rata per Divisi
        </h3>
        <div className="w-full h-64">
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            minHeight={0}
            initialDimension={{ width: 640, height: 256 }}
          >
            <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={ct.gridStroke} />
              <XAxis
                dataKey="divisi"
                tick={{ fontSize: 12, fill: ct.tickPrimary, fontWeight: 600 }}
                axisLine={{ stroke: ct.axisStroke, strokeWidth: 1 }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: ct.tickSecondary, fontWeight: 600 }}
                axisLine={false}
              />
              <Tooltip
                formatter={(value) => `${value ?? 0}%`}
                contentStyle={ct.tooltipStyle}
                itemStyle={{ color: ct.tickPrimary }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 600, color: ct.tickPrimary }} />
              <Bar dataKey="Kompetensi" fill={ct.primaryBar} radius={[6, 6, 0, 0]} maxBarSize={36} />
              <Bar dataKey="Psychotest" fill={ct.coralBar} radius={[6, 6, 0, 0]} maxBarSize={36} />
              <Bar dataKey="Nilai Akhir" fill={ct.navyBar} radius={[6, 6, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
