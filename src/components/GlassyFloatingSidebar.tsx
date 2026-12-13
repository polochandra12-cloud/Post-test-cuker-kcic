import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  BarChart2,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Cloud,
  Database,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { BrandLogoSidebar, BrandMarkCompact, TrainSidebarBanner } from './BrandMark.tsx';

export type AdminTabKey =
  | 'dashboard'
  | 'questions'
  | 'results'
  | 'participants'
  | 'reports'
  | 'gas'
  | 'firebase'
  | 'settings'
  | 'help';

interface SidebarNavItem {
  id: string;
  tab?: AdminTabKey;
  action?: 'monitoring';
  label: string;
  icon: React.ReactNode;
}

interface SidebarNavGroup {
  title: string;
  items: SidebarNavItem[];
}

const SIDEBAR_GROUPS: SidebarNavGroup[] = [
  {
    title: 'MAIN MENU',
    items: [
      {
        id: 'dashboard',
        tab: 'dashboard',
        label: 'Dashboard',
        icon: <LayoutDashboard className="w-[18px] h-[18px]" />,
      },
    ],
  },
  {
    title: 'MANAJEMEN UJIAN',
    items: [
      {
        id: 'questions',
        tab: 'questions',
        label: 'Kelola Soal',
        icon: <BookOpen className="w-[18px] h-[18px]" />,
      },
      {
        id: 'participants',
        tab: 'participants',
        label: 'Peserta',
        icon: <Users className="w-[18px] h-[18px]" />,
      },
      {
        id: 'monitoring',
        action: 'monitoring',
        label: 'Dashboard Monitoring',
        icon: <Activity className="w-[18px] h-[18px]" />,
      },
    ],
  },
  {
    title: 'DATA DAN LAPORAN',
    items: [
      {
        id: 'results',
        tab: 'results',
        label: 'Hasil Ujian',
        icon: <ClipboardList className="w-[18px] h-[18px]" />,
      },
      {
        id: 'reports',
        tab: 'reports',
        label: 'Laporan',
        icon: <BarChart2 className="w-[18px] h-[18px]" />,
      },
      {
        id: 'gas',
        tab: 'gas',
        label: 'Google Sheets & GAS',
        icon: <Database className="w-[18px] h-[18px]" />,
      },
      {
        id: 'firebase',
        tab: 'firebase',
        label: 'Firebase Cloud',
        icon: <Cloud className="w-[18px] h-[18px]" />,
      },
    ],
  },
  {
    title: 'PENGATURAN',
    items: [
      {
        id: 'settings',
        tab: 'settings',
        label: 'Pengaturan',
        icon: <Settings className="w-[18px] h-[18px]" />,
      },
      {
        id: 'help',
        tab: 'help',
        label: 'Bantuan',
        icon: <HelpCircle className="w-[18px] h-[18px]" />,
      },
    ],
  },
];

const SIDEBAR_COLLAPSED_KEY = 'kcic_sidebar_collapsed';

function readInitialCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
    if (saved === 'true') return true;
    if (saved === 'false') return false;
    return window.innerWidth >= 768 && window.innerWidth < 1100;
  } catch {
    return false;
  }
}

interface TooltipState {
  label: string;
  group?: string;
  top: number;
}

