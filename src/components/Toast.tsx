import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastVariant = 'success' | 'info' | 'warning' | 'error';

export interface ToastInput {
  title: string;
  message: string;
  variant?: ToastVariant;
  durationMs?: number;
}

interface ToastItem extends Required<ToastInput> {
  id: string;
}

interface ToastContextValue {
  showToast: (toast: ToastInput) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const useToast = (): ToastContextValue => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
};

const VARIANT_STYLES: Record<
  ToastVariant,
  {
    border: string;
    iconBg: string;
    iconColor: string;
    bar: string;
    icon: React.ReactNode;
  }
> = {
  success: {
    border: 'border-emerald-200 dark:border-emerald-700/60',
    iconBg: 'bg-emerald-50 dark:bg-emerald-950/60',
    iconColor: 'text-[#16A34A] dark:text-emerald-400',
    bar: 'bg-[#16A34A]',
    icon: <CheckCircle2 className="w-4 h-4" />,
  },
  info: {
    border: 'border-blue-200 dark:border-[#3678F6]/50',
    iconBg: 'bg-blue-50 dark:bg-[#1D2D4C]',
    iconColor: 'text-[#1455B8] dark:text-[#3678F6]',
    bar: 'bg-[#1455B8] dark:bg-[#3678F6]',
    icon: <Info className="w-4 h-4" />,
  },
  warning: {
    border: 'border-amber-200 dark:border-amber-700/60',
    iconBg: 'bg-amber-50 dark:bg-amber-950/60',
    iconColor: 'text-amber-600 dark:text-amber-400',
    bar: 'bg-amber-500',
    icon: <AlertTriangle className="w-4 h-4" />,
  },
  error: {
    border: 'border-red-200 dark:border-red-700/60',
    iconBg: 'bg-red-50 dark:bg-red-950/60',
    iconColor: 'text-[#E31837]',
    bar: 'bg-[#E31837]',
    icon: <XCircle className="w-4 h-4" />,
  },
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Record<string, number>>({});

  const dismissToast = useCallback((id: string) => {
    if (timersRef.current[id]) {
      window.clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, message, variant = 'success', durationMs = 5000 }: ToastInput) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const item: ToastItem = { id, title, message, variant, durationMs };

      setToasts((prev) => [item, ...prev].slice(0, 4));

      timersRef.current[id] = window.setTimeout(() => {
        dismissToast(id);
      }, durationMs);
    },
    [dismissToast]
  );

  useEffect(() => {
    return () => {
      Object.values(timersRef.current).forEach((timerId) => window.clearTimeout(timerId));
      timersRef.current = {};
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}

      {/* Global Toast Stack */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed top-20 right-4 sm:right-6 z-[60] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const style = VARIANT_STYLES[toast.variant];
            return (
              <motion.div
                key={toast.id}
                layout
                initial={{ opacity: 0, y: -12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.97 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                role="status"
                className="pointer-events-auto relative overflow-hidden bg-white/95 dark:bg-[#172542]/95 backdrop-blur-xl border border-[#E2E8F0] dark:border-[#293957] rounded-xl shadow-xl p-3.5 flex items-start gap-3"
              >
                <div
                  className={`w-8 h-8 rounded-lg border ${style.border} ${style.iconBg} ${style.iconColor} flex items-center justify-center shrink-0 mt-0.5`}
                >
                  {style.icon}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-xs font-extrabold text-[#071B49] dark:text-[#F4F7FF] leading-snug">
                    {toast.title}
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-[#94A6C4] mt-0.5 leading-relaxed">
                    {toast.message}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Tutup notifikasi"
                  className="p-1 rounded-md text-[#64748B] dark:text-[#94A6C4] hover:text-[#071B49] dark:hover:text-[#F4F7FF] hover:bg-slate-100 dark:hover:bg-[#1D2D4C] shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>

                {/* Auto-dismiss progress bar */}
                <motion.div
                  aria-hidden="true"
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: toast.durationMs / 1000, ease: 'linear' }}
                  className={`absolute bottom-0 left-0 right-0 h-0.5 origin-left ${style.bar}`}
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};
