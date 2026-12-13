import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  BarChart2,
  Bell,
  BookOpen,
  ChevronDown,
  ClipboardList,
  Cloud,
  Database,
  ExternalLink,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import type { AdminNotification } from '../types.ts';
import type { AdminTabKey } from './GlassyFloatingSidebar.tsx';
import { ThemeSwitcher } from './ThemeSwitcher.tsx';

interface AdminTopNavBarProps {
  activeTab: AdminTabKey;
  onSelectTab: (tab: AdminTabKey) => void;
  onOpenMonitoring: () => void;
  onBackToParticipant: () => void;
  onLogout: () => void;
  wsConnected: boolean;
  firestoreConnected: boolean | null;
  isAdminAuthorized: boolean;
  notifications: AdminNotification[];
  unreadCount: number;
  notifDropdownOpen: boolean;
  onToggleNotif: () => void;
  onCloseNotif: () => void;
  notifDropdownRef: React.RefObject<HTMLDivElement | null>;
  formatDateTime: (iso: string) => string;
  totalSubmissionsCount: number;
  onQuickSearch?: () => void;
}

type NavGroupId = 'management' | 'analytics' | 'system';

const MANAGEMENT_ITEMS: Array<{
  id: string;
  tab?: AdminTabKey;
  action?: 'monitoring';
  label: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'questions',
    tab: 'questions',
    label: 'Kelola Soal',
    subtitle: 'Bank soal Kompetensi & Psychotest',
    icon: <BookOpen className="w-4 h-4 text-[#EA580C]" />,
  },
  {
    id: 'participants',
    tab: 'participants',
    label: 'Peserta & Divisi',
    subtitle: 'Daftar peserta per divisi kerja',
    icon: <Users className="w-4 h-4 text-[#6366F1]" />,
  },
  {
    id: 'monitoring',
    action: 'monitoring',
    label: 'Dashboard Monitoring',
    subtitle: 'Pantau sesi ujian peserta secara live',
    icon: <Activity className="w-4 h-4 text-[#16A34A]" />,
  },
];

const ANALYTICS_ITEMS: Array<{
  tab: AdminTabKey;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    tab: 'results',
    label: 'Hasil Ujian',
    subtitle: 'Tabel nilai, filter & audit jawaban',
    icon: <ClipboardList className="w-4 h-4 text-[#EA580C]" />,
  },
  {
    tab: 'reports',
    label: 'Laporan & Ekspor',
    subtitle: 'Ekspor Excel, CSV & PDF resmi',
    icon: <BarChart2 className="w-4 h-4 text-[#6366F1]" />,
  },
];

const SYSTEM_ITEMS: Array<{
  tab: AdminTabKey;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    tab: 'gas',
    label: 'Google Sheets & GAS',
    subtitle: 'Sinkronisasi otomatis spreadsheet',
    icon: <Database className="w-4 h-4 text-[#16A34A]" />,
  },
  {
    tab: 'firebase',
    label: 'Firebase Cloud',
    subtitle: 'Backup & audit Firestore real-time',
    icon: <Cloud className="w-4 h-4 text-[#6366F1]" />,
  },
  {
    tab: 'settings',
    label: 'Pengaturan & Biometrik',
    subtitle: 'Status ujian, password & fingerprint',
    icon: <Settings className="w-4 h-4 text-[#18181B] dark:text-[#F4F4F5]" />,
  },
  {
    tab: 'help',
    label: 'Bantuan & Panduan',
    subtitle: 'Referensi bobot & operasional sistem',
    icon: <HelpCircle className="w-4 h-4 text-[#EA580C]" />,
  },
];