interface GlassyFloatingSidebarProps {
  activeTab: AdminTabKey;
  onSelectTab: (tab: AdminTabKey) => void;
  onOpenMonitoring: () => void;
  onLogout: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const GlassyFloatingSidebar: React.FC<GlassyFloatingSidebarProps> = ({
  activeTab,
  onSelectTab,
  onOpenMonitoring,
  onLogout,
  mobileOpen,
  onCloseMobile,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(readInitialCollapsed);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const asideRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed));
    } catch {
      // Ignore storage error
    }
  }, [collapsed]);

  useEffect(() => {
    if (!collapsed) {
      setTooltip(null);
    }
  }, [collapsed]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const showCompactTooltip = (
    el: HTMLElement | null,
    label: string,
    group?: string
  ) => {
    if (!collapsed || mobileOpen || !el || !asideRef.current) return;
    const asideRect = asideRef.current.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    setTooltip({
      label,
      group,
      top: elRect.top - asideRect.top + elRect.height / 2,
    });
  };

  const hideCompactTooltip = () => {
    setTooltip(null);
  };

  const isCompactDesktop = collapsed && !mobileOpen;

  const handleToggleCollapse = () => {
    setCollapsed((prev) => !prev);
    setTooltip(null);
  };

  return (
    <>
      {/* Mobile / Android Slide-in Drawer Backdrop */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="sidebar-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onCloseMobile}
            aria-hidden="true"
            className="fixed inset-0 z-40 bg-[#071B49]/45 dark:bg-black/65 backdrop-blur-xs md:hidden"
          />
        )}
      </AnimatePresence>

      {/* Glassy Floating Sidebar V10 Shell */}
      <aside
        ref={asideRef}
        aria-label="Navigasi Administrator KCIC"
        className={`glass-sidebar-shell fixed md:sticky top-2.5 md:top-3 left-2.5 md:left-0 z-50 h-[calc(100vh-1.25rem)] md:h-[calc(100vh-1.5rem)] md:my-3 md:ml-3 rounded-2xl flex flex-col justify-between shrink-0 ${
          mobileOpen
            ? 'translate-x-0 w-[272px]'
            : '-translate-x-[calc(100%+1.5rem)] md:translate-x-0'
        } ${isCompactDesktop ? 'md:w-[78px]' : 'md:w-[264px]'}`}
      >
        {/* Desktop/Tablet Expand & Collapse Floating Edge Control */}
        <button
          type="button"
          onClick={handleToggleCollapse}
          onMouseEnter={(e) =>
            showCompactTooltip(
              e.currentTarget,
              isCompactDesktop ? 'Perluas Sidebar' : 'Ciutkan Sidebar'
            )
          }
          onMouseLeave={hideCompactTooltip}
          onFocus={(e) =>
            showCompactTooltip(
              e.currentTarget,
              isCompactDesktop ? 'Perluas Sidebar' : 'Ciutkan Sidebar'
            )
          }
          onBlur={hideCompactTooltip}
          aria-label={isCompactDesktop ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
          title={isCompactDesktop ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
          className="hidden md:flex items-center justify-center absolute -right-3.5 top-7 z-30 w-7 h-7 rounded-full bg-white dark:bg-[#172542] border border-[#E2E8F0] dark:border-[#293957] text-[#071B49] dark:text-[#F4F7FF] hover:text-[#1455B8] dark:hover:text-[#3678F6] hover:border-[#1455B8] dark:hover:border-[#3678F6] shadow-md transition-all duration-200 hover:scale-105 active:scale-95"
        >
          {isCompactDesktop ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>

        {/* Unclipped Floating Tooltip for Compact Mode */}
        <AnimatePresence>
          {isCompactDesktop && tooltip && (
            <motion.div
              key={tooltip.label}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              style={{ top: tooltip.top }}
              className="pointer-events-none hidden md:flex items-center -translate-y-1/2 absolute left-[calc(100%+12px)] z-[80]"
            >
              <div className="relative px-3 py-2 rounded-xl bg-[#071B49] dark:bg-[#1D2D4C] text-white border border-white/15 dark:border-[#3678F6]/40 shadow-xl whitespace-nowrap">
                <span
                  aria-hidden="true"
                  className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 bg-[#071B49] dark:bg-[#1D2D4C] border-l border-b border-white/15 dark:border-[#3678F6]/40"
                />
                {tooltip.group && (
                  <div className="text-[9px] font-bold uppercase tracking-wider text-blue-200/80 mb-0.5">
                    {tooltip.group}
                  </div>
                )}
                <div className="text-xs font-semibold leading-none">{tooltip.label}</div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Top Brand + Scrollable Navigation */}
        <div className="flex flex-col flex-1 min-h-0 p-3">
          {/* Sidebar Brand Header */}
          <div
            className={`flex items-center pb-3.5 mb-2 border-b border-white/12 transition-all duration-200 ${
              isCompactDesktop ? 'justify-center px-0' : 'justify-between px-1'
            }`}
          >
            {isCompactDesktop ? <BrandMarkCompact /> : <BrandLogoSidebar />}

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup menu navigasi"
              className="md:hidden p-2 rounded-xl text-blue-100 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Grouped Menu */}
          <nav
            aria-label="Menu Utama Admin"
            data-lenis-prevent
            className="flex-1 overflow-y-auto overflow-x-hidden pr-0.5 py-1 space-y-4"
          >
            {SIDEBAR_GROUPS.map((group, groupIndex) => (
              <div key={group.title}>
                {isCompactDesktop ? (
                  groupIndex > 0 && (
                    <div
                      aria-hidden="true"
                      className="w-7 h-px bg-white/15 mx-auto mb-2.5"
                    />
                  )
                ) : (
                  <div className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-200/65 select-none">
                    {group.title}
                  </div>
                )}

                <div className="space-y-1">
                  {group.items.map((item) => {
                    const isActive = item.tab ? activeTab === item.tab : false;
                    const isMonitoringAction = item.action === 'monitoring';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          hideCompactTooltip();
                          if (isMonitoringAction) {
                            onCloseMobile();
                            onOpenMonitoring();
                          } else if (item.tab) {
                            onSelectTab(item.tab);
                            onCloseMobile();
                          }
                        }}
                        onMouseEnter={(e) =>
                          showCompactTooltip(e.currentTarget, item.label, group.title)
                        }
                        onMouseLeave={hideCompactTooltip}
                        onFocus={(e) =>
                          showCompactTooltip(e.currentTarget, item.label, group.title)
                        }
                        onBlur={hideCompactTooltip}
                        aria-current={isActive ? 'page' : undefined}
                        className={`group relative w-full flex items-center rounded-xl transition-colors duration-200 min-h-[42px] ${
                          isCompactDesktop ? 'justify-center px-0 py-2' : 'gap-3 px-3 py-2.5'
                        } ${
                          isActive
                            ? 'text-white'
                            : isMonitoringAction
                            ? 'text-white bg-white/8 hover:bg-white/14 border border-white/15'
                            : 'text-blue-100/85 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {/* Sliding Glassy Active Capsule */}
                        {!isMonitoringAction && isActive && (
                          <motion.span
                            layoutId="kcic-sidebar-active-pill"
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }
                            }
                            aria-hidden="true"
                            className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#1455B8]/95 to-[#2563EB]/95 dark:from-[#3678F6]/95 dark:to-[#1D4ED8]/95 border border-white/25 backdrop-blur-md shadow-[0_10px_24px_-6px_rgba(37,99,235,0.7),inset_0_1px_0_rgba(255,255,255,0.34)]"
                          />
                        )}

                        {/* Active KCIC Red Accent Bar */}
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute z-10 left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#E31837]"
                          />
                        )}

                        <span
                          className={`relative z-10 shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                            isActive
                              ? 'text-white'
                              : isMonitoringAction
                              ? 'text-[#60A5FA]'
                              : 'text-blue-200/75 group-hover:text-white'
                          }`}
                        >
                          {item.icon}
                        </span>

                        {!isCompactDesktop && (
                          <span className="relative z-10 text-[13px] font-semibold tracking-tight whitespace-nowrap truncate">
                            {item.label}
                          </span>
                        )}

                        {!isCompactDesktop && isMonitoringAction && (
                          <span className="relative z-10 ml-auto inline-flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#E31837] text-white shadow-xs">
                            Live
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Enterprise Train Banner + Administrator Profile Footer */}
        <div className="p-3 pt-2 border-t border-white/12 space-y-2.5">
          {!isCompactDesktop && (
            <div className="hidden sm:block">
              <TrainSidebarBanner />
            </div>
          )}

          {isCompactDesktop ? (
            <div className="flex flex-col items-center gap-2">
              <div
                tabIndex={0}
                role="img"
                aria-label="Administrator — CUKER EMU TA.2026"
                onMouseEnter={(e) =>
                  showCompactTooltip(e.currentTarget, 'Administrator', 'CUKER EMU TA.2026')
                }
                onMouseLeave={hideCompactTooltip}
                onFocus={(e) =>
                  showCompactTooltip(e.currentTarget, 'Administrator', 'CUKER EMU TA.2026')
                }
                onBlur={hideCompactTooltip}
                className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#071B49] border border-white/20 text-white flex items-center justify-center shadow-sm cursor-default select-none"
              >
                <Shield className="w-4 h-4" />
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-[#071B49]"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  hideCompactTooltip();
                  onLogout();
                }}
                onMouseEnter={(e) => showCompactTooltip(e.currentTarget, 'Logout')}
                onMouseLeave={hideCompactTooltip}
                onFocus={(e) => showCompactTooltip(e.currentTarget, 'Logout')}
                onBlur={hideCompactTooltip}
                aria-label="Logout"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-red-300 hover:text-white hover:bg-[#E31837]/80 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-white/8 border border-white/12">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#071B49] border border-white/20 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Shield className="w-4 h-4" />
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-[#071B49]"
                  />
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="text-xs font-bold text-white truncate">
                    Administrator
                  </div>
                  <div className="text-[10px] font-medium text-blue-200/80 truncate">
                    KCIC Enterprise
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  onLogout();
                }}
                title="Logout Administrator"
                aria-label="Logout Administrator"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-200 hover:text-white hover:bg-[#E31837]/80 transition-colors shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
