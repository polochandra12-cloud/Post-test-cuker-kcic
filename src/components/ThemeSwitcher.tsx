import React, { useEffect, useRef, useState } from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { GlassyNavTabs } from './GlassyNavTabs.tsx';
import { type ThemeMode, useTheme } from './ThemeContext.tsx';

interface ThemeOption {
  value: ThemeMode;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}

const THEME_OPTIONS: ThemeOption[] = [
  {
    value: 'light',
    label: 'Light Mode',
    shortLabel: 'Light',
    icon: <Sun className="w-3.5 h-3.5" />,
  },
  {
    value: 'dark',
    label: 'Dark Mode',
    shortLabel: 'Dark',
    icon: <Moon className="w-3.5 h-3.5" />,
  },
  {
    value: 'system',
    label: 'System / Automatic',
    shortLabel: 'Auto',
    icon: <Monitor className="w-3.5 h-3.5" />,
  },
];

interface ThemeSwitcherProps {
  compact?: boolean;
}

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({ compact = false }) => {
  const { themeMode, resolvedTheme, setThemeMode } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const currentOption = THEME_OPTIONS.find((o) => o.value === themeMode) || THEME_OPTIONS[0];

  if (compact) {
    return (
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Pengaturan Tema Tampilan"
          aria-haspopup="menu"
          aria-expanded={open}
          title={`Tema: ${currentOption.label}`}
          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-[#E2E8F0] dark:border-[#293957] bg-[#F8FAFC] dark:bg-[#1D2D4C] hover:bg-slate-100 dark:hover:bg-[#24365A] text-xs font-semibold text-[#071B49] dark:text-[#F4F7FF] transition-colors whitespace-nowrap"
        >
          <span className="text-[#1455B8] dark:text-[#3678F6]">
            {themeMode === 'system' ? (
              resolvedTheme === 'dark' ? (
                <Moon className="w-3.5 h-3.5" />
              ) : (
                <Sun className="w-3.5 h-3.5" />
              )
            ) : (
              currentOption.icon
            )}
          </span>
          <span className="hidden sm:inline">{currentOption.shortLabel}</span>
        </button>

        {open && (
          <div
            role="menu"
            className="absolute right-0 mt-2 w-48 rounded-xl border border-[#E2E8F0] dark:border-[#293957] bg-white/95 dark:bg-[#172542]/95 backdrop-blur-xl shadow-xl p-1.5 z-50"
          >
            <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A6C4]">
              Tema Tampilan
            </div>
            {THEME_OPTIONS.map((opt) => {
              const active = themeMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    setThemeMode(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#1455B8]/10 dark:bg-[#3678F6]/20 text-[#1455B8] dark:text-[#F4F7FF]'
                      : 'text-[#071B49] dark:text-[#F4F7FF] hover:bg-slate-100 dark:hover:bg-[#1D2D4C]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className={active ? 'text-[#1455B8] dark:text-[#3678F6]' : 'text-[#64748B] dark:text-[#94A6C4]'}>
                      {opt.icon}
                    </span>
                    <span>{opt.label}</span>
                  </span>
                  {active && <Check className="w-3.5 h-3.5 text-[#1455B8] dark:text-[#3678F6]" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      {/* Desktop/Tablet Inline Glassy Navigation Tabs V7 */}
      <div className="hidden sm:block">
        <GlassyNavTabs
          ariaLabel="Pilih Tema Tampilan"
          selectionMode="toggle"
          variant="glass"
          size="xs"
          activeId={themeMode}
          onChange={(id) => setThemeMode(id as ThemeMode)}
          items={THEME_OPTIONS.map((opt) => ({
            id: opt.value,
            label: opt.shortLabel,
            icon: opt.icon,
            title: opt.label,
            hideLabelOnMobile: true,
          }))}
        />
      </div>

      {/* Mobile Compact Dropdown Trigger */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Pengaturan Tema Tampilan"
        aria-haspopup="menu"
        aria-expanded={open}
        title={`Tema: ${currentOption.label}`}
        className="sm:hidden inline-flex items-center justify-center p-2 rounded-lg border border-[#E2E8F0] dark:border-[#293957] bg-[#F8FAFC] dark:bg-[#1D2D4C] text-[#071B49] dark:text-[#F4F7FF]"
      >
        <span className="text-[#1455B8] dark:text-[#3678F6]">
          {themeMode === 'system' ? (
            resolvedTheme === 'dark' ? (
              <Moon className="w-4 h-4" />
            ) : (
              <Sun className="w-4 h-4" />
            )
          ) : (
            currentOption.icon
          )}
        </span>
      </button>

      {open && (
        <div
          role="menu"
          className="sm:hidden absolute right-0 mt-2 w-48 rounded-xl border border-[#E2E8F0] dark:border-[#293957] bg-white/95 dark:bg-[#172542]/95 backdrop-blur-xl shadow-xl p-1.5 z-50"
        >
          <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A6C4]">
            Tema Tampilan
          </div>
          {THEME_OPTIONS.map((opt) => {
            const active = themeMode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setThemeMode(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#1455B8]/10 dark:bg-[#3678F6]/20 text-[#1455B8] dark:text-[#F4F7FF]'
                    : 'text-[#071B49] dark:text-[#F4F7FF] hover:bg-slate-100 dark:hover:bg-[#1D2D4C]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span>{opt.icon}</span>
                  <span>{opt.label}</span>
                </span>
                {active && <Check className="w-3.5 h-3.5 text-[#1455B8] dark:text-[#3678F6]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
