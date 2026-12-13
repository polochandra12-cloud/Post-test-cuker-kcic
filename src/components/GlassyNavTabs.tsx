import React, { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export interface GlassyNavTabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: number | string;
  title?: string;
  hideLabelOnMobile?: boolean;
}

interface GlassyNavTabsProps {
  items: GlassyNavTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel: string;
  variant?: 'glass' | 'dark-glass' | 'worktail';
  selectionMode?: 'nav' | 'toggle';
  size?: 'xs' | 'sm' | 'md';
  fullWidth?: boolean;
  layoutId?: string;
  className?: string;
}

export const GlassyNavTabs: React.FC<GlassyNavTabsProps> = ({
  items,
  activeId,
  onChange,
  ariaLabel,
  variant = 'glass',
  selectionMode = 'toggle',
  size = 'sm',
  fullWidth = false,
  layoutId,
  className = '',
}) => {
  const autoId = useId();
  const prefersReducedMotion = useReducedMotion();
  const resolvedLayoutId = layoutId || `glassy-nav-pill-${autoId}`;

  const isDarkGlass = variant === 'dark-glass';
  const isWorktail = variant === 'worktail';
  const trackClass = isWorktail
    ? 'worktail-nav-track'
    : isDarkGlass
    ? 'kcic-glass-nav-dark-track'
    : 'kcic-glass-nav-track';
  const pillClass = isWorktail
    ? 'worktail-nav-pill'
    : isDarkGlass
    ? 'kcic-glass-nav-dark-pill'
    : 'kcic-glass-nav-pill';

  const paddingClass =
    size === 'xs'
      ? 'px-2.5 py-1 text-[11px]'
      : size === 'md'
      ? 'px-3.5 py-2 text-xs'
      : 'px-3 py-1.5 text-xs';

  const containerClass = `${trackClass} ${
    fullWidth ? 'grid w-full' : 'inline-flex items-center max-w-full overflow-x-auto'
  } gap-1 p-1 rounded-full ${className}`;

  const gridStyle = fullWidth
    ? { gridTemplateColumns: `repeat(${Math.max(1, items.length)}, minmax(0, 1fr))` }
    : undefined;

  const content = items.map((item) => {
    const isActive = item.id === activeId;

    const textClass =
      isWorktail || isDarkGlass
        ? isActive
          ? 'text-white dark:text-[#18181B]'
          : 'text-[#52525B] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-white'
        : isActive
        ? 'text-[#18181B] dark:text-white'
        : 'text-[#6B7280] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-white';

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onChange(item.id)}
        title={item.title ?? item.label}
        aria-current={selectionMode === 'nav' && isActive ? 'page' : undefined}
        aria-pressed={selectionMode === 'toggle' ? isActive : undefined}
        className={`relative inline-flex items-center justify-center gap-1.5 rounded-full font-bold transition-colors duration-200 whitespace-nowrap shrink-0 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] ${paddingClass} ${textClass}`}
      >
        {isActive && (
          <motion.span
            layoutId={resolvedLayoutId}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 430, damping: 32, mass: 0.78 }
            }
            aria-hidden="true"
            className={`absolute inset-0 rounded-full ${pillClass}`}
          />
        )}

        <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
          {item.icon && (
            <span
              aria-hidden="true"
              className={`shrink-0 transition-transform duration-200 ${
                isActive ? 'scale-105' : ''
              }`}
            >
              {item.icon}
            </span>
          )}
          <span className={item.hideLabelOnMobile ? 'hidden lg:inline' : ''}>{item.label}</span>
          {item.badge !== undefined && (
            <span
              className={`font-mono-nums text-[10px] font-extrabold px-1.5 py-0.2 rounded-full ${
                isWorktail || isDarkGlass
                  ? isActive
                    ? 'bg-white/20 text-white dark:bg-[#18181B]/15 dark:text-[#18181B]'
                    : 'bg-[#18181B]/8 dark:bg-white/10 text-[#52525B] dark:text-[#A1A1AA]'
                  : isActive
                  ? 'bg-[#18181B]/10 dark:bg-white/20 text-[#18181B] dark:text-white'
                  : 'bg-[#18181B]/7 dark:bg-white/10 text-[#52525B] dark:text-[#A1A1AA]'
              }`}
            >
              {item.badge}
            </span>
          )}
        </span>
      </button>
    );
  });

  if (selectionMode === 'nav') {
    return (
      <nav aria-label={ariaLabel} className={containerClass} style={gridStyle}>
        {content}
      </nav>
    );
  }

  return (
    <div role="group" aria-label={ariaLabel} className={containerClass} style={gridStyle}>
      {content}
    </div>
  );
};
