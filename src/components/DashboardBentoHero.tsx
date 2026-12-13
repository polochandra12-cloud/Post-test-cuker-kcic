import React, { useMemo } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  Printer,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import type { DashboardAnalytics, DivisionStats, SubmissionSummary } from '../types.ts';

interface DashboardBentoHeroProps {
  analytics: DashboardAnalytics;
  recentSubmissions: SubmissionSummary[];
  selectedDivision: string;
  onSelectDivision: (division: string) => void;
  onOpenDetail: (id: number) => void;
  onPrintParticipant: (id: number) => void;
  onViewAllResults: () => void;
  printingId: number | null;
  formatDateTime: (iso: string) => string;
  formatDurationClock: (seconds: number) => string;
}

interface OrbitalDot {
  key: string;
  cx: number;
  cy: number;
  fill: string;
  opacity: number;
}

function buildOrbitalDots(
  cxCenter: number,
  cyCenter: number,
  radius: number,
  lulus: number,
  tidakLulus: number,
  ringPrefix: string,
  angleOffsetDeg: number
): OrbitalDot[] {
  const total = lulus + tidakLulus;
  if (total === 0) {
    // Minimal subtle reference markers along orbit when no submissions yet
    const placeholderCount = 12;
    return Array.from({ length: placeholderCount }, (_, idx) => {
      const rad = ((idx * (360 / placeholderCount) + angleOffsetDeg) * Math.PI) / 180;
      return {
        key: `${ringPrefix}-empty-${idx}`,
        cx: cxCenter + radius * Math.cos(rad),
        cy: cyCenter + radius * Math.sin(rad),
        fill: '#64748B',
        opacity: 0.3,
      };
    });
  }

  const maxVisualDots = 24;
  const renderCount = Math.min(total, maxVisualDots);
  const lulusDots = Math.round((lulus / total) * renderCount);

  return Array.from({ length: renderCount }, (_, idx) => {
    const rad = ((idx * (360 / renderCount) + angleOffsetDeg) * Math.PI) / 180;
    const isPass = idx < lulusDots;
    return {
      key: `${ringPrefix}-${idx}`,
      cx: cxCenter + radius * Math.cos(rad),
      cy: cyCenter + radius * Math.sin(rad),
      fill: isPass ? '#22C55E' : '#E31837',
      opacity: isPass ? 0.92 : 0.9,
    };
  });
}

