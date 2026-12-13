import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Fingerprint,
  Lock,
  LogOut,
  Printer,
  Radio,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAppWebSocket } from '../hooks/useAppWebSocket.ts';
import type {
  ExamSessionRecord,
  MonitoringOverview,
  SubmissionDetail,
  SubmissionSummary,
} from '../types.ts';
import { exportParticipantPdf, exportToCsv, exportToExcel } from '../utils/exportUtils.ts';
import { GlassyNavTabs } from './GlassyNavTabs.tsx';
import { KcicAuthLayout } from './KcicAuthLayout.tsx';
import { StatsCard } from './StatsCard.tsx';
import { ThemeSwitcher } from './ThemeSwitcher.tsx';
import { useToast } from './Toast.tsx';
import {
  BiometricFlowError,
  checkBiometricSupport,
  loginWithAdminFingerprint,
} from '../utils/webauthn.ts';

interface MonitoringDashboardProps {
  token: string | null;
  onTokenChange: (nextToken: string | null) => void;
  onOpenAdmin: () => void;
  onBackToParticipant: () => void;
}

type StatusFilter = 'Semua' | 'SEDANG_MENGERJAKAN' | 'SELESAI' | 'LULUS' | 'TIDAK LULUS';

const IDLE_THRESHOLD_MS = 90_000;

function formatClockSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) return `${String(hrs).padStart(2, '0')}:${mm}:${ss}`;
  return `${mm}:${ss}`;
}

