import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  details: string | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', details: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'Terjadi kesalahan aplikasi yang tidak terduga.';
    let details: string | null = null;

    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string;
      };
      if (parsed && parsed.operationType) {
        message = `Operasi Firestore (${parsed.operationType.toUpperCase()}) pada "${
          parsed.path || '-'
        }" ditolak atau gagal.`;
        details = parsed.error || error.message;
      }
    } catch {
      // Plain non-JSON error message
    }

    return { hasError: true, message, details };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info.componentStack);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen neo-canvas flex items-center justify-center p-4">
          <div className="max-w-lg w-full neo-card-lg rounded-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-700/60 text-[#E31837] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#071B49] dark:text-[#F4F7FF]">
                  Terjadi Gangguan Koneksi atau Akses Data
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#94A6C4] mt-1 leading-relaxed">
                  {this.state.message}
                </p>
              </div>
            </div>

            {this.state.details && (
              <div className="p-3 rounded-lg bg-[#F3F6FA] dark:bg-[#1D2D4C] border border-[#E2E8F0] dark:border-[#293957] text-[11px] font-mono text-[#071B49] dark:text-[#F4F7FF] break-words">
                {this.state.details}
              </div>
            )}

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="neo-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#071B49] hover:bg-[#0E2B6B] dark:bg-[#3678F6] dark:hover:bg-[#2563EB] text-white text-xs font-bold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