export const DashboardBentoHero: React.FC<DashboardBentoHeroProps> = ({
  analytics,
  recentSubmissions,
  selectedDivision,
  onSelectDivision,
  onOpenDetail,
  onPrintParticipant,
  onViewAllResults,
  printingId,
  formatDateTime,
  formatDurationClock,
}) => {
  const divMap = useMemo(() => {
    const map = new Map<string, DivisionStats>();
    for (const d of analytics.divisionStats) {
      map.set(d.divisi, d);
    }
    return map;
  }, [analytics.divisionStats]);

  const regularStats = divMap.get('Regular');
  const salonStats = divMap.get('Salonisasi');
  const boggieStats = divMap.get('Boggie');

  const orbitalDots = useMemo(() => {
    const cx = 140;
    const cy = 140;
    return [
      ...buildOrbitalDots(
        cx,
        cy,
        106,
        regularStats?.lulus ?? 0,
        regularStats?.tidakLulus ?? 0,
        'reg',
        -25
      ),
      ...buildOrbitalDots(
        cx,
        cy,
        79,
        salonStats?.lulus ?? 0,
        salonStats?.tidakLulus ?? 0,
        'sal',
        18
      ),
      ...buildOrbitalDots(
        cx,
        cy,
        52,
        boggieStats?.lulus ?? 0,
        boggieStats?.tidakLulus ?? 0,
        'bog',
        50
      ),
    ];
  }, [regularStats, salonStats, boggieStats]);

  const featuredSubmission = recentSubmissions[0] ?? null;
  const secondaryQueue = recentSubmissions.slice(1, 4);

  const heroHeadline =
    analytics.totalPeserta === 0
      ? 'Menunggu peserta menyelesaikan post test'
      : selectedDivision !== 'Semua'
      ? `Divisi ${selectedDivision}: ${analytics.pesertaLulus} lulus dari ${analytics.totalPeserta} peserta`
      : `${analytics.pesertaLulus} peserta lulus dari ${analytics.totalPeserta} evaluasi`;

  const divisionCallouts: Array<{
    key: string;
    label: string;
    stats?: DivisionStats;
    posClass: string;
    dotColor: string;
  }> = [
    {
      key: 'Regular',
      label: 'Regular',
      stats: regularStats,
      posClass: 'top-2 left-1 sm:left-0',
      dotColor: 'bg-[#3678F6]',
    },
    {
      key: 'Salonisasi',
      label: 'Salonisasi',
      stats: salonStats,
      posClass: 'top-10 right-0',
      dotColor: 'bg-[#22D3EE]',
    },
    {
      key: 'Boggie',
      label: 'Boggie',
      stats: boggieStats,
      posClass: 'bottom-2 right-1 sm:right-2',
      dotColor: 'bg-[#A78BFA]',
    },
  ];

  return (
    <section
      aria-label="Ringkasan Eksekutif Evaluasi KCIC"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
    >
      {/* LEFT 7 COLS: DARK OBSIDIAN COMMAND HERO + CONCENTRIC ORBITAL VISUALIZATION */}
      <div className="lg:col-span-7 kcic-obsidian-hero rounded-[22px] p-5 sm:p-6 text-white relative overflow-hidden flex flex-col justify-between">
        {/* Ambient KCIC Red & Royal Blue Subtle Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-64 h-64 rounded-full bg-[#E31837]/14 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 right-6 w-72 h-72 rounded-full bg-[#1455B8]/25 blur-3xl"
        />

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-5 items-center my-auto">
          {/* Narrative & Key Numbers */}
          <div className="md:col-span-6 flex flex-col justify-between space-y-5">
            <div>
              <div className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.14em] text-blue-200/90 mb-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E31837]" />
                <span>LIVE EVALUATION · AMBANG &gt; 85%</span>
              </div>

              <h2 className="text-xl sm:text-[23px] font-extrabold tracking-tight leading-snug text-white">
                {heroHeadline}
              </h2>

              <p className="text-xs text-slate-300/90 mt-2.5 leading-relaxed">
                Bobot resmi <strong className="text-white">⅔ Kompetensi</strong> (
                <span className="font-mono-nums">{analytics.rataRataKompetensi.toFixed(1)}%</span>)
                dan <strong className="text-white">⅓ Psychotest</strong> (
                <span className="font-mono-nums">{analytics.rataRataPsychotest.toFixed(1)}%</span>)
                dengan rata-rata nilai akhir{' '}
                <strong className="text-white font-mono-nums">
                  {analytics.rataRataAkhir.toFixed(2)}%
                </strong>
                .
              </p>
            </div>

            <div className="pt-2">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-4xl sm:text-[46px] font-extrabold font-mono-nums tracking-tight leading-none text-white">
                  {analytics.totalPeserta}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold font-mono-nums border ${
                    analytics.persentaseKelulusan > 85
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                      : 'bg-white/10 border-white/15 text-blue-200'
                  }`}
                >
                  {analytics.persentaseKelulusan.toFixed(1)}% LULUS
                </span>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-semibold text-slate-200">
                <span className="inline-flex items-center gap-1.5 font-mono-nums">
                  <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
                  {analytics.pesertaLulus} Lulus
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono-nums">
                  <span className="w-2 h-2 rounded-full bg-[#E31837]" />
                  {analytics.pesertaTidakLulus} Tidak Lulus
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono-nums text-slate-300">
                  <Clock className="w-3 h-3 text-cyan-300" />
                  {analytics.rataRataDurasiDetik > 0
                    ? `${formatDurationClock(analytics.rataRataDurasiDetik)} avg`
                    : 'Durasi -'}
                </span>
              </div>
            </div>
          </div>

          {/* Concentric Radial Orbital Division Matrix */}
          <div className="md:col-span-6 flex flex-col items-center justify-center">
            <div className="relative w-[264px] h-[264px] sm:w-[280px] sm:h-[280px] flex items-center justify-center">
              <svg
                viewBox="0 0 280 280"
                className="w-full h-full select-none"
                role="img"
                aria-label="Visualisasi orbital distribusi peserta per divisi"
              >
                <defs>
                  <radialGradient id="kcicOrbitGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#3678F6" stopOpacity="0.22" />
                    <stop offset="70%" stopColor="#0B1F44" stopOpacity="0.05" />
                    <stop offset="100%" stopColor="#07142D" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <circle cx="140" cy="140" r="126" fill="url(#kcicOrbitGlow)" />
                <circle
                  cx="140"
                  cy="140"
                  r="106"
                  fill="none"
                  stroke="rgba(148,163,184,0.22)"
                  strokeDasharray="3 4"
                />
                <circle
                  cx="140"
                  cy="140"
                  r="79"
                  fill="none"
                  stroke="rgba(148,163,184,0.24)"
                  strokeDasharray="3 4"
                />
                <circle
                  cx="140"
                  cy="140"
                  r="52"
                  fill="none"
                  stroke="rgba(148,163,184,0.28)"
                  strokeDasharray="2 3"
                />

                {orbitalDots.map((dot) => (
                  <circle
                    key={dot.key}
                    cx={dot.cx}
                    cy={dot.cy}
                    r={3.2}
                    fill={dot.fill}
                    fillOpacity={dot.opacity}
                  />
                ))}

                <circle
                  cx="140"
                  cy="140"
                  r="33"
                  fill="#07142D"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="1.2"
                />
              </svg>

              {/* Center Metric Readout */}
              <button
                type="button"
                onClick={() => onSelectDivision('Semua')}
                title="Klik untuk menampilkan semua divisi"
                className="absolute w-16 h-16 rounded-full flex flex-col items-center justify-center text-center focus:outline-none"
              >
                <span className="text-lg font-extrabold font-mono-nums text-white leading-none">
                  {analytics.rataRataAkhir > 0 ? `${analytics.rataRataAkhir.toFixed(0)}` : '0'}
                </span>
                <span className="text-[8px] font-bold tracking-widest uppercase text-blue-200/80 mt-0.5">
                  RATA-RATA
                </span>
              </button>

              {/* Interactive Division Callouts */}
              {divisionCallouts.map((callout) => {
                const isSelected = selectedDivision === callout.key;
                const totalDiv = callout.stats?.total ?? 0;
                const passRateDiv = callout.stats?.passRate ?? 0;
                return (
                  <button
                    key={callout.key}
                    type="button"
                    onClick={() =>
                      onSelectDivision(isSelected ? 'Semua' : callout.key)
                    }
                    className={`absolute ${callout.posClass} inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold backdrop-blur-md transition-all border ${
                      isSelected
                        ? 'bg-white text-[#0B1F44] border-white shadow-md scale-[1.03]'
                        : 'bg-[#091836]/88 hover:bg-[#102756] text-white border-white/18 shadow-sm'
                    }`}
                    title={`Filter dashboard untuk Divisi ${callout.label}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${callout.dotColor}`} />
                    <span>{callout.label}</span>
                    <span
                      className={`font-mono-nums ${
                        isSelected ? 'text-[#1455B8]' : 'text-blue-200'
                      }`}
                    >
                      {totalDiv > 0 ? `${passRateDiv.toFixed(0)}%` : '0'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT 5 COLS: PRIORITY QUEUE / EVALUASI TERBARU */}
      <div className="lg:col-span-5 neo-card rounded-[22px] p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2 mb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#1455B8] dark:text-[#60A5FA]" />
                <h3 className="text-sm font-extrabold text-[#0B1F44] dark:text-[#F4F7FF]">
                  Evaluasi Terbaru
                </h3>
              </div>
              <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A6C4] mt-0.5 font-mono-nums">
                {recentSubmissions.length > 0
                  ? `${recentSubmissions.length} hasil tercatat · siap audit detail & PDF`
                  : 'Belum ada peserta menyelesaikan post test'}
              </p>
            </div>
            <button
              type="button"
              onClick={onViewAllResults}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1455B8] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
            >
              Semua Hasil
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {!featuredSubmission ? (
            <div className="rounded-xl border border-dashed border-[var(--kcic-border-strong)] bg-[var(--kcic-card-2)] p-6 text-center my-4">
              <Users className="w-7 h-7 text-[#64748B] dark:text-[#94A6C4] mx-auto mb-2 opacity-70" />
              <div className="text-xs font-bold text-[#0B1F44] dark:text-[#F4F7FF]">
                Antrean Evaluasi Kosong
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A6C4] mt-1">
                Hasil ujian peserta akan tampil otomatis secara real-time saat peserta menekan submit.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Featured Latest Evaluation Card */}
              <div className="rounded-xl border border-[#1455B8]/25 dark:border-[#3678F6]/35 bg-[#F8FAFF] dark:bg-[#13254A]/90 p-3.5">
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold mb-1.5">
                  <span className="inline-flex items-center gap-1.5 uppercase tracking-wider text-[#1455B8] dark:text-[#60A5FA]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#1455B8] dark:bg-[#60A5FA]" />
                    Terbaru · Divisi {featuredSubmission.divisi}
                  </span>
                  <span className="font-mono-nums text-[#64748B] dark:text-[#94A6C4]">
                    {formatDateTime(featuredSubmission.submittedAt)}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-[#0B1F44] dark:text-[#F4F7FF] truncate">
                      {featuredSubmission.nama}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-[#94A6C4] font-mono-nums mt-0.5">
                      NIPKWT {featuredSubmission.nipkwt} · Komp{' '}
                      {featuredSubmission.nilaiKompetensi.toFixed(1)}% · Psy{' '}
                      {featuredSubmission.nilaiPsychotest.toFixed(1)}%
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-base font-extrabold font-mono-nums text-[#0B1F44] dark:text-[#F4F7FF]">
                      {featuredSubmission.nilaiAkhir.toFixed(2)}%
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-extrabold ${
                        featuredSubmission.statusKelulusan === 'LULUS'
                          ? 'text-[#16A34A] dark:text-emerald-400'
                          : 'text-[#E31837]'
                      }`}
                    >
                      {featuredSubmission.statusKelulusan === 'LULUS' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <XCircle className="w-3 h-3" />
                      )}
                      {featuredSubmission.statusKelulusan}
                    </span>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-[#E2E8F0] dark:border-[#293957] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(featuredSubmission.id)}
                    className="neo-btn-sm border-transparent flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F44] hover:bg-[#122D61] dark:bg-[#3678F6] dark:hover:bg-[#2563EB] text-white text-[11px] font-bold"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Audit Jawaban
                  </button>
                  <button
                    type="button"
                    disabled={printingId === featuredSubmission.id}
                    onClick={() => onPrintParticipant(featuredSubmission.id)}
                    className="neo-btn-sm inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#1B2D52] hover:bg-slate-50 dark:hover:bg-[#233966] text-[#0B1F44] dark:text-[#F4F7FF] text-[11px] font-bold disabled:opacity-50"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    {printingId === featuredSubmission.id ? 'Menyiapkan...' : 'PDF'}
                  </button>
                </div>
              </div>

              {/* Next 3 Submissions Queue */}
              <div className="divide-y divide-[var(--kcic-border)]">
                {secondaryQueue.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenDetail(item.id)}
                    className="w-full py-2.5 px-2 -mx-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 transition-colors flex items-center justify-between gap-3 text-left group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            item.statusKelulusan === 'LULUS'
                              ? 'bg-[#16A34A]'
                              : 'bg-[#E31837]'
                          }`}
                        />
                        <span className="text-xs font-bold text-[#0B1F44] dark:text-[#F4F7FF] truncate group-hover:text-[#1455B8] dark:group-hover:text-[#60A5FA]">
                          {item.nama}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-[#94A6C4] font-mono-nums pl-3.5 truncate">
                        {item.divisi} · {item.nipkwt}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <div className="text-xs font-extrabold font-mono-nums text-[#0B1F44] dark:text-[#F4F7FF]">
                          {item.nilaiAkhir.toFixed(1)}%
                        </div>
                        <div
                          className={`text-[10px] font-bold ${
                            item.statusKelulusan === 'LULUS'
                              ? 'text-[#16A34A] dark:text-emerald-400'
                              : 'text-[#E31837]'
                          }`}
                        >
                          {item.statusKelulusan}
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#1455B8] dark:group-hover:text-[#60A5FA] transition-colors" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