function formatTimeOnly(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRelativeAgo(iso: string, nowMs: number): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '-';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 15) return 'Baru saja';
  if (diffSec < 60) return `${diffSec} dtk lalu`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} mnt lalu`;
  const hrs = Math.floor(mins / 60);
  return `${hrs} jam lalu`;
}

export const MonitoringDashboard: React.FC<MonitoringDashboardProps> = ({
  token,
  onTokenChange,
  onOpenAdmin,
  onBackToParticipant,
}) => {
  const { showToast } = useToast();

  // Auth gate state (when token is null)
  const [authStatus, setAuthStatus] = useState<{
    loading: boolean;
    configured: boolean;
    passkeyCount: number;
  }>({ loading: true, configured: true, passkeyCount: 0 });
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [biometricIframeBlocked, setBiometricIframeBlocked] = useState(false);

  // Monitoring data state
  const [overview, setOverview] = useState<MonitoringOverview | null>(null);
  const [isExamActive, setIsExamActive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [monitoringError, setMonitoringError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('-');
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Filters & controls
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Semua');
  const [divisionFilter, setDivisionFilter] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportDropdownRef = useRef<HTMLDivElement | null>(null);

  // Modals & action loading state
  const [detailModal, setDetailModal] = useState<SubmissionDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [printingId, setPrintingId] = useState<number | null>(null);
  const [deleteSessionTarget, setDeleteSessionTarget] = useState<ExamSessionRecord | null>(null);
  const [deletingSession, setDeletingSession] = useState(false);

  // Live 1-second tick for elapsed timers on active test takers
  useEffect(() => {
    if (!token) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [token]);

  // Check initial admin auth configuration & browser biometric support when unauthenticated
  useEffect(() => {
    checkBiometricSupport()
      .then((info) => setBiometricSupported(info.supported && info.secureContext))
      .catch(() => setBiometricSupported(false));
  }, []);

  useEffect(() => {
    if (token) return;
    let active = true;
    fetch('/api/admin/auth-status')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data: { configured: boolean; passkeyCount?: number }) => {
        if (active) {
          setAuthStatus({
            loading: false,
            configured: data.configured,
            passkeyCount: typeof data.passkeyCount === 'number' ? data.passkeyCount : 0,
          });
        }
      })
      .catch(() => {
        if (active) setAuthStatus({ loading: false, configured: true, passkeyCount: 0 });
      });
    return () => {
      active = false;
    };
  }, [token]);

  const fetchMonitoring = useCallback(
    async (authToken: string, silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch('/api/admin/monitoring', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.status === 401) {
          onTokenChange(null);
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as {
            overview: MonitoringOverview;
            isExamActive: boolean;
          };
          setOverview(data.overview);
          setIsExamActive(data.isExamActive);
          setMonitoringError('');
          setLastUpdated(
            new Date().toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          );
        } else if (!silent) {
          setMonitoringError('Gagal memuat data monitoring dari server.');
        }
      } catch {
        if (!silent) {
          setMonitoringError('Tidak dapat menjangkau server monitoring. Periksa koneksi jaringan.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [onTokenChange]
  );

  useEffect(() => {
    if (!token) return;
    fetchMonitoring(token);
  }, [token, fetchMonitoring]);

  // Periodic safety refresh (every 30s) for idle counts even if no WS events arrive
  useEffect(() => {
    if (!token) return;
    const id = window.setInterval(() => {
      fetchMonitoring(token, true);
    }, 30000);
    return () => window.clearInterval(id);
  }, [token, fetchMonitoring]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (detailModal && !loadingDetail) {
          setDetailModal(null);
        }
        if (deleteSessionTarget && !deletingSession) {
          setDeleteSessionTarget(null);
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [detailModal, loadingDetail, deleteSessionTarget, deletingSession]);

  const fetchMonitoringRef = useRef(fetchMonitoring);
  const showToastRef = useRef(showToast);
  useEffect(() => {
    fetchMonitoringRef.current = fetchMonitoring;
    showToastRef.current = showToast;
  }, [fetchMonitoring, showToast]);

  // Real-time WebSocket listener for monitoring updates & submissions
  const handleWsMessage = useCallback(
    (msg: { type: string; payload?: unknown }) => {
      if (
        (msg.type === 'monitoring:update' || msg.type === 'analytics:refresh' || msg.type === 'gas:synced') &&
        token
      ) {
        fetchMonitoringRef.current(token, true);
      } else if (msg.type === 'exam:submitted' && msg.payload && token) {
        const sub = msg.payload as SubmissionSummary;
        showToastRef.current({
          variant: sub.statusKelulusan === 'LULUS' ? 'success' : 'info',
          title: 'Peserta Menyelesaikan Ujian',
          message: `${sub.nama} (${sub.divisi}) · Nilai ${sub.nilaiAkhir.toFixed(2)}% [${sub.statusKelulusan}]`,
          durationMs: 5000,
        });
        fetchMonitoringRef.current(token, true);
      } else if (msg.type === 'exam:status' && msg.payload) {
        const p = msg.payload as { isExamActive?: boolean };
        if (typeof p.isExamActive === 'boolean') {
          setIsExamActive(p.isExamActive);
        }
      }
    },
    [token]
  );

  const handleWsReconnect = useCallback(() => {
    if (token) {
      fetchMonitoringRef.current(token, true);
    }
  }, [token]);

  const handleWsAuthInvalid = useCallback(() => {
    showToastRef.current({
      variant: 'warning',
      title: 'Sesi Monitoring Berakhir',
      message: 'Sesi admin telah kedaluwarsa. Silakan login kembali.',
    });
    onTokenChange(null);
  }, [onTokenChange]);

  const { connected: wsConnected } = useAppWebSocket({
    enabled: Boolean(token),
    token,
    onMessage: handleWsMessage,
    onReconnect: handleWsReconnect,
    onAuthInvalid: handleWsAuthInvalid,
  });

  // Close dropdowns/modals on outside click or Escape
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (exportMenuOpen && exportDropdownRef.current && !exportDropdownRef.current.contains(target)) {
        setExportMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExportMenuOpen(false);
        setDetailModal(null);
        if (!deletingSession) setDeleteSessionTarget(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportMenuOpen, deletingSession]);

  const handleSetupAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (passwordInput.trim().length < 6) {
      setAuthError('Password minimal 6 karakter.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('Konfirmasi password tidak cocok.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Gagal mengaktifkan password admin.');
        return;
      }
      setAuthStatus((prev) => ({ ...prev, configured: true }));
      setPasswordInput('');
      setConfirmPasswordInput('');
      onTokenChange(data.token);
    } catch {
      setAuthError('Gagal menghubungi server. Periksa koneksi jaringan Anda.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Password salah.');
        return;
      }
      setPasswordInput('');
      onTokenChange(data.token);
    } catch {
      setAuthError('Gagal menghubungi server. Periksa koneksi jaringan Anda.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleBiometricLogin = async () => {
    if (biometricLoading || authSubmitting) return;
    setAuthError('');
    setBiometricIframeBlocked(false);
    setBiometricLoading(true);
    try {
      const session = await loginWithAdminFingerprint();
      setPasswordInput('');
      onTokenChange(session.token);
      showToast({
        variant: 'success',
        title: 'Login Sidik Jari Berhasil',
        message: 'Dashboard Monitoring telah dibuka dengan verifikasi biometrik.',
      });
    } catch (err) {
      if (err instanceof BiometricFlowError && err.iframeBlocked) {
        setBiometricIframeBlocked(true);
      }
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Gagal melakukan login menggunakan sidik jari.'
      );
    } finally {
      setBiometricLoading(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    onTokenChange(null);
    setOverview(null);
    setDetailModal(null);
    setLoadingDetail(false);
    setPrintingId(null);
    setDeleteSessionTarget(null);
    setDeletingSession(false);
    setMonitoringError('');
    setExportMenuOpen(false);
    setLastUpdated('-');
    setSearchQuery('');
    setDivisionFilter('Semua');
    setStatusFilter('Semua');
    setPasswordInput('');
    setConfirmPasswordInput('');
    setAuthError('');
    setBiometricIframeBlocked(false);
  };

  const handleOpenDetail = async (submissionId: number) => {
    if (!token) return;
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/admin/submissions/${submissionId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onTokenChange(null);
        return;
      }
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        showToast({
          variant: 'error',
          title: 'Gagal Memuat Detail',
          message: err.error || 'Tidak dapat mengambil rincian jawaban peserta.',
        });
        return;
      }
      const data = (await res.json()) as { submission: SubmissionDetail };
      setDetailModal(data.submission);
    } catch {
      showToast({
        variant: 'error',
        title: 'Kesalahan Jaringan',
        message: 'Gagal menghubungi server saat memuat detail jawaban peserta.',
      });
    } finally {
      setLoadingDetail(false);
    }
  };

  const handlePrintParticipant = async (submissionId: number) => {
    if (detailModal && detailModal.id === submissionId) {
      try {
        await exportParticipantPdf(detailModal);
        showToast({
          variant: 'success',
          title: 'PDF Peserta Diunduh',
          message: `Ringkasan hasil ujian ${detailModal.nama} berhasil dibuat.`,
        });
      } catch {
        showToast({
          variant: 'error',
          title: 'Gagal Membuat PDF',
          message: 'Gagal memuat modul ekspor PDF peserta.',
        });
      }
      return;
    }
    if (!token) return;
    setPrintingId(submissionId);
    try {
      const res = await fetch(`/api/admin/submissions/${submissionId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onTokenChange(null);
        return;
      }
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        showToast({
          variant: 'error',
          title: 'Gagal Membuat PDF',
          message: err.error || 'Tidak dapat mengambil data peserta untuk dicetak.',
        });
        return;
      }
      const data = (await res.json()) as { submission: SubmissionDetail };
      await exportParticipantPdf(data.submission);
      showToast({
        variant: 'success',
        title: 'PDF Peserta Diunduh',
        message: `Ringkasan hasil ujian ${data.submission.nama} berhasil dibuat.`,
      });
    } catch {
      showToast({
        variant: 'error',
        title: 'Kesalahan Jaringan',
        message: 'Gagal menghubungi server saat menyiapkan PDF peserta.',
      });
    } finally {
      setPrintingId(null);
    }
  };

  const handleDeleteActiveSession = async (target: ExamSessionRecord) => {
    if (!token) return;
    setDeletingSession(true);
    try {
      const res = await fetch(
        `/api/admin/monitoring/sessions/${encodeURIComponent(target.sessionId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.status === 401) {
        onTokenChange(null);
        return;
      }
      if (res.ok) {
        setDeleteSessionTarget(null);
        await fetchMonitoring(token, true);
        showToast({
          variant: 'info',
          title: 'Sesi Aktif Dihapus',
          message: `Sesi monitoring atas nama ${target.nama} (${target.nipkwt}) telah dihapus.`,
        });
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        showToast({
          variant: 'error',
          title: 'Gagal Menghapus Sesi',
          message: err.error || 'Sesi tidak ditemukan atau sudah selesai.',
        });
      }
    } catch {
      showToast({
        variant: 'error',
        title: 'Kesalahan Jaringan',
        message: 'Gagal menghubungi server saat menghapus sesi aktif.',
      });
    } finally {
      setDeletingSession(false);
    }
  };

  const handleExportCompleted = async (format: 'excel' | 'csv') => {
    if (!token) return;
    const params = new URLSearchParams();
    if (divisionFilter !== 'Semua') params.set('divisi', divisionFilter);
    if (statusFilter === 'LULUS' || statusFilter === 'TIDAK LULUS') {
      params.set('status', statusFilter);
    }
    if (searchQuery.trim()) params.set('search', searchQuery.trim());

    try {
      const res = await fetch(`/api/admin/submissions?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onTokenChange(null);
        return;
      }
      if (!res.ok) {
        showToast({
          variant: 'error',
          title: 'Gagal Mengekspor',
          message: 'Tidak dapat mengambil data hasil ujian selesai.',
        });
        return;
      }
      const data = (await res.json()) as { submissions: SubmissionSummary[] };
      if (data.submissions.length === 0) {
        showToast({
          variant: 'warning',
          title: 'Tidak Ada Data Selesai',
          message: 'Belum ada peserta selesai yang sesuai filter untuk diekspor.',
        });
        return;
      }
      if (format === 'excel') {
        await exportToExcel(data.submissions, 'Monitoring_Selesai_CUKER_EMU');
        showToast({
          variant: 'success',
          title: 'Ekspor Excel Berhasil',
          message: `${data.submissions.length} data peserta selesai berhasil diunduh.`,
        });
      } else {
        exportToCsv(data.submissions, 'Monitoring_Selesai_CUKER_EMU');
        showToast({
          variant: 'success',
          title: 'Ekspor CSV Berhasil',
          message: `${data.submissions.length} data peserta selesai berhasil diunduh.`,
        });
      }
    } catch {
      showToast({
        variant: 'error',
        title: 'Kesalahan Jaringan',
        message: 'Gagal menghubungi server saat mengekspor data selesai.',
      });
    }
  };

  // Compute live active/idle counts dynamically against 1s nowMs clock
  const liveCounters = useMemo(() => {
    if (!overview) {
      return { aktifRealtime: 0, jedaAtauIdle: 0 };
    }
    let aktif = 0;
    let jeda = 0;
    for (const p of overview.participants) {
      if (p.status !== 'SEDANG_MENGERJAKAN') continue;
      const seenMs = Date.parse(p.lastSeenAt);
      if (Number.isFinite(seenMs) && nowMs - seenMs <= IDLE_THRESHOLD_MS) {
        aktif++;
      } else {
        jeda++;
      }
    }
    return { aktifRealtime: aktif, jedaAtauIdle: jeda };
  }, [overview, nowMs]);

  const filteredParticipants = useMemo(() => {
    if (!overview) return [];
    const q = searchQuery.trim().toLowerCase();
    return overview.participants.filter((p) => {
      if (divisionFilter !== 'Semua' && p.divisi !== divisionFilter) return false;
      if (statusFilter === 'SEDANG_MENGERJAKAN' && p.status !== 'SEDANG_MENGERJAKAN') return false;
      if (statusFilter === 'SELESAI' && p.status !== 'SELESAI') return false;
      if (statusFilter === 'LULUS' && p.statusKelulusan !== 'LULUS') return false;
      if (statusFilter === 'TIDAK LULUS' && p.statusKelulusan !== 'TIDAK LULUS') return false;
      if (q && !p.nama.toLowerCase().includes(q) && !p.nipkwt.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [overview, divisionFilter, statusFilter, searchQuery]);

  // =========================================================================
  // AUTHENTICATION GATE (BEFORE DISPLAYING PARTICIPANT PII)
  // =========================================================================
  if (!token) {
    return (
      <KcicAuthLayout
        activeRole="monitoring"
        title="Dashboard Monitoring Peserta"
        subtitle="Akses Pengawas Real-Time · CUKER EMU TA.2026"
        onSelectParticipant={onBackToParticipant}
        onSelectAdmin={onOpenAdmin}
      >
        <div className="mb-4 rounded-2xl border border-[var(--kcic-border)] bg-[var(--kcic-card-2)] px-3.5 py-2.5 flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
            <Activity className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" />
            Mode Pengawas Live Monitoring
          </span>
          <span className="text-[11px] font-bold text-[#EA580C] dark:text-[#FB923C]">
            Real-Time
          </span>
        </div>

        {authStatus.loading ? (
          <div className="py-8 text-center text-sm font-semibold text-[var(--kcic-text-secondary)]">
            Memeriksa konfigurasi akses...
          </div>
        ) : !authStatus.configured ? (
          <form onSubmit={handleSetupAdmin} className="space-y-4">
            <div className="p-3 rounded-2xl bg-[var(--kcic-card-2)] border border-[var(--kcic-border)] text-xs font-medium text-[#18181B] dark:text-[#F4F4F5] leading-relaxed">
              Buat password administrator terlebih dahulu untuk membuka akses Dashboard Monitoring
              real-time peserta ujian.
            </div>
            <div>
              <label
                htmlFor="mon-setup-pass"
                className="block text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1.5"
              >
                Buat Password Admin (Min. 6 karakter)
              </label>
              <div className="relative">
                <input
                  id="mon-setup-pass"
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Masukkan password admin"
                  className="neo-input w-full min-h-[44px] px-3.5 py-2.5 pr-10 rounded-xl text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((s) => !s)}
                  aria-label={showLoginPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--kcic-text-secondary)] hover:text-[#18181B] dark:hover:text-[#F4F4F5]"
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label
                htmlFor="mon-setup-confirm"
                className="block text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1.5"
              >
                Konfirmasi Password Admin
              </label>
              <input
                id="mon-setup-confirm"
                type={showLoginPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPasswordInput}
                onChange={(e) => setConfirmPasswordInput(e.target.value)}
                placeholder="Ulangi password admin"
                className="neo-input w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>
            {authError && (
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-500/15 border border-[#E10600]/30 text-xs font-bold text-[#E10600] dark:text-red-300">
                {authError}
              </div>
            )}
            <button
              type="submit"
              disabled={authSubmitting}
              className="neo-btn w-full min-h-[46px] py-2.5 rounded-xl bg-[#E10600] hover:bg-[#BD0500] shadow-[0_10px_22px_-8px_rgba(225,6,0,0.55)] text-white font-extrabold text-sm disabled:opacity-60"
            >
              {authSubmitting ? 'Menyimpan...' : 'Aktifkan & Buka Monitoring'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="mon-login-pass"
                className="block text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1.5"
              >
                Password Administrator
              </label>
              <div className="relative">
                <input
                  id="mon-login-pass"
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Masukkan password admin"
                  className="neo-input w-full min-h-[44px] px-3.5 py-2.5 pr-10 rounded-xl text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((s) => !s)}
                  aria-label={showLoginPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--kcic-text-secondary)] hover:text-[#18181B] dark:hover:text-[#F4F4F5]"
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            {authError && (
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-500/15 border border-[#E10600]/30 text-xs font-bold text-[#E10600] dark:text-red-300 space-y-2">
                <div>{authError}</div>
                {biometricIframeBlocked && (
                  <a
                    href={typeof window !== 'undefined' ? window.location.href : '/monitoring'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white dark:bg-[#22252C] border border-[var(--kcic-border)] text-[#18181B] dark:text-[#F4F4F5] hover:underline"
                  >
                    Buka di Tab Baru
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}
            <button
              type="submit"
              disabled={authSubmitting || biometricLoading}
              className="neo-btn w-full min-h-[46px] py-2.5 rounded-xl bg-[#E10600] hover:bg-[#BD0500] shadow-[0_10px_22px_-8px_rgba(225,6,0,0.55)] text-white font-extrabold text-sm disabled:opacity-60"
            >
              {authSubmitting ? 'Memverifikasi...' : 'Masuk Dashboard Monitoring'}
            </button>

            {biometricSupported && authStatus.passkeyCount > 0 && (
              <>
                <div className="relative flex items-center py-0.5">
                  <div className="flex-1 border-t border-[var(--kcic-border)]" />
                  <span className="px-3 text-[11px] font-semibold text-[var(--kcic-text-secondary)]">
                    atau
                  </span>
                  <div className="flex-1 border-t border-[var(--kcic-border)]" />
                </div>
                <button
                  type="button"
                  disabled={biometricLoading || authSubmitting}
                  onClick={handleBiometricLogin}
                  className="neo-btn-sm w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[var(--kcic-card-2)] hover:bg-black/5 dark:hover:bg-white/10 text-[#18181B] dark:text-[#F4F4F5] font-extrabold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <Fingerprint className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" />
                  {biometricLoading ? 'Memindai Sidik Jari...' : 'Masuk dengan Fingerprint / Biometrik'}
                </button>
              </>
            )}

            {biometricSupported && authStatus.passkeyCount === 0 && (
              <p className="text-[11px] text-[var(--kcic-text-secondary)] text-center pt-1">
                Daftarkan sidik jari terlebih dahulu lewat menu <strong className="text-[#18181B] dark:text-[#F4F4F5]">Pengaturan</strong> di Portal Admin.
              </p>
            )}
          </form>
        )}
      </KcicAuthLayout>
    );
  }

  // =========================================================================
  // AUTHENTICATED STANDALONE MONITORING DASHBOARD
  // =========================================================================
  const statusTabs: { key: StatusFilter; label: string; count: number }[] = [
    { key: 'Semua', label: 'Semua Peserta', count: overview?.totalPeserta ?? 0 },
    {
      key: 'SEDANG_MENGERJAKAN',
      label: 'Sedang Mengerjakan',
      count: overview?.sedangMengerjakan ?? 0,
    },
    { key: 'SELESAI', label: 'Selesai', count: overview?.selesai ?? 0 },
    { key: 'LULUS', label: 'Lulus', count: overview?.lulus ?? 0 },
    { key: 'TIDAK LULUS', label: 'Tidak Lulus', count: overview?.tidakLulus ?? 0 },
  ];

  return (
    <div className="min-h-screen flex flex-col neo-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[130] focus:px-4 focus:py-2 focus:rounded-full focus:bg-[#18181B] focus:text-white focus:text-xs focus:font-bold focus:shadow-lg"
      >
        Lewati ke konten utama
      </a>
      {/* Worktail Sticky Top Navigation Bar */}
      <header className="bg-[var(--kcic-header)] backdrop-blur-xl border-b border-[var(--kcic-border)] sticky top-0 z-30 transition-colors">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="hidden sm:flex h-9 w-9 rounded-full bg-white border border-[var(--kcic-border)] shadow-2xs items-center justify-center p-1 overflow-hidden shrink-0">
              <img
                src="/assets/aistudio/WHOOSH_ff6432c1.png"
                alt="KCIC Whoosh"
                width={225}
                height={225}
                decoding="async"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C] shrink-0" />
                <h1 className="text-sm sm:text-base font-extrabold text-[#18181B] dark:text-[#F4F4F5] truncate">
                  Monitoring Peserta Ujian
                </h1>
              </div>
              <p className="text-[11px] font-semibold text-[var(--kcic-text-secondary)] truncate font-mono-nums">
                CUKER EMU TA.2026 · Diperbarui {lastUpdated}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              role="status"
              className="hidden sm:inline-flex items-center gap-1.5 h-9 text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] px-3.5 rounded-full border border-[var(--kcic-border)] bg-white dark:bg-[#1A1C21] whitespace-nowrap shadow-2xs"
              title="Koneksi Real-Time WebSocket"
            >
              <span
                aria-hidden="true"
                className={`w-2 h-2 rounded-full ${
                  wsConnected ? 'bg-[#16A34A]' : 'bg-amber-500'
                }`}
              />
              <span>{wsConnected ? 'Live Aktif' : 'Menghubungkan...'}</span>
            </div>

            <ThemeSwitcher compact />

            <button
              type="button"
              onClick={() => token && fetchMonitoring(token)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[var(--kcic-border)] bg-white dark:bg-[#1A1C21] hover:bg-[var(--kcic-card-2)] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] whitespace-nowrap shrink-0 disabled:opacity-60 transition-colors shadow-2xs"
              title="Muat Ulang Data Monitoring"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[var(--kcic-border)] bg-white dark:bg-[#1A1C21] hover:bg-[var(--kcic-card-2)] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] whitespace-nowrap shrink-0 transition-colors shadow-2xs"
            >
              <Lock className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" />
              <span className="hidden sm:inline">Portal Admin</span>
              <span className="sm:hidden">Admin</span>
            </button>

            <button
              type="button"
              onClick={onBackToParticipant}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-[#E5E4DE] text-white dark:text-[#18181B] text-xs font-bold whitespace-nowrap shrink-0 transition-colors shadow-2xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Halaman Peserta</span>
              <span className="sm:hidden">Peserta</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-red-200 dark:border-red-900/50 text-xs font-bold text-[#E10600] dark:text-rose-400 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 whitespace-nowrap shrink-0 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 max-w-[1440px] w-full mx-auto p-4 sm:p-6 space-y-5 focus:outline-none">
        {/* Session Status Context Bar */}
        <div className="worktail-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
              Akses Ujian Peserta:
            </span>
            <span
              className={`inline-flex items-center gap-1.5 font-extrabold ${
                isExamActive
                  ? 'text-[#16A34A] dark:text-emerald-400'
                  : 'text-[#E10600] dark:text-rose-400'
              }`}
            >
              {isExamActive ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <XCircle className="w-3.5 h-3.5" />
              )}
              {isExamActive ? 'AKTIF (Dibuka)' : 'NONAKTIF (Ditutup)'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[var(--kcic-text-secondary)] font-semibold font-mono-nums">
            <span>
              Sedang Aktif (&le;90d):{' '}
              <strong className="text-[#16A34A] dark:text-emerald-400">{liveCounters.aktifRealtime}</strong>
            </span>
            <span className="text-[var(--kcic-border-strong)]" aria-hidden="true">
              ·
            </span>
            <span>
              Jeda (&gt;90d):{' '}
              <strong className="text-[#C2410C] dark:text-[#FB923C]">{liveCounters.jedaAtauIdle}</strong>
            </span>
          </div>
        </div>

        {monitoringError && (
          <div className="bg-red-50 dark:bg-red-500/10 border border-[#E10600]/30 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#E10600] dark:text-rose-400">
            <span className="font-bold">{monitoringError}</span>
            <button
              type="button"
              onClick={() => token && fetchMonitoring(token)}
              className="px-3.5 py-1.5 rounded-full bg-[#E10600] hover:bg-[#BD0500] text-white font-bold whitespace-nowrap"
            >
              Muat Ulang
            </button>
          </div>
        )}

        {/* 4 KPI Summary Cards (Worktail Bento Style) */}
        {loading && !overview ? (
          <div className="space-y-4 animate-pulse">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((k) => (
                <div key={k} className="h-36 worktail-card" />
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[0, 1, 2].map((k) => (
                <div key={k} className="h-20 worktail-card" />
              ))}
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatsCard
            title="Total Mengikuti Tes"
            value={overview?.totalPeserta ?? 0}
            subtitle={`Sedang Ujian: ${overview?.sedangMengerjakan ?? 0} · Selesai: ${overview?.selesai ?? 0}`}
            icon={Users}
            accentTone="blue"
            glyph="bars"
            glyphRatio={
              (overview?.totalPeserta ?? 0) > 0
                ? Math.round(((overview?.selesai ?? 0) / (overview?.totalPeserta ?? 1)) * 100)
                : 0
            }
            onAction={() => setStatusFilter('Semua')}
            actionLabel="Tampilkan semua peserta"
          />

          <StatsCard
            title="Sedang Mengerjakan"
            value={overview?.sedangMengerjakan ?? 0}
            subtitle={`Aktif: ${liveCounters.aktifRealtime} · Jeda: ${liveCounters.jedaAtauIdle}`}
            icon={Radio}
            accentTone="red"
            glyph="dots"
            glyphRatio={
              (overview?.totalPeserta ?? 0) > 0
                ? Math.round(((overview?.sedangMengerjakan ?? 0) / (overview?.totalPeserta ?? 1)) * 100)
                : 0
            }
            onAction={() => setStatusFilter('SEDANG_MENGERJAKAN')}
            actionLabel="Filter peserta sedang ujian"
          />

          <StatsCard
            title="Selesai Mengerjakan"
            value={overview?.selesai ?? 0}
            subtitle={`Rata-rata Nilai Akhir: ${(overview?.rataRataNilaiAkhir ?? 0).toFixed(2)}%`}
            icon={Clock}
            accentTone="cyan"
            glyph="gauge"
            glyphRatio={overview?.rataRataNilaiAkhir ?? 0}
            onAction={() => setStatusFilter('SELESAI')}
            actionLabel="Filter peserta selesai"
          />

          <StatsCard
            title="Kelulusan Peserta"
            value={overview?.lulus ?? 0}
            change={(overview?.persentaseKelulusan ?? 0).toFixed(1)}
            changeLabel={`Pass · Tidak Lulus: ${overview?.tidakLulus ?? 0}`}
            icon={CheckCircle2}
            accentTone="green"
            trendDirection="up"
            glyph="ratio"
            glyphRatio={overview?.persentaseKelulusan ?? 0}
            onAction={() => setStatusFilter('LULUS')}
            actionLabel="Filter peserta lulus"
          />
        </div>
        )}

        {/* 3-Column Division Breakdown Strip */}
        {overview && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {overview.divisionBreakdown.map((d) => {
              const selected = divisionFilter === d.divisi;
              return (
                <button
                  key={d.divisi}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setDivisionFilter(selected ? 'Semua' : d.divisi)}
                  className={`text-left rounded-[20px] p-4 border transition-all ${
                    selected
                      ? 'bg-[#EA580C]/10 dark:bg-[#FB923C]/15 border-[#EA580C] dark:border-[#FB923C] shadow-xs'
                      : 'worktail-card hover:border-[var(--kcic-border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                      Divisi {d.divisi}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--kcic-card-2)] border border-[var(--kcic-border)] text-xs font-extrabold text-[#18181B] dark:text-[#F4F4F5] font-mono-nums">
                      {d.total} peserta
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--kcic-text-secondary)] font-mono-nums">
                    <span>
                      Sedang Ujian:{' '}
                      <strong className="text-[#EA580C] dark:text-[#FB923C]">{d.sedangMengerjakan}</strong>
                    </span>
                    <span className="text-[var(--kcic-border-strong)]" aria-hidden="true">
                      ·
                    </span>
                    <span>
                      Selesai: <strong className="text-[#18181B] dark:text-[#F4F4F5]">{d.selesai}</strong>
                    </span>
                    <span className="text-[var(--kcic-border-strong)]" aria-hidden="true">
                      ·
                    </span>
                    <span>
                      Lulus: <strong className="text-[#16A34A] dark:text-emerald-400">{d.lulus}</strong>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Monitoring Table Container */}
        <div className="worktail-card overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[var(--kcic-border)] space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Status Filter Tabs */}
              <GlassyNavTabs
                ariaLabel="Filter status peserta ujian"
                variant="worktail"
                selectionMode="toggle"
                size="sm"
                layoutId="kcic-monitoring-status-tabs"
                activeId={statusFilter}
                onChange={(id) => setStatusFilter(id as StatusFilter)}
                items={statusTabs.map((tab) => ({
                  id: tab.key,
                  label: tab.label,
                  badge: tab.count,
                }))}
              />

              {/* Search, Division & Export */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 sm:flex-none sm:w-56">
                  <Search
                    aria-hidden="true"
                    className="w-3.5 h-3.5 text-[var(--kcic-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2"
                  />
                  <input
                    type="text"
                    aria-label="Cari nama atau NIPKWT peserta"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama atau NIPKWT..."
                    className="neo-input w-full pl-9 pr-3.5 py-2 rounded-full text-xs"
                  />
                </div>

                <select
                  aria-label="Filter divisi peserta"
                  value={divisionFilter}
                  onChange={(e) => setDivisionFilter(e.target.value)}
                  className="neo-input px-3.5 py-2 rounded-full text-xs font-bold"
                >
                  <option value="Semua">Semua Divisi</option>
                  <option value="Regular">Regular</option>
                  <option value="Salonisasi">Salonisasi</option>
                  <option value="Boggie">Boggie</option>
                </select>

                <div ref={exportDropdownRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setExportMenuOpen((o) => !o)}
                    aria-haspopup="menu"
                    aria-expanded={exportMenuOpen}
                    className="neo-btn-sm inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white dark:bg-[#22252C] hover:bg-[var(--kcic-card-2)] text-xs font-extrabold text-[#18181B] dark:text-[#F4F4F5] whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Selesai
                  </button>
                  {exportMenuOpen && (
                    <div className="neo-card-lg absolute right-0 mt-1.5 w-44 rounded-2xl z-30 py-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setExportMenuOpen(false);
                          handleExportCompleted('excel');
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-[var(--kcic-card-2)] font-bold text-[#18181B] dark:text-[#F4F4F5]"
                      >
                        Excel (.xlsx)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExportMenuOpen(false);
                          handleExportCompleted('csv');
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-[var(--kcic-card-2)] font-bold text-[#18181B] dark:text-[#F4F4F5]"
                      >
                        CSV (.csv)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[var(--kcic-card-2)] text-[var(--kcic-text-secondary)] text-[11px] uppercase tracking-wider border-b border-[var(--kcic-border)]">
                  <th className="py-3 px-4 font-bold">No</th>
                  <th className="py-3 px-4 font-bold">Peserta</th>
                  <th className="py-3 px-4 font-bold">Divisi</th>
                  <th className="py-3 px-4 font-bold">Status Ujian</th>
                  <th className="py-3 px-4 font-bold">Progres &amp; Bagian</th>
                  <th className="py-3 px-4 font-bold text-right">Durasi</th>
                  <th className="py-3 px-4 font-bold text-right">Nilai Akhir</th>
                  <th className="py-3 px-4 font-bold">Aktivitas Terakhir</th>
                  <th className="py-3 px-4 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--kcic-border)] text-xs">
                {filteredParticipants.map((p, idx) => {
                  const totalQ = p.totalKompetensi + p.totalPsychotest;
                  const answeredQ = p.answeredKompetensi + p.answeredPsychotest;
                  const pct = totalQ > 0 ? Math.min(100, Math.round((answeredQ / totalQ) * 100)) : 0;

                  const isActiveSession = p.status === 'SEDANG_MENGERJAKAN';
                  const lastSeenMs = Date.parse(p.lastSeenAt);
                  const isRealtimeOnline =
                    isActiveSession &&
                    Number.isFinite(lastSeenMs) &&
                    nowMs - lastSeenMs <= IDLE_THRESHOLD_MS;

                  const startedMs = Date.parse(p.startedAt);
                  const liveDurationSec = isActiveSession
                    ? Number.isFinite(startedMs)
                      ? Math.max(0, Math.floor((nowMs - startedMs) / 1000))
                      : p.durationSeconds
                    : p.durationSeconds;

                  return (
                    <tr
                      key={p.sessionId}
                      className="hover:bg-[var(--kcic-card-2)]/70 align-middle transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono-nums font-bold text-[var(--kcic-text-secondary)]">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-extrabold text-[#18181B] dark:text-[#F4F4F5]">{p.nama}</div>
                        <div className="text-[11px] font-mono-nums text-[var(--kcic-text-secondary)] mt-0.5">
                          NIPKWT {p.nipkwt}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#18181B] dark:text-[#F4F4F5]">{p.divisi}</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isActiveSession ? (
                          isRealtimeOnline ? (
                            <span className="inline-flex items-center gap-1.5 font-extrabold text-[#EA580C] dark:text-[#FB923C]">
                              <Radio className="w-3.5 h-3.5 text-[#16A34A]" />
                              Sedang Ujian · Aktif
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-600 dark:text-amber-400">
                              <AlertCircle className="w-3.5 h-3.5" />
                              Sedang Ujian · Jeda (&gt;90d)
                            </span>
                          )
                        ) : p.statusKelulusan === 'LULUS' ? (
                          <span className="inline-flex items-center gap-1.5 font-extrabold text-[#16A34A] dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Selesai · LULUS
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-extrabold text-[#E10600] dark:text-rose-400">
                            <XCircle className="w-3.5 h-3.5" />
                            Selesai · TIDAK LULUS
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 min-w-[200px]">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-nums mb-1">
                          <span className="font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                            {answeredQ}/{totalQ} soal
                          </span>
                          <span className="font-bold text-[var(--kcic-text-secondary)]">{pct}%</span>
                        </div>
                        <div className="w-full h-2 bg-[var(--kcic-card-2)] border border-[var(--kcic-border)] rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              isActiveSession
                                ? 'bg-[#EA580C] dark:bg-[#FB923C]'
                                : p.statusKelulusan === 'LULUS'
                                ? 'bg-[#16A34A]'
                                : 'bg-[#E10600]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        {isActiveSession && (
                          <div className="text-[11px] font-semibold text-[var(--kcic-text-secondary)] mt-1 font-mono-nums">
                            Bagian {p.currentSection} · Soal #{p.currentQuestionIndex + 1}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-nums font-bold text-[#18181B] dark:text-[#F4F4F5] whitespace-nowrap">
                        {formatClockSeconds(liveDurationSec)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {p.status === 'SELESAI' && typeof p.nilaiAkhir === 'number' ? (
                          <div>
                            <div className="font-mono-nums font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                              {p.nilaiAkhir.toFixed(2)}%
                            </div>
                            <div className="text-[11px] font-mono-nums text-[var(--kcic-text-secondary)]">
                              K {(p.nilaiKompetensi ?? 0).toFixed(0)}% · P{' '}
                              {(p.nilaiPsychotest ?? 0).toFixed(0)}%
                            </div>
                          </div>
                        ) : (
                          <span className="text-[var(--kcic-text-secondary)] font-mono-nums">-</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono-nums text-[#18181B] dark:text-[#F4F4F5] font-bold">
                          {formatTimeOnly(p.lastSeenAt)}
                        </div>
                        <div className="text-[11px] font-mono-nums text-[var(--kcic-text-secondary)]">
                          {formatRelativeAgo(p.lastSeenAt, nowMs)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {p.status === 'SELESAI' && p.submissionId ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenDetail(p.submissionId!)}
                              className="neo-btn-sm inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-[#E5E4DE] text-white dark:text-[#18181B] text-[11px] font-bold whitespace-nowrap border-transparent"
                            >
                              <Eye className="w-3 h-3" />
                              Detail
                            </button>
                            <button
                              type="button"
                              disabled={printingId === p.submissionId}
                              onClick={() => handlePrintParticipant(p.submissionId!)}
                              className="neo-btn-sm inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white dark:bg-[#22252C] hover:bg-[var(--kcic-card-2)] text-[#18181B] dark:text-[#F4F4F5] text-[11px] font-bold whitespace-nowrap disabled:opacity-50"
                            >
                              <Printer className="w-3 h-3" />
                              {printingId === p.submissionId ? 'Menyiapkan...' : 'Print PDF'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteSessionTarget(p)}
                            className="neo-btn-sm inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 text-[#E10600] dark:text-rose-400 text-[11px] font-bold whitespace-nowrap"
                            title="Hapus sesi ujian aktif (jika peserta batal atau terhenti)"
                          >
                            <Trash2 className="w-3 h-3" />
                            Hapus Sesi
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {loading && !overview ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-[var(--kcic-text-secondary)] font-semibold">
                      Memuat data monitoring peserta ujian...
                    </td>
                  </tr>
                ) : (
                  filteredParticipants.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-[var(--kcic-text-secondary)] font-semibold">
                        {overview && overview.totalPeserta === 0
                          ? 'Belum ada peserta yang memulai atau menyelesaikan ujian saat ini.'
                          : 'Tidak ada peserta yang sesuai dengan filter pencarian saat ini.'}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Detail Audit Modal for Completed Participants */}
      <AnimatePresence>
        {(detailModal || loadingDetail) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            data-lenis-prevent
            className="fixed inset-0 z-50 bg-black/55 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="mon-detail-modal-title"
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="neo-card-lg rounded-[24px] max-w-4xl w-full max-h-[88vh] flex flex-col p-6"
            >
              {loadingDetail || !detailModal ? (
                <div className="py-16 text-center text-sm font-semibold text-[var(--kcic-text-secondary)]">
                  Memuat detail jawaban peserta...
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--kcic-border)]">
                    <div>
                      <h2
                        id="mon-detail-modal-title"
                        className="text-lg font-extrabold text-[#18181B] dark:text-[#F4F4F5]"
                      >
                        Detail Jawaban Peserta — {detailModal.nama}
                      </h2>
                      <p className="text-xs font-semibold text-[var(--kcic-text-secondary)] mt-0.5">
                        NIPKWT <span className="font-mono-nums">{detailModal.nipkwt}</span> · Divisi{' '}
                        {detailModal.divisi} · {formatDateTime(detailModal.submittedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await exportParticipantPdf(detailModal);
                            showToast({
                              variant: 'success',
                              title: 'PDF Peserta Diunduh',
                              message: `Ringkasan hasil ujian ${detailModal.nama} berhasil dibuat.`,
                            });
                          } catch {
                            showToast({
                              variant: 'error',
                              title: 'Gagal Membuat PDF',
                              message: 'Gagal memuat modul ekspor PDF peserta.',
                            });
                          }
                        }}
                        className="neo-btn-sm inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-[#E5E4DE] text-white dark:text-[#18181B] text-xs font-bold whitespace-nowrap border-transparent"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print to PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailModal(null)}
                        className="p-1.5 rounded-full border border-transparent hover:border-[var(--kcic-border)] text-[var(--kcic-text-secondary)] hover:text-[#18181B] dark:hover:text-[#F4F4F5]"
                        title="Tutup"
                        aria-label="Tutup detail"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 py-4 border-b border-[var(--kcic-border)] text-xs">
                    <div className="bg-[var(--kcic-card-2)] border border-[var(--kcic-border)] p-3 rounded-2xl">
                      <div className="text-[var(--kcic-text-secondary)] font-semibold">Kompetensi (⅔)</div>
                      <div className="text-base font-extrabold text-[#6366F1] dark:text-[#A5B4FC] font-mono-nums">
                        {detailModal.nilaiKompetensi.toFixed(2)}% ({detailModal.benarKompetensi}/
                        {detailModal.totalKompetensi})
                      </div>
                    </div>
                    <div className="bg-[var(--kcic-card-2)] border border-[var(--kcic-border)] p-3 rounded-2xl">
                      <div className="text-[var(--kcic-text-secondary)] font-semibold">Psychotest (⅓)</div>
                      <div className="text-base font-extrabold text-[#EA580C] dark:text-[#FB923C] font-mono-nums">
                        {detailModal.nilaiPsychotest.toFixed(2)}% ({detailModal.benarPsychotest}/
                        {detailModal.totalPsychotest})
                      </div>
                    </div>
                    <div className="bg-[#EA580C]/10 dark:bg-[#FB923C]/15 border border-[#EA580C]/25 dark:border-[#FB923C]/35 p-3 rounded-2xl">
                      <div className="text-[#18181B] dark:text-[#F4F4F5] font-bold">Nilai Akhir Gabungan</div>
                      <div className="text-base font-extrabold text-[#EA580C] dark:text-[#FB923C] font-mono-nums">
                        {detailModal.nilaiAkhir.toFixed(2)}%
                      </div>
                    </div>
                    <div className="bg-[var(--kcic-card-2)] border border-[var(--kcic-border)] p-3 rounded-2xl">
                      <div className="text-[var(--kcic-text-secondary)] font-semibold inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#EA580C] dark:text-[#FB923C]" />
                        Durasi Pengerjaan
                      </div>
                      <div className="text-base font-extrabold text-[#18181B] dark:text-[#F4F4F5] font-mono-nums">
                        {formatClockSeconds(detailModal.durationSeconds)}
                      </div>
                    </div>
                    <div
                      className={`p-3 rounded-2xl border ${
                        detailModal.statusKelulusan === 'LULUS'
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-[#16A34A] dark:text-emerald-400'
                          : 'bg-[#E10600]/10 border-[#E10600]/30 text-[#E10600] dark:text-rose-400'
                      }`}
                    >
                      <div className="text-[#18181B] dark:text-[#F4F4F5] font-bold">Status Kelulusan</div>
                      <div className="text-base font-extrabold">{detailModal.statusKelulusan}</div>
                    </div>
                  </div>

                  <div data-lenis-prevent className="flex-1 overflow-y-auto mt-4 space-y-2.5 pr-1">
                    {detailModal.details.map((d, idx) => (
                      <div
                        key={d.questionId}
                        className={`p-3.5 rounded-2xl border text-xs ${
                          d.isCorrect
                            ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/25'
                            : 'bg-red-50/70 dark:bg-[#E10600]/10 border-red-200 dark:border-[#E10600]/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                            #{idx + 1} · {d.section} ({d.category} — {d.subcategory})
                          </span>
                          <span
                            className={`font-extrabold ${
                              d.isCorrect ? 'text-[#16A34A] dark:text-emerald-400' : 'text-[#E10600] dark:text-rose-400'
                            }`}
                          >
                            {d.isCorrect ? 'BENAR' : 'SALAH'}
                          </span>
                        </div>
                        <p className="text-[#18181B] dark:text-[#F4F4F5] font-semibold mb-2">{d.question}</p>
                        <div className="flex flex-wrap gap-4 text-[11px] text-[var(--kcic-text-secondary)]">
                          <span>
                            Jawaban Peserta:{' '}
                            <strong className="font-mono-nums text-[#18181B] dark:text-[#F4F4F5]">
                              {d.participantAnswer ?? 'Tidak dijawab'}
                            </strong>
                          </span>
                          <span className="text-[#16A34A] dark:text-emerald-400 font-bold">
                            Kunci Jawaban:{' '}
                            <strong className="font-mono-nums">{d.correctAnswer}</strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Active Session Confirmation Modal */}
      <AnimatePresence>
        {deleteSessionTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            data-lenis-prevent
            className="fixed inset-0 z-50 bg-black/55 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="mon-delete-modal-title"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="neo-card-lg rounded-[24px] max-w-md w-full p-6"
            >
              <div className="flex items-start gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-[#E10600]/15 border border-[#E10600]/30 text-[#E10600] dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    id="mon-delete-modal-title"
                    className="text-base font-extrabold text-[#18181B] dark:text-[#F4F4F5]"
                  >
                    Hapus Sesi Ujian Aktif?
                  </h2>
                  <p className="text-xs text-[var(--kcic-text-secondary)] mt-1 leading-relaxed">
                    Sesi monitoring berjalan atas nama{' '}
                    <strong className="text-[#18181B] dark:text-[#F4F4F5]">{deleteSessionTarget.nama}</strong>{' '}
                    (NIPKWT <span className="font-mono-nums">{deleteSessionTarget.nipkwt}</span>)
                    akan dihapus dari daftar monitoring aktif.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={deletingSession}
                  onClick={() => setDeleteSessionTarget(null)}
                  className="neo-btn-sm px-4 py-2 rounded-full bg-white dark:bg-[#22252C] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] hover:bg-[var(--kcic-card-2)]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deletingSession}
                  onClick={() => handleDeleteActiveSession(deleteSessionTarget)}
                  className="neo-btn px-4 py-2 rounded-full bg-[#E10600] hover:bg-[#BD0500] text-white text-xs font-extrabold disabled:opacity-60"
                >
                  {deletingSession ? 'Menghapus...' : 'Ya, Hapus Sesi'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
