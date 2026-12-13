import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Activity, Shield, Users } from 'lucide-react';
import { GlassyNavTabs } from './GlassyNavTabs.tsx';
import { TextScramble } from './TextScramble.tsx';
import { ThemeSwitcher } from './ThemeSwitcher.tsx';

export type AuthRoleTab = 'participant' | 'admin' | 'monitoring';

interface KcicAuthLayoutProps {
  activeRole: AuthRoleTab;
  title: string;
  subtitle: string;
  onSelectParticipant: () => void;
  onSelectAdmin: () => void;
  onOpenMonitoring?: () => void;
  children: React.ReactNode;
}

export const KcicAuthLayout: React.FC<KcicAuthLayoutProps> = ({
  activeRole,
  title,
  subtitle,
  onSelectParticipant,
  onSelectAdmin,
  onOpenMonitoring,
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [initialScrambleDelay] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    try {
      return sessionStorage.getItem('kcic_v21_splash_seen') !== '1' ? 280 : 0;
    } catch {
      return 0;
    }
  });

  const mascotFloatingProps = prefersReducedMotion
    ? {}
    : {
        animate: { y: [0, -8, 0] },
        transition: { duration: 4.4, repeat: Infinity, ease: 'easeInOut' as const },
      };

  return (
    <div className="min-h-screen kcic-auth-backdrop relative flex flex-col justify-between p-4 sm:p-6 lg:px-10 lg:py-7 overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[130] focus:px-4 focus:py-2 focus:rounded-full focus:bg-[#18181B] focus:text-white focus:text-xs focus:font-bold focus:shadow-lg"
      >
        Lewati ke konten utama
      </a>
      {/* Subtle High-Speed Enterprise Ambient Streaks */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-36 -left-28 w-[420px] h-[420px] rounded-full bg-[#EA580C]/20 blur-3xl" />
        <div className="absolute -bottom-36 -right-24 w-[420px] h-[420px] rounded-full bg-[#818CF8]/18 blur-3xl" />
        <div className="hidden lg:block absolute inset-y-0 left-1/2 w-px bg-gradient-to-b from-transparent via-white/10 to-transparent" />
      </div>

      {/* Top Navigation & Theme Controls */}
      <header className="relative z-10 max-w-6xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-16 rounded-full bg-white border border-white/50 shadow-sm flex items-center justify-center shrink-0 overflow-hidden px-1.5">
            <img
              src="/assets/aistudio/WHOOSH_ff6432c1.png"
              alt="Logo KCIC Whoosh"
              width={225}
              height={225}
              decoding="async"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="text-xs sm:text-sm font-extrabold text-white tracking-tight truncate">
              CUKER EMU TA.2026
            </div>
            <div className="text-[11px] font-medium text-zinc-300 truncate">
              KAI Services &amp; KCIC
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ThemeSwitcher compact />
          {onOpenMonitoring && activeRole !== 'monitoring' && (
            <button
              type="button"
              onClick={onOpenMonitoring}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-white/20 bg-white/10 hover:bg-white/20 backdrop-blur-md text-xs font-bold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Activity className="w-3.5 h-3.5 text-[#FB923C]" />
              <span className="hidden sm:inline">Monitoring</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Split-Screen Desktop / Mobile-First Android Container */}
      <main id="main-content" tabIndex={-1} className="relative z-10 max-w-6xl w-full mx-auto my-auto py-4 sm:py-6 focus:outline-none">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-5 lg:gap-10">
          {/* LEFT AREA (Desktop) / TOP HERO (Android): Original KCIC Mascot Hero */}
          <motion.section
            initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Identitas dan Maskot KCIC"
            className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left px-1 sm:px-2"
          >
            {/* Brand Pill / Wordmark */}
            <div className="hidden lg:inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/18 backdrop-blur-md mb-4">
              <span className="w-2 h-2 rounded-full bg-[#EA580C]" />
              <span className="text-xs font-bold tracking-wide text-white">
                KCIC Enterprise Assessment
              </span>
              <span className="text-white/40" aria-hidden="true">
                ·
              </span>
              <span className="text-[11px] font-semibold text-zinc-200">
                <TextScramble
                  text="Faster · Smarter · Better"
                  durationMs={640}
                  delayMs={initialScrambleDelay}
                />
              </span>
            </div>

            <div className="hidden lg:block max-w-md mb-4">
              <p className="font-display text-3xl xl:text-4xl font-extrabold text-white tracking-tight leading-[1.15]">
                <TextScramble
                  text="Post Test Employee Competency & Psychotest"
                  durationMs={820}
                  delayMs={initialScrambleDelay}
                />
              </p>
              <p className="text-sm text-zinc-300 mt-2.5 leading-relaxed">
                Sistem evaluasi resmi karyawan KAI Services &amp; KCIC dengan pengacakan soal otomatis,
                analitik real-time, dan pelaporan terintegrasi.
              </p>
            </div>

            {/* Original Transparent PNG KCIC Mascot (No black box, no crop, object-contain) */}
            <div className="relative w-full flex items-center justify-center lg:justify-start py-1 lg:py-2">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-48 h-48 sm:w-64 sm:h-64 lg:w-72 lg:h-72 rounded-full bg-radial from-white/16 via-[#EA580C]/14 to-transparent blur-2xl"
              />
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="relative"
              >
                <motion.img
                  src="/assets/aistudio/kcic_mascot_fece73c8.png"
                  alt="Maskot Resmi KCIC"
                  width={720}
                  height={795}
                  fetchPriority="high"
                  decoding="async"
                  {...mascotFloatingProps}
                  className="relative z-10 h-36 sm:h-48 lg:h-[300px] xl:h-[330px] w-auto max-w-full object-contain drop-shadow-[0_18px_32px_rgba(4,12,32,0.45)] select-none"
                />
              </motion.div>
            </div>

            {/* Subtle Desktop Identity Strip */}
            <div className="hidden lg:flex items-center gap-3 mt-2 text-xs text-zinc-300 font-medium">
              <div className="px-2.5 py-1 rounded-full bg-white/95 shadow-xs">
                <img
                  src="/assets/aistudio/WHOOSH_ff6432c1.png"
                  alt="KCIC Whoosh"
                  width={225}
                  height={225}
                  decoding="async"
                  className="h-4 w-auto object-contain"
                />
              </div>
              <span>Standar Pelayanan Prima Kereta Cepat Indonesia China</span>
            </div>
          </motion.section>

          {/* RIGHT AREA (Desktop) / PRIMARY INTERACTION (Android): Worktail Warm Login Card */}
          <motion.section
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 w-full max-w-[470px] mx-auto lg:ml-auto"
          >
            <div className="glass-login-card rounded-[28px] p-6 sm:p-8 relative overflow-hidden">
              {/* Top Worktail x KCIC Accent Bar */}
              <div
                aria-hidden="true"
                className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#EA580C] via-[#E10600] to-[#18181B]"
              />

              {/* Heading: Welcome Back + Context */}
              <div className="text-center mb-5 pt-1">
                <span className="inline-block text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#C2410C] dark:text-[#FB923C] mb-1">
                  <TextScramble
                    text="Welcome Back"
                    durationMs={520}
                    delayMs={initialScrambleDelay}
                  />
                </span>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#18181B] dark:text-[#F4F4F5] tracking-tight">
                  <TextScramble
                    text={title}
                    durationMs={660}
                    delayMs={initialScrambleDelay}
                  />
                </h1>
                <p className="text-xs text-[var(--kcic-text-secondary)] mt-1 font-medium">
                  {subtitle}
                </p>
              </div>

              {/* Role Selection Switcher (Worktail Pill Tabs) */}
              <div className="mb-5">
                <GlassyNavTabs
                  ariaLabel="Pilih mode akses"
                  selectionMode="nav"
                  variant="worktail"
                  size="md"
                  fullWidth
                  layoutId="kcic-auth-role-tabs"
                  activeId={activeRole}
                  onChange={(id) => {
                    if (id === 'admin') {
                      onSelectAdmin();
                    } else if (id === 'participant') {
                      onSelectParticipant();
                    }
                  }}
                  items={[
                    {
                      id: 'admin',
                      label: 'Admin',
                      icon: <Shield className="w-3.5 h-3.5" />,
                    },
                    {
                      id: 'participant',
                      label: 'Peserta',
                      icon: <Users className="w-3.5 h-3.5" />,
                    },
                  ]}
                />
              </div>

              {/* Active Authentication Form Slot */}
              {children}

              {/* Enterprise Co-Brand Footer */}
              <div className="mt-6 pt-4 border-t border-[var(--kcic-border)] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex items-center gap-2">
                  <div className="h-6 px-2 rounded-full bg-white border border-[var(--kcic-border)] flex items-center justify-center overflow-hidden">
                    <img
                      src="/assets/aistudio/WHOOSH_ff6432c1.png"
                      alt="Whoosh KCIC"
                      width={225}
                      height={225}
                      decoding="async"
                      className="h-3.5 w-auto object-contain"
                    />
                  </div>
                  <span className="text-[11px] font-bold text-[#18181B] dark:text-[#F4F4F5]">
                    KAI Services · KCIC
                  </span>
                </div>

                {onOpenMonitoring && activeRole !== 'monitoring' && (
                  <button
                    type="button"
                    onClick={onOpenMonitoring}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] hover:text-[#C2410C] dark:hover:text-[#FB923C] hover:underline whitespace-nowrap transition-colors"
                  >
                    <Activity className="w-3.5 h-3.5 text-[#C2410C] dark:text-[#FB923C]" aria-hidden="true" />
                    Dashboard Monitoring
                  </button>
                )}
              </div>
            </div>
          </motion.section>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 text-center text-[11px] font-medium text-zinc-300 py-1">
        CUKER EMU TA.2026 · Sistem Evaluasi Kompetensi &amp; Psychotest Karyawan
      </footer>
    </div>
  );
};
