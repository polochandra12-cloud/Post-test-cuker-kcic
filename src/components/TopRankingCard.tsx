import React from 'react';
import { Award, CheckCircle2, Eye, Medal, Printer, Trophy, XCircle } from 'lucide-react';
import type { SubmissionSummary } from '../types.ts';
import { GlassyNavTabs } from './GlassyNavTabs.tsx';

interface TopRankingCardProps {
  rankings: SubmissionSummary[];
  totalPeserta: number;
  selectedDivision: string;
  onSelectDivision: (div: string) => void;
  onOpenDetail: (id: number) => void;
  onPrintParticipant: (id: number) => void;
  printingId: number | null;
}

const formatClock = (seconds: number): string => {
  const safe = Math.max(0, Math.round(seconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const TopRankingCard: React.FC<TopRankingCardProps> = ({
  rankings,
  totalPeserta,
  selectedDivision,
  onSelectDivision,
  onOpenDetail,
  onPrintParticipant,
  printingId,
}) => {
  const divisions = [
    { key: 'Semua', label: 'Semua' },
    { key: 'Regular', label: 'Regular' },
    { key: 'Salonisasi', label: 'Salonisasi' },
    { key: 'Boggie', label: 'Boggie' },
  ];

  const renderRankCell = (rank: number) => {
    if (rank === 1) {
      return (
        <span className="inline-flex items-center gap-1.5 font-extrabold text-[#B45309] font-mono-nums">
          <Trophy className="w-4 h-4 text-[#D97706] shrink-0" />
          <span>1</span>
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="inline-flex items-center gap-1.5 font-extrabold text-[#64748B] dark:text-[#94A6C4] font-mono-nums">
          <Medal className="w-4 h-4 text-[#64748B] dark:text-[#94A6C4] shrink-0" />
          <span>2</span>
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="inline-flex items-center gap-1.5 font-extrabold text-[#9A3412] dark:text-amber-400 font-mono-nums">
          <Award className="w-4 h-4 text-[#C2410C] dark:text-amber-400 shrink-0" />
          <span>3</span>
        </span>
      );
    }
    return (
      <span className="font-bold text-[#64748B] dark:text-[#94A6C4] font-mono-nums pl-5">
        {rank}
      </span>
    );
  };

  return (
    <div className="worktail-card overflow-hidden">
      <div className="p-5 border-b border-[var(--kcic-border)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#EA580C]" />
            <h2 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
              Peringkat 1–10 Nilai Terbaik
            </h2>
          </div>
          <p className="text-[11px] text-[var(--kcic-text-secondary)] mt-0.5 font-medium">
            Diurutkan berdasarkan Nilai Akhir tertinggi, Nilai Kompetensi, dan durasi pengerjaan tercepat
            {totalPeserta > 0 && (
              <span className="font-mono-nums">
                {' '}
                · Menampilkan {rankings.length} dari {totalPeserta} peserta
              </span>
            )}
          </p>
        </div>

        <GlassyNavTabs
          ariaLabel="Filter divisi peringkat nilai terbaik"
          variant="worktail"
          selectionMode="toggle"
          size="xs"
          layoutId="kcic-ranking-division-tabs"
          activeId={selectedDivision}
          onChange={onSelectDivision}
          className="self-start lg:self-auto"
          items={divisions.map((d) => ({
            id: d.key,
            label: d.label,
          }))}
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[var(--kcic-card-2)] text-[#52525B] dark:text-[#A1A1AA] text-[11px] uppercase tracking-wider border-b border-[var(--kcic-border)]">
              <th className="py-3 px-4 font-bold whitespace-nowrap">Peringkat</th>
              <th className="py-3 px-4 font-bold">Nama Peserta</th>
              <th className="py-3 px-4 font-bold">NIPKWT</th>
              <th className="py-3 px-4 font-bold">Divisi</th>
              <th className="py-3 px-4 font-bold text-right whitespace-nowrap">Kompetensi</th>
              <th className="py-3 px-4 font-bold text-right whitespace-nowrap">Psychotest</th>
              <th className="py-3 px-4 font-bold text-right whitespace-nowrap">Nilai Akhir</th>
              <th className="py-3 px-4 font-bold text-right whitespace-nowrap">Durasi</th>
              <th className="py-3 px-4 font-bold">Status</th>
              <th className="py-3 px-4 font-bold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--kcic-border)] text-xs">
            {rankings.map((s, idx) => {
              const rank = idx + 1;
              return (
                <tr
                  key={s.id}
                  className={
                    rank === 1
                      ? 'bg-amber-50/70 dark:bg-amber-950/20 hover:bg-amber-100/60 dark:hover:bg-amber-950/30 transition-colors'
                      : 'hover:bg-[var(--kcic-card-2)]/70 transition-colors'
                  }
                >
                  <td className="py-3 px-4 whitespace-nowrap">{renderRankCell(rank)}</td>
                  <td className="py-3 px-4 font-bold text-[#18181B] dark:text-[#F4F4F5]">{s.nama}</td>
                  <td className="py-3 px-4 font-mono-nums text-[var(--kcic-text-secondary)]">
                    {s.nipkwt}
                  </td>
                  <td className="py-3 px-4 text-[#18181B] dark:text-[#F4F4F5]">{s.divisi}</td>
                  <td className="py-3 px-4 text-right font-mono-nums font-semibold text-[#6366F1] dark:text-[#A5B4FC]">
                    {s.nilaiKompetensi.toFixed(2)}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono-nums font-semibold text-[#7C3AED] dark:text-[#A78BFA]">
                    {s.nilaiPsychotest.toFixed(2)}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono-nums font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                    {s.nilaiAkhir.toFixed(2)}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono-nums text-[var(--kcic-text-secondary)] whitespace-nowrap">
                    {s.durationSeconds > 0 ? formatClock(s.durationSeconds) : '-'}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center gap-1 font-extrabold whitespace-nowrap ${
                        s.statusKelulusan === 'LULUS'
                          ? 'text-[#16A34A] dark:text-[#4ADE80]'
                          : 'text-[#E10600] dark:text-rose-400'
                      }`}
                    >
                      {s.statusKelulusan === 'LULUS' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      {s.statusKelulusan}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenDetail(s.id)}
                      className="neo-btn-sm border-transparent inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-white text-white dark:text-[#18181B] text-[11px] font-bold mr-2 whitespace-nowrap shrink-0"
                    >
                      <Eye className="w-3 h-3" />
                      Detail
                    </button>
                    <button
                      type="button"
                      disabled={printingId === s.id}
                      onClick={() => onPrintParticipant(s.id)}
                      title="Print Ringkasan Hasil ke PDF"
                      className="neo-btn-sm inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white dark:bg-[#22252C] hover:bg-[var(--kcic-card-2)] text-[#18181B] dark:text-[#F4F4F5] text-[11px] font-bold whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <Printer className="w-3 h-3" />
                      {printingId === s.id ? 'Menyiapkan...' : 'Print PDF'}
                    </button>
                  </td>
                </tr>
              );
            })}

            {rankings.length === 0 && (
              <tr>
                <td colSpan={10} className="py-10 text-center text-[var(--kcic-text-secondary)]">
                  <div className="space-y-2">
                    <p>
                      {selectedDivision === 'Semua'
                        ? 'Belum ada data peserta yang menyelesaikan ujian untuk ditampilkan dalam peringkat.'
                        : `Belum ada data peserta untuk Divisi ${selectedDivision}.`}
                    </p>
                    {selectedDivision !== 'Semua' && (
                      <button
                        type="button"
                        onClick={() => onSelectDivision('Semua')}
                        className="neo-btn-sm inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white dark:bg-[#22252C] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] hover:bg-[var(--kcic-card-2)]"
                      >
                        Tampilkan Semua Divisi
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