export const AdminTopNavBar: React.FC<AdminTopNavBarProps> = ({
  activeTab,
  onSelectTab,
  onOpenMonitoring,
  onBackToParticipant,
  onLogout,
  wsConnected,
  firestoreConnected,
  isAdminAuthorized,
  notifications,
  unreadCount,
  notifDropdownOpen,
  onToggleNotif,
  onCloseNotif,
  notifDropdownRef,
  formatDateTime,
  totalSubmissionsCount,
  onQuickSearch,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [openMenu, setOpenMenu] = useState<NavGroupId | null>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const navGroupRef = useRef<HTMLDivElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  const activeTopGroup: 'dashboard' | NavGroupId =
    activeTab === 'questions' || activeTab === 'participants'
      ? 'management'
      : activeTab === 'results' || activeTab === 'reports'
      ? 'analytics'
      : activeTab === 'gas' ||
        activeTab === 'firebase' ||
        activeTab === 'settings' ||
        activeTab === 'help'
      ? 'system'
      : 'dashboard';

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (openMenu && navGroupRef.current && !navGroupRef.current.contains(target)) {
        setOpenMenu(null);
      }
      if (profileMenuOpen && profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setProfileMenuOpen(false);
        setMobileDrawerOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu, profileMenuOpen]);

  const handleSelectTab = (tab: AdminTabKey) => {
    onSelectTab(tab);
    setOpenMenu(null);
    setMobileDrawerOpen(false);
  };

  const pillSpring = prefersReducedMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 430, damping: 32, mass: 0.78 };

  return (
    <>
      <header className="sticky top-0 z-30 bg-[var(--kcic-header)] backdrop-blur-xl border-b border-[var(--kcic-border)] transition-colors duration-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4">
          {/* ZONE 1 (LEFT): Mobile Menu Trigger + Worktail-Style KCIC Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Buka menu navigasi admin"
              className="lg:hidden w-9 h-9 rounded-full bg-white dark:bg-[#1A1C21] border border-[var(--kcic-border)] text-[#18181B] dark:text-[#F4F4F5] flex items-center justify-center shadow-2xs"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('dashboard')}
              className="flex items-center gap-2.5 text-left rounded-full pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
              title="Kembali ke Dashboard Utama"
            >
              <div className="h-9 w-9 rounded-full bg-white border border-[var(--kcic-border)] shadow-2xs flex items-center justify-center p-1 overflow-hidden shrink-0">
                <img
                  src="/assets/aistudio/WHOOSH_ff6432c1.png"
                  alt="KCIC Whoosh"
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-[15px] font-extrabold tracking-tight text-[#18181B] dark:text-[#F4F4F5] whitespace-nowrap shrink-0">
                CUKER EMU
              </span>
            </button>
          </div>

          {/* ZONE 2 (CENTER): Worktail Floating Pill Navigation */}
          <div ref={navGroupRef} className="hidden lg:flex items-center">
            <nav
              aria-label="Navigasi Utama Administrator"
              className="kcic-pill-nav rounded-full p-1 inline-flex items-center gap-1"
            >
              {/* 1. Dashboard */}
              <button
                type="button"
                onClick={() => handleSelectTab('dashboard')}
                aria-current={activeTopGroup === 'dashboard' ? 'page' : undefined}
                className={`relative inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  activeTopGroup === 'dashboard'
                    ? 'text-white dark:text-[#18181B]'
                    : 'text-[#52525B] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-white'
                }`}
              >
                {activeTopGroup === 'dashboard' && (
                  <motion.span
                    layoutId="worktail-admin-top-pill"
                    transition={pillSpring}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full worktail-nav-pill"
                  />
                )}
                <LayoutDashboard className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">Dashboard</span>
              </button>

              {/* 2. Manajemen Ujian Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setOpenMenu((prev) => (prev === 'management' ? null : 'management'))
                  }
                  aria-expanded={openMenu === 'management'}
                  className={`relative inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    activeTopGroup === 'management'
                      ? 'text-white dark:text-[#18181B]'
                      : 'text-[#52525B] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-white'
                  }`}
                >
                  {activeTopGroup === 'management' && (
                    <motion.span
                      layoutId="worktail-admin-top-pill"
                      transition={pillSpring}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full worktail-nav-pill"
                    />
                  )}
                  <Users className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">Manajemen Ujian</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 relative z-10 transition-transform duration-150 ${
                      openMenu === 'management' ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {openMenu === 'management' && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.14 }}
                      className="neo-card-lg absolute left-0 mt-2.5 w-72 rounded-2xl p-1.5 z-50"
                    >
                      <div className="px-3 py-1.5 text-[11px] font-bold text-[var(--kcic-text-secondary)]">
                        Operasional Soal &amp; Peserta
                      </div>
                      <div className="space-y-0.5">
                        {MANAGEMENT_ITEMS.map((item) => {
                          const selected = item.tab ? activeTab === item.tab : false;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setOpenMenu(null);
                                if (item.action === 'monitoring') {
                                  onOpenMonitoring();
                                } else if (item.tab) {
                                  handleSelectTab(item.tab);
                                }
                              }}
                              className={`w-full flex items-start gap-2.5 px-3 py-2 rounded-xl text-left transition-colors ${
                                selected
                                  ? 'bg-[#18181B]/8 dark:bg-white/10 text-[#18181B] dark:text-white'
                                  : 'hover:bg-[#18181B]/5 dark:hover:bg-white/5 text-[#18181B] dark:text-[#F4F4F5]'
                              }`}
                            >
                              <div className="mt-0.5 shrink-0">{item.icon}</div>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold leading-tight flex items-center justify-between gap-2">
                                  <span>{item.label}</span>
                                  {item.action === 'monitoring' && (
                                    <span className="text-[10px] font-bold text-[#16A34A] dark:text-emerald-400">
                                      Live
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-[var(--kcic-text-secondary)] truncate">
                                  {item.subtitle}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* 3. Analitik Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setOpenMenu((prev) => (prev === 'analytics' ? null : 'analytics'))
                  }
                  aria-expanded={openMenu === 'analytics'}
                  className={`relative inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    activeTopGroup === 'analytics'
                      ? 'text-white dark:text-[#18181B]'
                      : 'text-[#52525B] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-white'
                  }`}
                >
                  {activeTopGroup === 'analytics' && (
                    <motion.span
                      layoutId="worktail-admin-top-pill"
                      transition={pillSpring}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full worktail-nav-pill"
                    />
                  )}
                  <BarChart2 className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">Analitik</span>
                  {totalSubmissionsCount > 0 && (
                    <span
                      className={`relative z-10 font-mono-nums text-[10px] font-extrabold px-1.5 py-0.2 rounded-full ${
                        activeTopGroup === 'analytics'
                          ? 'bg-white/20 text-white dark:bg-[#18181B]/15 dark:text-[#18181B]'
                          : 'bg-[#18181B]/8 dark:bg-white/10 text-[#18181B] dark:text-[#F4F4F5]'
                      }`}
                    >
                      {totalSubmissionsCount}
                    </span>
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 relative z-10 transition-transform duration-150 ${
                      openMenu === 'analytics' ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {openMenu === 'analytics' && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.14 }}
                      className="neo-card-lg absolute left-0 mt-2.5 w-72 rounded-2xl p-1.5 z-50"
                    >
                      <div className="px-3 py-1.5 text-[11px] font-bold text-[var(--kcic-text-secondary)]">
                        Hasil &amp; Pelaporan Evaluasi
                      </div>
                      <div className="space-y-0.5">
                        {ANALYTICS_ITEMS.map((item) => {
                          const selected = activeTab === item.tab;
                          return (
                            <button
                              key={item.tab}
                              type="button"
                              onClick={() => handleSelectTab(item.tab)}
                              className={`w-full flex items-start gap-2.5 px-3 py-2 rounded-xl text-left transition-colors ${
                                selected
                                  ? 'bg-[#18181B]/8 dark:bg-white/10 text-[#18181B] dark:text-white'
                                  : 'hover:bg-[#18181B]/5 dark:hover:bg-white/5 text-[#18181B] dark:text-[#F4F4F5]'
                              }`}
                            >
                              <div className="mt-0.5 shrink-0">{item.icon}</div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold leading-tight">{item.label}</div>
                                <div className="text-[11px] text-[var(--kcic-text-secondary)] truncate">
                                  {item.subtitle}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* 4. Pengaturan & Sistem Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu((prev) => (prev === 'system' ? null : 'system'))}
                  aria-expanded={openMenu === 'system'}
                  className={`relative inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    activeTopGroup === 'system'
                      ? 'text-white dark:text-[#18181B]'
                      : 'text-[#52525B] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-white'
                  }`}
                >
                  {activeTopGroup === 'system' && (
                    <motion.span
                      layoutId="worktail-admin-top-pill"
                      transition={pillSpring}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full worktail-nav-pill"
                    />
                  )}
                  <Settings className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">Pengaturan</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 relative z-10 transition-transform duration-150 ${
                      openMenu === 'system' ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {openMenu === 'system' && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.14 }}
                      className="neo-card-lg absolute right-0 mt-2.5 w-72 rounded-2xl p-1.5 z-50"
                    >
                      <div className="px-3 py-1.5 text-[11px] font-bold text-[var(--kcic-text-secondary)]">
                        Integrasi Cloud &amp; Keamanan
                      </div>
                      <div className="space-y-0.5">
                        {SYSTEM_ITEMS.map((item) => {
                          const selected = activeTab === item.tab;
                          return (
                            <button
                              key={item.tab}
                              type="button"
                              onClick={() => handleSelectTab(item.tab)}
                              className={`w-full flex items-start gap-2.5 px-3 py-2 rounded-xl text-left transition-colors ${
                                selected
                                  ? 'bg-[#18181B]/8 dark:bg-white/10 text-[#18181B] dark:text-white'
                                  : 'hover:bg-[#18181B]/5 dark:hover:bg-white/5 text-[#18181B] dark:text-[#F4F4F5]'
                              }`}
                            >
                              <div className="mt-0.5 shrink-0">{item.icon}</div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold leading-tight">{item.label}</div>
                                <div className="text-[11px] text-[var(--kcic-text-secondary)] truncate">
                                  {item.subtitle}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </nav>
          </div>

          {/* ZONE 3 (RIGHT): Search, Cloud/WS Status, Theme, Notification, Profile Popover */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Quick Search Icon */}
            <button
              type="button"
              onClick={() => {
                if (onQuickSearch) {
                  onQuickSearch();
                } else {
                  handleSelectTab('results');
                }
              }}
              title="Cari Data Peserta"
              aria-label="Cari Data Peserta"
              className="w-9 h-9 rounded-full bg-white dark:bg-[#1A1C21] border border-[var(--kcic-border)] hover:border-[var(--kcic-border-strong)] text-[#18181B] dark:text-[#F4F4F5] flex items-center justify-center transition-colors shadow-2xs"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Live Cloud & WebSocket Compact Button */}
            <button
              type="button"
              onClick={() => handleSelectTab('firebase')}
              title={`WebSocket: ${wsConnected ? 'Terhubung' : 'Menghubungkan'} · Cloud Firestore: ${
                isAdminAuthorized ? 'Tersinkron' : firestoreConnected ? 'Siap' : 'Cek Koneksi'
              }`}
              aria-label="Status Koneksi Cloud dan Real-Time"
              className="hidden xl:inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-white dark:bg-[#1A1C21] border border-[var(--kcic-border)] hover:border-[var(--kcic-border-strong)] text-[11px] font-bold text-[#18181B] dark:text-[#F4F4F5] transition-colors whitespace-nowrap shadow-2xs"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  wsConnected ? 'bg-[#16A34A]' : 'bg-amber-500'
                }`}
              />
              <span>{wsConnected ? 'Live' : 'Sync'}</span>
              <span className="text-[var(--kcic-border-strong)]" aria-hidden="true">
                ·
              </span>
              <Cloud
                className={`w-3.5 h-3.5 ${
                  firestoreConnected
                    ? isAdminAuthorized
                      ? 'text-[#16A34A]'
                      : 'text-[#6366F1]'
                    : 'text-amber-500'
                }`}
              />
              <span className="text-[var(--kcic-text-secondary)]">
                {isAdminAuthorized ? 'Cloud' : firestoreConnected ? 'Siap' : 'Offline'}
              </span>
            </button>

            <ThemeSwitcher compact />

            {/* Notification Bell */}
            <div ref={notifDropdownRef} className="relative">
              <button
                type="button"
                onClick={onToggleNotif}
                className="relative w-9 h-9 rounded-full bg-white dark:bg-[#1A1C21] border border-[var(--kcic-border)] hover:border-[var(--kcic-border-strong)] text-[#18181B] dark:text-[#F4F4F5] flex items-center justify-center transition-colors shadow-2xs"
                title="Notifikasi Pengumpulan Ujian"
                aria-label="Notifikasi Pengumpulan Ujian"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#EA580C] text-white text-[10px] font-extrabold flex items-center justify-center font-mono-nums shadow-xs">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifDropdownOpen && (
                <div className="neo-card-lg absolute right-0 mt-2.5 w-80 rounded-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[var(--kcic-border)] flex items-center justify-between bg-[var(--kcic-card-2)]">
                    <span className="text-xs font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                      Notifikasi Pengumpulan Real-Time
                    </span>
                    <button
                      type="button"
                      onClick={onCloseNotif}
                      aria-label="Tutup notifikasi"
                      className="text-[var(--kcic-text-secondary)] hover:text-[#18181B] dark:hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[var(--kcic-border)]">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs text-[var(--kcic-text-secondary)] text-center">
                        Belum ada notifikasi pengumpulan baru pada sesi ini.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="px-4 py-3 text-xs">
                          <div className="flex items-center justify-between font-bold text-[#18181B] dark:text-[#F4F4F5]">
                            <span>{n.nama}</span>
                            <span
                              className={`font-mono-nums ${
                                n.statusKelulusan === 'LULUS'
                                  ? 'text-[#16A34A] dark:text-emerald-400'
                                  : 'text-[#E10600] dark:text-rose-400'
                              }`}
                            >
                              {n.nilaiAkhir.toFixed(2)}% ({n.statusKelulusan})
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--kcic-text-secondary)] mt-0.5">
                            NIPKWT {n.nipkwt} · Divisi {n.divisi} · {formatDateTime(n.submittedAt)}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Admin Profile Avatar & Account Menu */}
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-expanded={profileMenuOpen}
                aria-label="Menu Akun Administrator"
                title="Menu Akun Administrator"
                className="h-9 pl-1.5 pr-2.5 rounded-full bg-white dark:bg-[#1A1C21] border border-[var(--kcic-border)] hover:border-[var(--kcic-border-strong)] inline-flex items-center gap-1.5 transition-colors shadow-2xs"
              >
                <span className="w-6 h-6 rounded-full bg-[#18181B] dark:bg-[#F4F3EE] text-white dark:text-[#18181B] text-[10px] font-extrabold flex items-center justify-center">
                  AD
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[var(--kcic-text-secondary)] transition-transform duration-150 ${
                    profileMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {profileMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.14 }}
                    className="neo-card-lg absolute right-0 mt-2.5 w-60 rounded-2xl p-1.5 z-50"
                  >
                    <div className="px-3 py-2 border-b border-[var(--kcic-border)] mb-1">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#EA580C] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[#18181B] dark:text-[#F4F4F5] truncate">
                            Administrator KCIC
                          </div>
                          <div className="text-[11px] text-[var(--kcic-text-secondary)] truncate">
                            CUKER EMU TA.2026
                          </div>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onBackToParticipant();
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] hover:bg-[#18181B]/5 dark:hover:bg-white/5 transition-colors"
                    >
                      <span>Buka Portal Peserta</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[var(--kcic-text-secondary)]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onOpenMonitoring();
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] hover:bg-[#18181B]/5 dark:hover:bg-white/5 transition-colors"
                    >
                      <span>Dashboard Monitoring</span>
                      <Activity className="w-3.5 h-3.5 text-[#16A34A]" />
                    </button>

                    <div className="my-1 border-t border-[var(--kcic-border)]" />

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onLogout();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-[#E10600] dark:text-rose-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Keluar Sesi Admin</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* MOBILE / TABLET SLIDE-OVER NAVIGATION DRAWER */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 lg:hidden bg-black/50 backdrop-blur-xs flex"
          >
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="w-72 max-w-[85vw] h-full bg-[#FBFBF9] dark:bg-[#111215] border-r border-[var(--kcic-border)] flex flex-col justify-between p-4 overflow-y-auto"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--kcic-border)]">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-full bg-white border border-[var(--kcic-border)] flex items-center justify-center p-1">
                      <img
                        src="/assets/aistudio/WHOOSH_ff6432c1.png"
                        alt="Logo KCIC"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                        CUKER EMU
                      </div>
                      <div className="text-[11px] font-semibold text-[var(--kcic-text-secondary)]">
                        KAI Services &amp; KCIC
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileDrawerOpen(false)}
                    aria-label="Tutup menu"
                    className="p-1.5 rounded-full text-[var(--kcic-text-secondary)] hover:text-[#18181B] dark:hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => handleSelectTab('dashboard')}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                      activeTab === 'dashboard'
                        ? 'bg-[#18181B] text-white dark:bg-[#F4F3EE] dark:text-[#18181B]'
                        : 'text-[#18181B] dark:text-[#F4F4F5] hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Dashboard</span>
                  </button>
                </div>

                <div>
                  <div className="px-2 mb-1.5 text-[11px] font-bold text-[var(--kcic-text-secondary)]">
                    Manajemen Ujian
                  </div>
                  <div className="space-y-1">
                    {MANAGEMENT_ITEMS.map((item) => {
                      const isActive = item.tab ? activeTab === item.tab : false;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setMobileDrawerOpen(false);
                            if (item.action === 'monitoring') {
                              onOpenMonitoring();
                            } else if (item.tab) {
                              handleSelectTab(item.tab);
                            }
                          }}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                            isActive
                              ? 'bg-[#18181B] text-white dark:bg-[#F4F3EE] dark:text-[#18181B]'
                              : 'text-[#18181B] dark:text-[#F4F4F5] hover:bg-black/5 dark:hover:bg-white/5'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            {item.icon}
                            <span>{item.label}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="px-2 mb-1.5 text-[11px] font-bold text-[var(--kcic-text-secondary)]">
                    Analitik &amp; Laporan
                  </div>
                  <div className="space-y-1">
                    {ANALYTICS_ITEMS.map((item) => {
                      const isActive = activeTab === item.tab;
                      return (
                        <button
                          key={item.tab}
                          type="button"
                          onClick={() => handleSelectTab(item.tab)}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                            isActive
                              ? 'bg-[#18181B] text-white dark:bg-[#F4F3EE] dark:text-[#18181B]'
                              : 'text-[#18181B] dark:text-[#F4F4F5] hover:bg-black/5 dark:hover:bg-white/5'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            {item.icon}
                            <span>{item.label}</span>
                          </span>
                          {item.tab === 'results' && totalSubmissionsCount > 0 && (
                            <span className="font-mono-nums text-[10px] px-1.5 py-0.5 rounded-full bg-black/10 dark:bg-white/15">
                              {totalSubmissionsCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="px-2 mb-1.5 text-[11px] font-bold text-[var(--kcic-text-secondary)]">
                    Integrasi &amp; Pengaturan
                  </div>
                  <div className="space-y-1">
                    {SYSTEM_ITEMS.map((item) => {
                      const isActive = activeTab === item.tab;
                      return (
                        <button
                          key={item.tab}
                          type="button"
                          onClick={() => handleSelectTab(item.tab)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                            isActive
                              ? 'bg-[#18181B] text-white dark:bg-[#F4F3EE] dark:text-[#18181B]'
                              : 'text-[#18181B] dark:text-[#F4F4F5] hover:bg-black/5 dark:hover:bg-white/5'
                          }`}
                        >
                          {item.icon}
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--kcic-border)] space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    onBackToParticipant();
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#18181B] dark:bg-[#F4F3EE] text-white dark:text-[#18181B] text-xs font-bold"
                >
                  Buka Portal Peserta
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-red-200 dark:border-red-900/50 text-[#E10600] dark:text-rose-400 text-xs font-bold hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar Admin
                </button>
              </div>
            </motion.aside>
            <div className="flex-1" onClick={() => setMobileDrawerOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
