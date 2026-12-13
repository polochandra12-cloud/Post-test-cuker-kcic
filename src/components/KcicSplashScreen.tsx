import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

const SPLASH_SESSION_KEY = 'kcic_v21_splash_seen';

export const KcicSplashScreen: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return sessionStorage.getItem(SPLASH_SESSION_KEY) !== '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!visible) return;
    const durationMs = prefersReducedMotion ? 100 : 380;
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
      } catch {
        // Ignore storage error
      }
      setVisible(false);
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [visible, prefersReducedMotion]);

  const handleSkip = () => {
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // Ignore storage error
    }
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="kcic-splash-overlay"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.22, ease: [0.16, 1, 0.3, 1] }}
          onClick={handleSkip}
          role="status"
          aria-live="polite"
          aria-label="Memuat sistem KCIC"
          className="fixed inset-0 z-[120] kcic-splash-bg flex flex-col items-center justify-center p-6 select-none cursor-pointer"
        >
          {/* Subtle high-speed accent lines */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-[#0B1F44]/25 blur-3xl" />
          </div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex flex-col items-center text-center max-w-xs"
          >
            <div className="px-5 py-3 rounded-2xl bg-white shadow-[0_18px_40px_-10px_rgba(11,31,68,0.4)] border border-white/60 mb-5">
              <img
                src="/assets/aistudio/WHOOSH_ff6432c1.png"
                alt="KCIC Whoosh"
                width={48}
                height={48}
                decoding="async"
                className="h-10 sm:h-12 w-auto object-contain"
              />
            </div>

            <div className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              CUKER EMU TA.2026
            </div>
            <p className="text-xs sm:text-sm font-semibold text-white/90 mt-1 tracking-wide">
              KAI Services · KCIC Enterprise System
            </p>
            <span className="mt-4 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-white/80">
              Faster · Smarter · Better
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
