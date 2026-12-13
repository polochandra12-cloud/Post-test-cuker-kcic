import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart2,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cloud,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  HelpCircle,
  Lock,
  Power,
  Printer,
  Search,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAppWebSocket } from '../hooks/useAppWebSocket.ts';
import type {
  AdminNotification,
  AdminQuestion,
  DashboardAnalytics,
  ExamConfigStatus,
  SubmissionDetail,
  SubmissionSummary,
} from '../types.ts';
import { exportParticipantPdf, exportToCsv, exportToExcel, exportToPdf } from '../utils/exportUtils.ts';
import {
  CategoryBarCard,
  DivisionBreakdownGrid,
  PassFailDonutCard,
  PassRateGaugeCard,
  ScoreCompositionCard,
  WorktailCategoryRateCard,
  WorktailSummaryTrendCard,
} from './AdminCharts.tsx';
import { AdminFirebaseSync } from './AdminFirebaseSync.tsx';
import { AdminGasIntegration } from './AdminGasIntegration.tsx';
import { AdminQuestionManager } from './AdminQuestionManager.tsx';
import { AdminTopNavBar } from './AdminTopNavBar.tsx';
import { BiometricPasskeyCard } from './BiometricPasskeyCard.tsx';
import type { AdminTabKey } from './GlassyFloatingSidebar.tsx';
import { KcicAuthLayout } from './KcicAuthLayout.tsx';
import { useFirebase } from './FirebaseContext.tsx';
import { useToast } from './Toast.tsx';
import { StatsCard } from './StatsCard.tsx';
import { TopRankingCard } from './TopRankingCard.tsx';
import {
  BiometricFlowError,
  checkBiometricSupport,
  loginWithAdminFingerprint,
} from '../utils/webauthn.ts';

gsap.registerPlugin(ScrollTrigger);

interface AdminPortalProps {
  onBackToParticipant: () => void;
  token: string | null;
  onTokenChange: (nextToken: string | null) => void;
  onOpenMonitoring: () => void;
}

type AdminTab = AdminTabKey;

const ADMIN_TAB_META: Record<AdminTab, { title: string; breadcrumb: string }> = {
  dashboard: { title: 'Dashboard', breadcrumb: 'Dashboard' },
  questions: { title: 'Kelola Soal', breadcrumb: 'Kelola Soal' },
  participants: { title: 'Peserta & Divisi', breadcrumb: 'Peserta & Divisi' },
  results: { title: 'Hasil Ujian', breadcrumb: 'Hasil Ujian' },
  reports: { title: 'Laporan & Ekspor', breadcrumb: 'Laporan & Ekspor' },
  gas: { title: 'Google Sheets & GAS', breadcrumb: 'Google Sheets & GAS' },
  firebase: { title: 'Firebase Cloud', breadcrumb: 'Firebase Cloud' },
  settings: { title: 'Pengaturan', breadcrumb: 'Pengaturan' },
  help: { title: 'Bantuan & Panduan', breadcrumb: 'Bantuan' },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  onBackToParticipant,
  token,
  onTokenChange,
  onOpenMonitoring,
}) => {
  const { showToast } = useToast();
  const {
    isAdminAuthorized,
    firestoreConnected,
    cloudSubmissions,
    cloudQuestionCount,
    cloudExamConfig,
    syncExamConfigToFirestore,
    syncSubmissionsToFirestore,
    syncQuestionsToFirestore,
    deleteCloudSubmission,
  } = useFirebase();
  // Auth state (Bearer token stored ONLY in lifted React state memory)
  const [authStatus, setAuthStatus] = useState<{
    loading: boolean;
    configured: boolean;
    envOverride: boolean;
    passkeyCount: number;
  }>({ loading: true, configured: true, envOverride: false, passkeyCount: 0 });
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [biometricIframeBlocked, setBiometricIframeBlocked] = useState(false);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [chartDivision, setChartDivision] = useState<string>('Semua');

  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionSummary[]>([]);
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [isExamActive, setIsExamActive] = useState(true);
  const [gasWebhookUrl, setGasWebhookUrl] = useState('');
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState('');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState('Semua');

  // Detail modal, delete confirmation & individual Print to PDF
  const [detailModal, setDetailModal] = useState<SubmissionDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [printingId, setPrintingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: number;
    nama: string;
    nipkwt: string;
  } | null>(null);
  const [deletingSub, setDeletingSub] = useState(false);

  // Export & notification dropdowns
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportDropdownRef = useRef<HTMLDivElement | null>(null);
  const notifDropdownRef = useRef<HTMLDivElement | null>(null);

  // Real-time notifications
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);

  // Settings form state
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmNewAdminPassword, setConfirmNewAdminPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState('');
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const dashboardScopeRef = useRef<HTMLDivElement | null>(null);
  const hasAnimatedDashboardRef = useRef(false);
  const lastAutoSyncedSigRef = useRef<string>('');
  const pendingCloudDeleteIdsRef = useRef<Set<number>>(new Set());

  // GSAP + ScrollTrigger reveal for Admin Dashboard KPI, Recharts panels & table
  useEffect(() => {
    if (!token || activeTab !== 'dashboard' || !analytics || !dashboardScopeRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (hasAnimatedDashboardRef.current) {
      ScrollTrigger.refresh();
      return;
    }

    hasAnimatedDashboardRef.current = true;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.gsap-kpi-card',
        { y: 14, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.4,
          stagger: 0.06,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );

      gsap.fromTo(
        '.gsap-chart-panel',
        { y: 18, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.45,
          delay: 0.08,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );

      gsap.fromTo(
        '.gsap-ranking-panel',
        { y: 16, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.42,
          delay: 0.14,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );

      gsap.fromTo(
        '.gsap-table-panel',
        { y: 20, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.45,
          delay: 0.18,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );
    }, dashboardScopeRef);

    return () => ctx.revert();
  }, [token, activeTab, analytics]);

  useEffect(() => {
    if (activeTab !== 'dashboard') {
      hasAnimatedDashboardRef.current = false;
    }
  }, [activeTab]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (detailModal && !loadingDetail) {
          setDetailModal(null);
        }
        if (deleteTarget && !deletingSub) {
          setDeleteTarget(null);
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [detailModal, loadingDetail, deleteTarget, deletingSub]);

  // Check initial auth configuration & browser biometric capability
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
      .then((data: { configured: boolean; envOverride: boolean; passkeyCount?: number }) => {
        if (active) {
          setAuthStatus({
            loading: false,
            configured: data.configured,
            envOverride: data.envOverride,
            passkeyCount: typeof data.passkeyCount === 'number' ? data.passkeyCount : 0,
          });
        }
      })
      .catch(() => {
        if (active) {
          setAuthStatus({ loading: false, configured: true, envOverride: false, passkeyCount: 0 });
        }
      });
    return () => {
      active = false;
    };
  }, [token]);

  const fetchDashboardData = useCallback(
    async (authToken: string, divFilter = chartDivision) => {
      setDashboardLoading(true);
      setDashboardError('');
      try {
        const headers = { Authorization: `Bearer ${authToken}` };
        const [dashRes, subRes, qRes, setRes] = await Promise.all([
          fetch(`/api/admin/dashboard?divisi=${encodeURIComponent(divFilter)}`, { headers }),
          fetch('/api/admin/submissions', { headers }),
          fetch('/api/admin/questions', { headers }),
          fetch('/api/admin/settings', { headers }),
        ]);

        if (
          dashRes.status === 401 ||
          subRes.status === 401 ||
          qRes.status === 401 ||
          setRes.status === 401
        ) {
          onTokenChange(null);
          return;
        }

        if (dashRes.ok) {
          const d = (await dashRes.json()) as {
            analytics: DashboardAnalytics;
            isExamActive: boolean;
          };
          setAnalytics(d.analytics);
          setIsExamActive(d.isExamActive);
        } else {
          setDashboardError('Gagal memuat ringkasan analitik dari server.');
        }
        if (subRes.ok) {
          const s = (await subRes.json()) as { submissions: SubmissionSummary[] };
          setSubmissions(s.submissions);
        }
        if (qRes.ok) {
          const q = (await qRes.json()) as { questions: AdminQuestion[] };
          setQuestions(q.questions);
        }
        if (setRes.ok) {
          const cfg = (await setRes.json()) as { isExamActive: boolean; gasWebhookUrl: string };
          setIsExamActive(cfg.isExamActive);
          setGasWebhookUrl(cfg.gasWebhookUrl);
        }

        setLastUpdated(
          new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
      } catch {
        setDashboardError('Tidak dapat menghubungi server. Periksa koneksi jaringan Anda.');
      } finally {
        setDashboardLoading(false);
      }
    },
    [chartDivision, onTokenChange]
  );

  // Load data when authenticated or chart filter changes
  useEffect(() => {
    if (!token) return;
    fetchDashboardData(token, chartDivision);
  }, [token, chartDivision, fetchDashboardData]);

  const chartDivisionRef = useRef(chartDivision);
  const fetchDashboardDataRef = useRef(fetchDashboardData);
  const isAdminAuthorizedRef = useRef(isAdminAuthorized);
  const syncSubmissionsRef = useRef(syncSubmissionsToFirestore);
  const showToastRef = useRef(showToast);

  useEffect(() => {
    chartDivisionRef.current = chartDivision;
    fetchDashboardDataRef.current = fetchDashboardData;
    isAdminAuthorizedRef.current = isAdminAuthorized;
    syncSubmissionsRef.current = syncSubmissionsToFirestore;
    showToastRef.current = showToast;
  }, [chartDivision, fetchDashboardData, isAdminAuthorized, syncSubmissionsToFirestore, showToast]);

  // Real-time WebSocket subscription for instant admin alerts & live analytics
  const handleWsMessage = useCallback(
    (msg: { type: string; payload?: unknown }) => {
      if (msg.type === 'exam:submitted' && msg.payload && token) {
        const sub = msg.payload as SubmissionSummary;
        const alertItem: AdminNotification = {
          id: `${sub.id}-${Date.now()}`,
          nama: sub.nama,
          nipkwt: sub.nipkwt,
          divisi: sub.divisi,
          nilaiAkhir: sub.nilaiAkhir,
          statusKelulusan: sub.statusKelulusan,
          submittedAt: sub.submittedAt,
          read: false,
        };
        setNotifications((prev) => [alertItem, ...prev].slice(0, 20));
        showToastRef.current({
          variant: sub.statusKelulusan === 'LULUS' ? 'success' : 'info',
          title: 'Pengumpulan Ujian Selesai',
          message: `${sub.nama} (${sub.divisi}) — Nilai Akhir ${sub.nilaiAkhir.toFixed(2)}% [${sub.statusKelulusan}]`,
          durationMs: 6000,
        });
        fetchDashboardDataRef.current(token, chartDivisionRef.current);
        if (isAdminAuthorizedRef.current) {
          syncSubmissionsRef.current([sub]).catch(() => {});
        }
      } else if ((msg.type === 'analytics:refresh' || msg.type === 'gas:synced') && token) {
        fetchDashboardDataRef.current(token, chartDivisionRef.current);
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
      fetchDashboardDataRef.current(token, chartDivisionRef.current);
    }
  }, [token]);

  const handleWsAuthInvalid = useCallback(() => {
    showToastRef.current({
      variant: 'warning',
      title: 'Sesi Admin Berakhir',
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

  // Close open dropdowns & modals on outside click or Escape key
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (exportMenuOpen && exportDropdownRef.current && !exportDropdownRef.current.contains(target)) {
        setExportMenuOpen(false);
      }
      if (notifDropdownOpen && notifDropdownRef.current && !notifDropdownRef.current.contains(target)) {
        setNotifDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExportMenuOpen(false);
        setNotifDropdownOpen(false);
        setDetailModal(null);
        if (!deletingSub) setDeleteTarget(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportMenuOpen, notifDropdownOpen, deletingSub]);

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
        message: 'Akses Portal Admin telah dibuka dengan verifikasi biometrik.',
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
    lastAutoSyncedSigRef.current = '';
    pendingCloudDeleteIdsRef.current.clear();
    setActiveTab('dashboard');
    setChartDivision('Semua');
    setAnalytics(null);
    setSubmissions([]);
    setQuestions([]);
    setNotifications([]);
    setDetailModal(null);
    setLoadingDetail(false);
    setPrintingId(null);
    setDeleteTarget(null);
    setDeletingSub(false);
    setExportMenuOpen(false);
    setNotifDropdownOpen(false);
    setSearchQuery('');
    setDivisionFilter('Semua');
    setStatusFilter('Semua');
    setPasswordInput('');
    setConfirmPasswordInput('');
    setAuthError('');
    setBiometricIframeBlocked(false);
    setNewAdminPassword('');
    setConfirmNewAdminPassword('');
    setShowNewPassword(false);
    setSettingsMsg('');
    setDashboardError('');
    setLastUpdated('');
  };

  const currentExamConfig: ExamConfigStatus = useMemo(() => {
    const hasLoaded = questions.length > 0;
    const kompetensiCount = hasLoaded
      ? questions.filter((q) => q.section === 'Kompetensi').length
      : 40;
    const psychotestCount = hasLoaded
      ? questions.filter((q) => q.section === 'Psychotest').length
      : 20;
    return {
      isExamActive,
      kompetensiCount,
      psychotestCount,
      totalCount: kompetensiCount + psychotestCount,
      passingThreshold: 85,
    };
  }, [isExamActive, questions]);

  // Automatic background catch-up sync to Firestore when authenticated Google Admin connects
  useEffect(() => {
    if (!token || !isAdminAuthorized || !firestoreConnected || questions.length === 0) return;
    const missingSubs = submissions.some(
      (s) =>
        !cloudSubmissions.some(
          (cs) =>
            cs.submissionId === s.id &&
            cs.gasSynced === s.gasSynced &&
            cs.nilaiAkhir === s.nilaiAkhir &&
            cs.nama === s.nama &&
            cs.divisi === s.divisi
        )
    );
    const hasStaleCloudSubs = cloudSubmissions.some(
      (cs) =>
        !pendingCloudDeleteIdsRef.current.has(cs.submissionId) &&
        !submissions.some((s) => s.id === cs.submissionId)
    );
    const configDiffers =
      !cloudExamConfig ||
      cloudExamConfig.isExamActive !== currentExamConfig.isExamActive ||
      cloudExamConfig.totalCount !== currentExamConfig.totalCount;
    const questionsDiffer = cloudQuestionCount !== questions.length;

    if (!missingSubs && !hasStaleCloudSubs && !configDiffers && !questionsDiffer) return;

    const sig = `${submissions.length}:${cloudSubmissions.length}:${submissions.filter((s) => s.gasSynced).length}:${questions.length}:${cloudQuestionCount}:${currentExamConfig.isExamActive}`;
    if (lastAutoSyncedSigRef.current === sig) return;
    lastAutoSyncedSigRef.current = sig;

    const syncTasks: Promise<unknown>[] = [];
    if (configDiffers) {
      syncTasks.push(syncExamConfigToFirestore(currentExamConfig));
    }
    if (missingSubs || hasStaleCloudSubs) {
      syncTasks.push(syncSubmissionsToFirestore(submissions, { pruneStale: true }));
    }
    if (questionsDiffer) {
      syncTasks.push(syncQuestionsToFirestore(questions));
    }

    Promise.all(syncTasks).catch(() => {
      lastAutoSyncedSigRef.current = '';
    });
  }, [
    token,
    isAdminAuthorized,
    firestoreConnected,
    submissions,
    questions,
    cloudSubmissions,
    cloudQuestionCount,
    cloudExamConfig,
    currentExamConfig,
    syncExamConfigToFirestore,
    syncSubmissionsToFirestore,
    syncQuestionsToFirestore,
  ]);

  const handleToggleExamActive = async () => {
    if (!token) return;
    const nextVal = !isExamActive;
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isExamActive: nextVal }),
      });
      if (res.status === 401) {
        onTokenChange(null);
        return;
      }
      if (res.ok) {
        setIsExamActive(nextVal);
        const statusText = nextVal ? 'Ujian berhasil DIAKTIFKAN.' : 'Ujian berhasil DINONAKTIFKAN.';
        setSettingsMsg(statusText);
        showToast({
          variant: nextVal ? 'success' : 'warning',
          title: nextVal ? 'Sesi Ujian Dibuka' : 'Sesi Ujian Ditutup',
          message: statusText,
        });
        if (isAdminAuthorized) {
          syncExamConfigToFirestore({
            ...currentExamConfig,
            isExamActive: nextVal,
          }).catch(() => {});
        }
      } else {
        showToast({
          variant: 'error',
          title: 'Gagal Mengubah Status Ujian',
          message: 'Server menolak pembaruan status ujian.',
        });
      }
    } catch {
      showToast({
        variant: 'error',
        title: 'Kesalahan Jaringan',
        message: 'Tidak dapat menghubungi server saat mengubah status ujian.',
      });
    }
  };

  const handleOpenDetail = async (id: number) => {
    if (!token) return;
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/admin/submissions/${id}`, {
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

  const handlePrintParticipant = async (id: number) => {
    if (detailModal && detailModal.id === id) {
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
    setPrintingId(id);
    try {
      const res = await fetch(`/api/admin/submissions/${id}`, {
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

  const handleBulkExport = async (
    format: 'excel' | 'csv' | 'pdf',
    rows: SubmissionSummary[],
    analyticsData?: DashboardAnalytics
  ) => {
    if (rows.length === 0) {
      showToast({
        variant: 'warning',
        title: 'Tidak Ada Data Diekspor',
        message: 'Belum ada data peserta yang sesuai filter saat ini untuk diekspor.',
      });
      return;
    }

    try {
      if (format === 'excel') {
        await exportToExcel(rows);
        showToast({
          variant: 'success',
          title: 'Ekspor Excel Berhasil',
          message: `${rows.length} data hasil ujian peserta berhasil diunduh ke format Excel (.xlsx).`,
        });
      } else if (format === 'csv') {
        exportToCsv(rows);
        showToast({
          variant: 'success',
          title: 'Ekspor CSV Berhasil',
          message: `${rows.length} data hasil ujian peserta berhasil diunduh ke format CSV (.csv).`,
        });
      } else {
        await exportToPdf(rows, analyticsData);
        showToast({
          variant: 'success',
          title: 'Ekspor PDF Berhasil',
          message: `Laporan PDF resmi berisi ${rows.length} data hasil ujian berhasil diunduh.`,
        });
      }
    } catch {
      showToast({
        variant: 'error',
        title: 'Gagal Mengekspor Data',
        message: 'Gagal menyiapkan modul ekspor dokumen. Silakan coba lagi.',
      });
    }
  };

  const executeDeleteSubmission = async (id: number, nama: string) => {
    if (!token) return;
    setDeletingSub(true);
    pendingCloudDeleteIdsRef.current.add(id);
    try {
      const res = await fetch(`/api/admin/submissions/${id}`, {
        method: 'DELETE',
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
          title: 'Gagal Menghapus Data',
          message: err.error || 'Tidak dapat menghapus rekaman ujian peserta.',
        });
        return;
      }
      setDeleteTarget(null);
      await fetchDashboardData(token, chartDivision);
      if (isAdminAuthorized) {
        await deleteCloudSubmission(id).catch(() => {});
      }
      showToast({
        variant: 'info',
        title: 'Data Peserta Dihapus',
        message: `Rekaman ujian atas nama ${nama} berhasil dihapus.`,
      });
    } catch {
      showToast({
        variant: 'error',
        title: 'Kesalahan Jaringan',
        message: 'Gagal menghubungi server saat menghapus data peserta.',
      });
    } finally {
      pendingCloudDeleteIdsRef.current.delete(id);
      setDeletingSub(false);
    }
  };

  const handleSeedDemo = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/seed-demo', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onTokenChange(null);
        return;
      }
      if (res.ok) {
        await fetchDashboardData(token, chartDivision);
        showToast({
          variant: 'info',
          title: 'Data Simulasi Ditambahkan',
          message: '5 rekaman peserta simulasi berhasil dibuat untuk pengujian analitik.',
        });
      } else {
        showToast({
          variant: 'error',
          title: 'Gagal Menambahkan Simulasi',
          message: 'Server gagal membuat data simulasi.',
        });
      }
    } catch {
      showToast({
        variant: 'error',
        title: 'Kesalahan Jaringan',
        message: 'Tidak dapat menghubungi server untuk membuat data simulasi.',
      });
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSettingsMsg('');
    const cleanNew = newAdminPassword.trim();
    if (cleanNew.length < 6) {
      const msg = 'Password baru minimal 6 karakter.';
      setSettingsMsg(msg);
      showToast({ variant: 'error', title: 'Password Terlalu Pendek', message: msg });
      return;
    }
    if (cleanNew !== confirmNewAdminPassword.trim()) {
      const msg = 'Konfirmasi password baru tidak cocok.';
      setSettingsMsg(msg);
      showToast({ variant: 'error', title: 'Konfirmasi Tidak Cocok', message: msg });
      return;
    }
    try {
      const res = await fetch('/api/admin/password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ newPassword: cleanNew }),
      });
      if (res.status === 401) {
        onTokenChange(null);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        const errMsg = data.error || 'Gagal memperbarui password.';
        setSettingsMsg(errMsg);
        showToast({ variant: 'error', title: 'Gagal Memperbarui Password', message: errMsg });
        return;
      }
      setNewAdminPassword('');
      setConfirmNewAdminPassword('');
      const okMsg = 'Password admin berhasil diperbarui.';
      setSettingsMsg(okMsg);
      showToast({ variant: 'success', title: 'Password Diperbarui', message: okMsg });
    } catch {
      const errMsg = 'Gagal menghubungi server saat memperbarui password.';
      setSettingsMsg(errMsg);
      showToast({ variant: 'error', title: 'Kesalahan Jaringan', message: errMsg });
    }
  };

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((s) => {
      if (divisionFilter !== 'Semua' && s.divisi !== divisionFilter) return false;
      if (statusFilter !== 'Semua' && s.statusKelulusan !== statusFilter) return false;
      if (q && !s.nama.toLowerCase().includes(q) && !s.nipkwt.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [submissions, searchQuery, divisionFilter, statusFilter]);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const todayDateLabel = useMemo(() => {
    try {
      return new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return 'Hari ini';
    }
  }, []);

  const sparklineCoords = useMemo(() => {
    const recent = submissions.slice(0, 8).reverse();
    const vals =
      recent.length >= 2
        ? recent.map((s) => Math.max(0, Math.min(100, s.nilaiAkhir)))
        : [
            analytics?.rataRataPsychotest ?? 0,
            analytics?.rataRataAkhir ?? 0,
            analytics?.rataRataKompetensi ?? 0,
          ];
    const width = 320;
    const height = 64;
    const stepX = vals.length > 1 ? width / (vals.length - 1) : width;
    const points = vals.map((v, i) => {
      const x = Number((i * stepX).toFixed(1));
      const y = Number((height - 10 - (v / 100) * (height - 20)).toFixed(1));
      return { x, y, val: v };
    });
    const linePath = points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
      .join(' ');
    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x} ${height} L ${points[0].x} ${height} Z`
        : '';
    return { points, linePath, areaPath };
  }, [submissions, analytics]);

  const formatDateTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatDurationClock = (seconds: number) => {
    const safe = Math.max(0, Math.round(seconds || 0));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // =========================================================================
  // AUTHENTICATION / FIRST-RUN SETUP SCREEN
  // =========================================================================
  if (!token) {
    return (
      <KcicAuthLayout
        activeRole="admin"
        title={authStatus.configured ? 'Login ke Sistem Admin' : 'Aktivasi Password Admin'}
        subtitle="Post Test Employee Competency & Psychotest · KAI Services & KCIC"
        onSelectParticipant={onBackToParticipant}
        onSelectAdmin={() => {}}
        onOpenMonitoring={onOpenMonitoring}
      >
        {authStatus.loading ? (
          <div className="py-8 text-center text-sm text-[#64748B] dark:text-[#94A6C4]">
            Memeriksa konfigurasi akses...
          </div>
        ) : !authStatus.configured ? (
          <form onSubmit={handleSetupAdmin} className="space-y-4">
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-[#1D2D4C] border border-blue-200 dark:border-[#293957] text-xs font-medium text-[#071B49] dark:text-[#F4F7FF] leading-relaxed">
              Belum ada password admin yang terdaftar. Silakan buat password administrator pertama kali
              untuk mengamankan dashboard, kunci jawaban, dan data peserta.
            </div>
            <div>
              <label
                htmlFor="admin-setup-pass"
                className="block text-xs font-bold text-[#071B49] dark:text-[#F4F7FF] mb-1.5"
              >
                Buat Password Admin (Min. 6 karakter)
              </label>
              <div className="relative">
                <input
                  id="admin-setup-pass"
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Masukkan password admin"
                  className="neo-input w-full min-h-[44px] px-3.5 py-2.5 pr-10 rounded-xl text-sm font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((s) => !s)}
                  aria-label={showLoginPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] dark:text-[#94A6C4] hover:text-[#0B1F44] dark:hover:text-[#F4F7FF]"
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label
                htmlFor="admin-setup-confirm"
                className="block text-xs font-bold text-[#0B1F44] dark:text-[#F4F7FF] mb-1.5"
              >
                Konfirmasi Password Admin
              </label>
              <input
                id="admin-setup-confirm"
                type={showLoginPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPasswordInput}
                onChange={(e) => setConfirmPasswordInput(e.target.value)}
                placeholder="Ulangi password admin"
                className="neo-input w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium"
              />
            </div>
            {authError && (
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-[#E10600] text-xs font-bold text-[#E10600] dark:text-red-300">
                {authError}
              </div>
            )}
            <button
              type="submit"
              disabled={authSubmitting}
              className="neo-btn w-full min-h-[46px] py-2.5 rounded-xl bg-[#E10600] hover:bg-[#BD0500] shadow-[0_10px_22px_-8px_rgba(225,6,0,0.55)] text-white font-extrabold text-sm disabled:opacity-60"
            >
              {authSubmitting ? 'Menyimpan...' : 'Aktifkan & Masuk Dashboard'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-login-pass"
                className="block text-xs font-bold text-[#0B1F44] dark:text-[#F4F7FF] mb-1.5"
              >
                Password Administrator
              </label>
              <div className="relative">
                <input
                  id="admin-login-pass"
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Masukkan password admin"
                  className="neo-input w-full min-h-[44px] px-3.5 py-2.5 pr-10 rounded-xl text-sm font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((s) => !s)}
                  aria-label={showLoginPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] dark:text-[#94A6C4] hover:text-[#0B1F44] dark:hover:text-[#F4F7FF]"
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            {authError && (
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-[#E10600] text-xs font-bold text-[#E10600] dark:text-red-300 space-y-2">
                <div>{authError}</div>
                {biometricIframeBlocked && (
                  <a
                    href={typeof window !== 'undefined' ? window.location.href : '/admin'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white dark:bg-[#1D2D4C] border border-[#E2E8F0] dark:border-[#293957] text-[#0B1F44] dark:text-[#F4F7FF] hover:underline"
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
              className="neo-btn w-full min-h-[46px] py-2.5 rounded-xl bg-[#E10600] hover:bg-[#BD0500] shadow-[0_10px_22px_-8px_rgba(225,6,0,0.55)] text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span>{authSubmitting ? 'Memverifikasi...' : 'Masuk Dashboard Admin'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {biometricSupported && authStatus.passkeyCount > 0 && (
              <>
                <div className="relative flex items-center py-0.5">
                  <div className="flex-1 border-t border-[#E2E8F0] dark:border-[#293957]" />
                  <span className="px-3 text-[11px] font-semibold text-[#64748B] dark:text-[#94A6C4]">
                    atau
                  </span>
                  <div className="flex-1 border-t border-[#E2E8F0] dark:border-[#293957]" />
                </div>
                <button
                  type="button"
                  disabled={biometricLoading || authSubmitting}
                  onClick={handleBiometricLogin}
                  className="neo-btn-sm w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#F5F7FA] dark:bg-[#1D2D4C] hover:bg-slate-100 dark:hover:bg-[#25385E] text-[#0B1F44] dark:text-[#F4F7FF] font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <Fingerprint className="w-4 h-4 text-[#007BFF] dark:text-[#60A5FA]" />
                  {biometricLoading ? 'Memindai Sidik Jari...' : 'Masuk dengan Fingerprint / Biometrik'}
                </button>
              </>
            )}

            {biometricSupported && authStatus.passkeyCount === 0 && (
              <p className="text-[11px] text-[#64748B] dark:text-[#94A6C4] text-center pt-1">
                Login sidik jari dapat diaktifkan di menu <strong className="text-[#0B1F44] dark:text-[#F4F7FF]">Pengaturan</strong> setelah masuk.
              </p>
            )}
          </form>
        )}
      </KcicAuthLayout>
    );
  }

  // =========================================================================
  // AUTHENTICATED ADMIN DASHBOARD SHELL (WORKTAIL × KCIC)
  // =========================================================================
  return (
    <div className="min-h-screen flex flex-col neo-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[130] focus:px-4 focus:py-2 focus:rounded-full focus:bg-[#18181B] focus:text-white focus:text-xs focus:font-bold focus:shadow-lg"
      >
        Lewati ke konten utama
      </a>
      {/* Worktail Floating 3-Zone Top Bar */}
      <AdminTopNavBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenMonitoring={onOpenMonitoring}
        onBackToParticipant={onBackToParticipant}
        onLogout={handleLogout}
        wsConnected={wsConnected}
        firestoreConnected={firestoreConnected}
        isAdminAuthorized={isAdminAuthorized}
        notifications={notifications}
        unreadCount={unreadCount}
        notifDropdownOpen={notifDropdownOpen}
        onToggleNotif={() => {
          setNotifDropdownOpen((o) => !o);
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        }}
        onCloseNotif={() => setNotifDropdownOpen(false)}
        notifDropdownRef={notifDropdownRef}
        formatDateTime={formatDateTime}
        totalSubmissionsCount={submissions.length}
        onQuickSearch={() => {
          setActiveTab('results');
          setTimeout(() => {
            document.getElementById('admin-submissions-search')?.focus();
          }, 80);
        }}
      />

      {/* Main Content Area */}
      <main id="main-content" tabIndex={-1} className="flex-1 px-4 sm:px-6 py-6 space-y-6 max-w-[1440px] w-full mx-auto focus:outline-none">
        {/* Worktail Greeting & Action Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            {activeTab !== 'dashboard' && (
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--kcic-text-secondary)] mb-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('dashboard')}
                  className="hover:text-[#18181B] dark:hover:text-white transition-colors"
                >
                  Dashboard
                </button>
                <span aria-hidden="true">/</span>
                <span className="text-[#C2410C] dark:text-[#FB923C]">{ADMIN_TAB_META[activeTab].breadcrumb}</span>
              </div>
            )}
            <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#18181B] dark:text-[#F4F4F5] truncate">
              {activeTab === 'dashboard'
                ? 'Selamat Datang, Administrator!'
                : ADMIN_TAB_META[activeTab].title}
            </h1>
            <p className="text-xs sm:text-[13px] font-medium text-[var(--kcic-text-secondary)] mt-0.5 font-mono-nums">
              Ringkasan evaluasi CUKER EMU TA.2026 · Diperbarui {lastUpdated || '-'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Worktail Date + Live Exam Status Pill */}
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white dark:bg-[#1A1C21] border border-[var(--kcic-border)] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] shadow-2xs">
              <Calendar className="w-3.5 h-3.5 text-[var(--kcic-text-secondary)]" aria-hidden="true" />
              <span className="font-mono-nums">{todayDateLabel}</span>
              <span className="text-[var(--kcic-border-strong)]" aria-hidden="true">
                ·
              </span>
              <span
                className={`inline-flex items-center gap-1.5 font-extrabold ${
                  isExamActive
                    ? 'text-[#16A34A] dark:text-[#4ADE80]'
                    : 'text-[#E10600] dark:text-rose-400'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full ${
                    isExamActive ? 'bg-[#16A34A]' : 'bg-[#E10600]'
                  }`}
                />
                {isExamActive ? 'Ujian AKTIF' : 'Ujian NONAKTIF'}
              </span>
            </div>

            {analytics && analytics.totalPeserta === 0 && (
              <button
                type="button"
                onClick={handleSeedDemo}
                className="neo-btn-sm px-3.5 py-2 rounded-full bg-white dark:bg-[#1A1C21] hover:bg-[var(--kcic-card-2)] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5]"
              >
                Isi 5 Data Simulasi
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleExamActive}
              className={`neo-btn-sm inline-flex items-center gap-1.5 px-4 py-2 rounded-full border-transparent text-xs font-bold text-white whitespace-nowrap ${
                isExamActive
                  ? 'bg-[#E10600] hover:bg-[#B91C1C]'
                  : 'bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:text-[#18181B] dark:hover:bg-white'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              {isExamActive ? 'Nonaktifkan Ujian' : 'Aktifkan Ujian'}
            </button>
          </div>
        </section>

        {dashboardError && (
          <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#E10600] dark:text-rose-300">
            <span className="font-bold">{dashboardError}</span>
            <button
              type="button"
              onClick={() => token && fetchDashboardData(token, chartDivision)}
              className="neo-btn-sm px-3.5 py-1.5 rounded-full border-transparent bg-[#E10600] hover:bg-[#B91C1C] text-white font-bold whitespace-nowrap"
            >
              Muat Ulang Data
            </button>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB: DASHBOARD                                                  */}
        {/* =============================================================== */}
        {activeTab === 'dashboard' && !analytics && dashboardLoading && (
          <div className="space-y-6 animate-pulse">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((k) => (
                <div key={k} className="worktail-card h-36 p-5" />
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="worktail-card lg:col-span-6 h-72" />
              <div className="worktail-card lg:col-span-6 h-72" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="worktail-card lg:col-span-4 h-64" />
              <div className="worktail-card lg:col-span-4 h-64" />
              <div className="worktail-card lg:col-span-4 h-64" />
            </div>
          </div>
        )}

        {activeTab === 'dashboard' && analytics && (
          <div ref={dashboardScopeRef} className="space-y-6">
            {chartDivision !== 'Semua' && (
              <div className="flex items-center justify-between gap-3 bg-[#FBFBF9] dark:bg-[#1A1C21] border border-[#EA580C]/30 rounded-2xl px-4 py-2.5 text-xs text-[#18181B] dark:text-[#F4F4F5]">
                <span>
                  Menampilkan metrik KPI dan grafik khusus untuk{' '}
                  <strong className="font-extrabold">Divisi {chartDivision}</strong>.
                </span>
                <button
                  type="button"
                  onClick={() => setChartDivision('Semua')}
                  className="font-bold text-[#C2410C] dark:text-[#FB923C] hover:underline whitespace-nowrap"
                >
                  Tampilkan Semua Divisi
                </button>
              </div>
            )}

            {/* ROW 1: 4 Worktail Bento KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="gsap-kpi-card">
                <StatsCard
                  title="Total Peserta"
                  value={analytics.totalPeserta}
                  subtitle={`Rata-rata durasi: ${
                    analytics.rataRataDurasiDetik > 0
                      ? formatDurationClock(analytics.rataRataDurasiDetik)
                      : '-'
                  }`}
                  icon={Users}
                  accentTone="blue"
                  glyph="bars"
                  glyphRatio={100}
                  actionLabel="Lihat statistik divisi peserta"
                  onAction={() => setActiveTab('participants')}
                />
              </div>

              <div className="gsap-kpi-card">
                <StatsCard
                  title="Peserta Lulus"
                  value={analytics.pesertaLulus}
                  change={analytics.persentaseKelulusan.toFixed(1)}
                  changeLabel="dari total peserta"
                  icon={CheckCircle2}
                  accentTone="green"
                  trendDirection="up"
                  glyph="gauge"
                  glyphRatio={analytics.persentaseKelulusan}
                  actionLabel="Filter hasil peserta lulus"
                  onAction={() => {
                    setStatusFilter('LULUS');
                    setActiveTab('results');
                  }}
                />
              </div>

              <div className="gsap-kpi-card">
                <StatsCard
                  title="Peserta Tidak Lulus"
                  value={analytics.pesertaTidakLulus}
                  change={
                    analytics.totalPeserta > 0
                      ? (100 - analytics.persentaseKelulusan).toFixed(1)
                      : '0.0'
                  }
                  changeLabel="dari total peserta"
                  icon={XCircle}
                  accentTone="red"
                  trendDirection="down"
                  glyph="dots"
                  glyphRatio={
                    analytics.totalPeserta > 0 ? 100 - analytics.persentaseKelulusan : 0
                  }
                  actionLabel="Filter hasil peserta tidak lulus"
                  onAction={() => {
                    setStatusFilter('TIDAK LULUS');
                    setActiveTab('results');
                  }}
                />
              </div>

              <div className="gsap-kpi-card">
                <StatsCard
                  title="Rata-rata Nilai Akhir"
                  value={analytics.rataRataAkhir.toFixed(2)}
                  subtitle={`Komp: ${analytics.rataRataKompetensi.toFixed(1)}% · Psy: ${analytics.rataRataPsychotest.toFixed(1)}%`}
                  icon={TrendingUp}
                  accentTone="purple"
                  glyph="ratio"
                  glyphRatio={analytics.rataRataAkhir}
                  actionLabel="Buka laporan dan ekspor nilai"
                  onAction={() => setActiveTab('reports')}
                />
              </div>
            </div>

            {/* ROW 2: Worktail Middle Bento Row (Hatched Category Bars + Coral Area Trend) */}
            <div className="gsap-charts-row grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="gsap-chart-panel lg:col-span-6">
                <WorktailCategoryRateCard
                  categoryAverages={analytics.categoryAverages}
                  selectedDivision={chartDivision}
                  onSelectDivision={setChartDivision}
                />
              </div>
              <div className="gsap-chart-panel lg:col-span-6">
                <WorktailSummaryTrendCard
                  analytics={analytics}
                  selectedDivision={chartDivision}
                  onSelectDivision={setChartDivision}
                />
              </div>
            </div>

            {/* ROW 3: Worktail Bottom 3 Bento Summary Cards (100% Real Data) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Card 1: Top Peringkat Peserta (Upcoming Birthdays pattern) */}
              <div className="worktail-card lg:col-span-4 p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                      Top Peringkat Peserta
                    </h2>
                    <p className="text-[11px] font-medium text-[var(--kcic-text-secondary)]">
                      3 nilai akhir tertinggi saat ini
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      document
                        .getElementById('admin-top-ranking')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    aria-label="Lihat tabel peringkat lengkap"
                    title="Lihat tabel peringkat lengkap"
                    className="w-7 h-7 rounded-full border border-[var(--kcic-border)] bg-white dark:bg-[#22252C] hover:bg-[#18181B] hover:text-white dark:hover:bg-[#F4F3EE] dark:hover:text-[#18181B] text-[#52525B] dark:text-[#A1A1AA] flex items-center justify-center transition-colors shrink-0"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {(analytics.topPerformers ?? []).length === 0 ? (
                  <div className="py-8 text-center text-xs text-[var(--kcic-text-secondary)] my-auto">
                    Belum ada peringkat peserta untuk filter divisi ini.
                  </div>
                ) : (
                  <div className="space-y-3 my-auto">
                    {(analytics.topPerformers ?? []).slice(0, 3).map((p, idx) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleOpenDetail(p.id)}
                        className="w-full flex items-center justify-between gap-3 p-2.5 rounded-2xl hover:bg-[var(--kcic-card-2)] transition-colors text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                              idx === 0
                                ? 'bg-[#EA580C]/15 text-[#EA580C]'
                                : 'bg-[var(--kcic-card-2)] text-[#18181B] dark:text-[#F4F4F5]'
                            }`}
                          >
                            {getInitials(p.nama)}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] truncate">
                              {p.nama}
                            </div>
                            <div className="text-[11px] font-medium text-[var(--kcic-text-secondary)] truncate font-mono-nums">
                              {p.divisi} · {p.nipkwt}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold font-mono-nums shrink-0 ${
                            p.statusKelulusan === 'LULUS'
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-[#16A34A] dark:text-[#4ADE80]'
                              : 'bg-orange-50 dark:bg-orange-950/50 text-[#EA580C]'
                          }`}
                        >
                          {p.nilaiAkhir.toFixed(1)}%
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Card 2: Status Evaluasi & Bobot (Payroll Status pattern) */}
              <div className="worktail-card lg:col-span-4 p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h2 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                      Status Evaluasi &amp; Bobot
                    </h2>
                    <p className="text-[11px] font-medium text-[var(--kcic-text-secondary)]">
                      Kelulusan resmi &gt; 85.00%
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    aria-label="Buka pengaturan akses ujian"
                    title="Buka pengaturan akses ujian"
                    className="w-7 h-7 rounded-full border border-[var(--kcic-border)] bg-white dark:bg-[#22252C] hover:bg-[#18181B] hover:text-white dark:hover:bg-[#F4F3EE] dark:hover:text-[#18181B] text-[#52525B] dark:text-[#A1A1AA] flex items-center justify-center transition-colors shrink-0"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-[#16A34A] dark:text-[#4ADE80] flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] truncate">
                          Kompetensi (Bobot ⅔)
                        </div>
                        <div className="text-[11px] text-[var(--kcic-text-secondary)] truncate">
                          {currentExamConfig.kompetensiCount} soal aktif
                        </div>
                      </div>
                    </div>
                    <span className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5] font-mono-nums shrink-0">
                      {analytics.rataRataKompetensi.toFixed(1)}%
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-amber-50 dark:bg-amber-950/40 text-[#EA580C] flex items-center justify-center shrink-0">
                        <Award className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] truncate">
                          Psychotest (Bobot ⅓)
                        </div>
                        <div className="text-[11px] text-[var(--kcic-text-secondary)] truncate">
                          {currentExamConfig.psychotestCount} soal aktif
                        </div>
                      </div>
                    </div>
                    <span className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5] font-mono-nums shrink-0">
                      {analytics.rataRataPsychotest.toFixed(1)}%
                    </span>
                  </div>
                </div>

                {/* Real Submissions Mini Area Sparkline */}
                <div className="mt-4 pt-2">
                  <svg
                    viewBox="0 0 320 64"
                    className="w-full h-16 overflow-visible"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="worktailEvalSpark" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#818CF8" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#818CF8" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    {sparklineCoords.areaPath && (
                      <path d={sparklineCoords.areaPath} fill="url(#worktailEvalSpark)" />
                    )}
                    {sparklineCoords.linePath && (
                      <path
                        d={sparklineCoords.linePath}
                        fill="none"
                        stroke="#818CF8"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {sparklineCoords.points.length > 0 && (
                      <circle
                        cx={sparklineCoords.points[sparklineCoords.points.length - 1].x}
                        cy={sparklineCoords.points[sparklineCoords.points.length - 1].y}
                        r="4"
                        fill="#EA580C"
                      />
                    )}
                  </svg>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--kcic-text-secondary)] font-mono-nums mt-1">
                    <span>Total {currentExamConfig.totalCount} soal</span>
                    <span>
                      Rata akhir {analytics.rataRataAkhir.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 3: Pengumpulan Terbaru (Pending Leave Requests pattern) */}
              <div className="worktail-card lg:col-span-4 p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                      Pengumpulan Terbaru
                    </h2>
                    <p className="text-[11px] font-medium text-[var(--kcic-text-secondary)]">
                      Peserta yang baru menyelesaikan ujian
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('results')}
                    aria-label="Lihat semua hasil ujian"
                    title="Lihat semua hasil ujian"
                    className="w-7 h-7 rounded-full border border-[var(--kcic-border)] bg-white dark:bg-[#22252C] hover:bg-[#18181B] hover:text-white dark:hover:bg-[#F4F3EE] dark:hover:text-[#18181B] text-[#52525B] dark:text-[#A1A1AA] flex items-center justify-center transition-colors shrink-0"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {filteredSubmissions.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[var(--kcic-text-secondary)] my-auto">
                    Belum ada pengumpulan ujian terbaru.
                  </div>
                ) : (
                  <div className="space-y-3 my-auto">
                    {filteredSubmissions.slice(0, 3).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleOpenDetail(s.id)}
                        className="w-full flex items-center justify-between gap-3 p-2.5 rounded-2xl hover:bg-[var(--kcic-card-2)] transition-colors text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-full bg-[var(--kcic-card-2)] text-[#18181B] dark:text-[#F4F4F5] flex items-center justify-center text-xs font-extrabold shrink-0">
                            {getInitials(s.nama)}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] truncate">
                              {s.nama}
                            </div>
                            <div className="text-[11px] font-medium text-[var(--kcic-text-secondary)] truncate font-mono-nums">
                              {s.divisi} · {s.nipkwt}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-extrabold whitespace-nowrap shrink-0 ${
                            s.statusKelulusan === 'LULUS'
                              ? 'text-[#16A34A] dark:text-[#4ADE80]'
                              : 'text-[#E10600] dark:text-rose-400'
                          }`}
                        >
                          {s.statusKelulusan === 'LULUS' ? 'Lulus' : 'Tidak Lulus'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Secondary Detailed Analytics Row (Preserved All Charts) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="gsap-chart-panel lg:col-span-4">
                <PassFailDonutCard
                  lulus={analytics.pesertaLulus}
                  tidakLulus={analytics.pesertaTidakLulus}
                  total={analytics.totalPeserta}
                  passRate={analytics.persentaseKelulusan}
                  selectedDivision={chartDivision}
                  onSelectDivision={setChartDivision}
                />
              </div>
              <div className="gsap-chart-panel lg:col-span-4">
                <ScoreCompositionCard
                  avgKompetensi={analytics.rataRataKompetensi}
                  avgPsychotest={analytics.rataRataPsychotest}
                  avgAkhir={analytics.rataRataAkhir}
                  totalPeserta={analytics.totalPeserta}
                />
              </div>
              <div className="gsap-chart-panel lg:col-span-4">
                <PassRateGaugeCard
                  passRate={analytics.persentaseKelulusan}
                  totalPeserta={analytics.totalPeserta}
                />
              </div>
              <div className="gsap-chart-panel lg:col-span-12">
                <CategoryBarCard categoryAverages={analytics.categoryAverages} />
              </div>
            </div>

            {/* Top 1-10 Rankings */}
            <div id="admin-top-ranking" className="gsap-ranking-panel">
              <TopRankingCard
                rankings={analytics.topPerformers ?? []}
                totalPeserta={analytics.totalPeserta}
                selectedDivision={chartDivision}
                onSelectDivision={setChartDivision}
                onOpenDetail={handleOpenDetail}
                onPrintParticipant={handlePrintParticipant}
                printingId={printingId}
              />
            </div>

            {/* Recent Participants Table */}
            <div className="gsap-table-panel">
              <SubmissionsTableCard
                title="Daftar Peserta Terbaru"
                submissions={filteredSubmissions.slice(0, 15)}
                totalMatching={filteredSubmissions.length}
                onViewAll={() => setActiveTab('results')}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                divisionFilter={divisionFilter}
                onDivisionChange={setDivisionFilter}
                statusFilter={statusFilter}
                onStatusChange={setStatusFilter}
                exportMenuOpen={exportMenuOpen}
                exportDropdownRef={exportDropdownRef}
                onToggleExportMenu={() => setExportMenuOpen((o) => !o)}
                onCloseExportMenu={() => setExportMenuOpen(false)}
                onBulkExport={(format) => handleBulkExport(format, filteredSubmissions, analytics)}
                onOpenDetail={handleOpenDetail}
                onPrintParticipant={handlePrintParticipant}
                printingId={printingId}
                onRequestDelete={(s) =>
                  setDeleteTarget({ id: s.id, nama: s.nama, nipkwt: s.nipkwt })
                }
                formatDateTime={formatDateTime}
              />
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB: KELOLA SOAL                                                */}
        {/* =============================================================== */}
        {activeTab === 'questions' && (
          <AdminQuestionManager
            questions={questions}
            token={token}
            onUnauthorized={() => onTokenChange(null)}
            onRefresh={async () => {
              await fetchDashboardData(token, chartDivision);
              if (isAdminAuthorized) {
                const res = await fetch('/api/admin/questions', {
                  headers: { Authorization: `Bearer ${token}` },
                });
                if (res.status === 401) {
                  onTokenChange(null);
                  return;
                }
                if (res.ok) {
                  const data = (await res.json()) as { questions: AdminQuestion[] };
                  const kompCnt = data.questions.filter((q) => q.section === 'Kompetensi').length;
                  const psyCnt = data.questions.filter((q) => q.section === 'Psychotest').length;
                  await Promise.allSettled([
                    syncQuestionsToFirestore(data.questions),
                    syncExamConfigToFirestore({
                      isExamActive,
                      kompetensiCount: kompCnt,
                      psychotestCount: psyCnt,
                      totalCount: kompCnt + psyCnt,
                      passingThreshold: 85,
                    }),
                  ]);
                }
              }
            }}
          />
        )}

        {/* =============================================================== */}
        {/* TAB: HASIL UJIAN                                                */}
        {/* =============================================================== */}
        {activeTab === 'results' && !analytics && dashboardLoading && (
          <div className="worktail-card h-80 animate-pulse" />
        )}
        {activeTab === 'results' && analytics && (
          <SubmissionsTableCard
            title="Seluruh Hasil Ujian Peserta"
            submissions={filteredSubmissions}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            divisionFilter={divisionFilter}
            onDivisionChange={setDivisionFilter}
            statusFilter={statusFilter}
            onStatusChange={setStatusFilter}
            exportMenuOpen={exportMenuOpen}
            exportDropdownRef={exportDropdownRef}
            onToggleExportMenu={() => setExportMenuOpen((o) => !o)}
            onCloseExportMenu={() => setExportMenuOpen(false)}
            onBulkExport={(format) => handleBulkExport(format, filteredSubmissions, analytics)}
            onOpenDetail={handleOpenDetail}
            onPrintParticipant={handlePrintParticipant}
            printingId={printingId}
            onRequestDelete={(s) => setDeleteTarget({ id: s.id, nama: s.nama, nipkwt: s.nipkwt })}
            formatDateTime={formatDateTime}
          />
        )}

        {/* =============================================================== */}
        {/* TAB: PESERTA & DIVISI                                           */}
        {/* =============================================================== */}
        {activeTab === 'participants' && !analytics && dashboardLoading && (
          <div className="space-y-4 animate-pulse">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[0, 1, 2].map((k) => (
                <div key={k} className="worktail-card h-36" />
              ))}
            </div>
            <div className="worktail-card h-72" />
          </div>
        )}
        {activeTab === 'participants' && analytics && (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-extrabold text-[#18181B] dark:text-[#F4F4F5] mb-3">
                Statistik Performa Berdasarkan Divisi
              </h2>
              <DivisionBreakdownGrid divisionStats={analytics.divisionStats} />
            </div>
            <SubmissionsTableCard
              title="Direktori Peserta Post Test"
              submissions={filteredSubmissions}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              divisionFilter={divisionFilter}
              onDivisionChange={setDivisionFilter}
              statusFilter={statusFilter}
              onStatusChange={setStatusFilter}
              exportMenuOpen={exportMenuOpen}
              exportDropdownRef={exportDropdownRef}
              onToggleExportMenu={() => setExportMenuOpen((o) => !o)}
              onCloseExportMenu={() => setExportMenuOpen(false)}
              onBulkExport={(format) => handleBulkExport(format, filteredSubmissions, analytics)}
              onOpenDetail={handleOpenDetail}
              onPrintParticipant={handlePrintParticipant}
              printingId={printingId}
              onRequestDelete={(s) => setDeleteTarget({ id: s.id, nama: s.nama, nipkwt: s.nipkwt })}
              formatDateTime={formatDateTime}
            />
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB: LAPORAN & EKSPOR OTOMATIS                                  */}
        {/* =============================================================== */}
        {activeTab === 'reports' && !analytics && dashboardLoading && (
          <div className="worktail-card h-72 animate-pulse" />
        )}
        {activeTab === 'reports' && analytics && (
          <div className="space-y-6">
            <div className="worktail-card p-6">
              <h2 className="text-lg font-extrabold text-[#18181B] dark:text-[#F4F4F5] mb-1">
                Pusat Laporan &amp; Ekspor Data Otomatis
              </h2>
              <p className="text-xs text-[var(--kcic-text-secondary)] mb-6">
                Unduh rekap hasil ujian karyawan KAI Services &amp; KCIC dalam format Excel (.xlsx),
                CSV, atau PDF siap cetak.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="border border-[var(--kcic-border)] bg-[var(--kcic-card-2)] rounded-2xl p-5 flex flex-col justify-between">
                  <div>
                    <FileSpreadsheet className="w-8 h-8 text-[#16A34A] mb-3" />
                    <h3 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                      Ekspor Excel (.xlsx)
                    </h3>
                    <p className="text-xs text-[var(--kcic-text-secondary)] mt-1 mb-4">
                      Workbook 2 sheet: Sheet 1 (Kolom A–G sesuai format Google Spreadsheet) dan Sheet 2
                      (Detail Pelaksanaan).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleBulkExport('excel', filteredSubmissions, analytics)}
                    className="neo-btn w-full py-2.5 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    Unduh Excel (.xlsx)
                  </button>
                </div>

                <div className="border border-[var(--kcic-border)] bg-[var(--kcic-card-2)] rounded-2xl p-5 flex flex-col justify-between">
                  <div>
                    <FileText className="w-8 h-8 text-[#EA580C] mb-3" />
                    <h3 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                      Ekspor CSV (.csv)
                    </h3>
                    <p className="text-xs text-[var(--kcic-text-secondary)] mt-1 mb-4">
                      Format teks terpisah koma berstandar UTF-8 untuk impor cepat ke sistem HR atau
                      Google Sheets.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleBulkExport('csv', filteredSubmissions, analytics)}
                    className="neo-btn w-full py-2.5 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold"
                  >
                    Unduh CSV (.csv)
                  </button>
                </div>

                <div className="border border-[var(--kcic-border)] bg-[var(--kcic-card-2)] rounded-2xl p-5 flex flex-col justify-between">
                  <div>
                    <Download className="w-8 h-8 text-[#18181B] dark:text-[#F4F4F5] mb-3" />
                    <h3 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                      Laporan Resmi PDF (.pdf)
                    </h3>
                    <p className="text-xs text-[var(--kcic-text-secondary)] mt-1 mb-4">
                      Dokumen PDF lanskap lengkap dengan ringkasan statistik kelulusan, rata-rata nilai,
                      dan tabel hasil peserta.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleBulkExport('pdf', filteredSubmissions, analytics)}
                    className="neo-btn w-full py-2.5 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-white text-white dark:text-[#18181B] text-xs font-bold"
                  >
                    Unduh Laporan PDF
                  </button>
                </div>
              </div>
            </div>

            <DivisionBreakdownGrid divisionStats={analytics.divisionStats} />
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB: GOOGLE SHEETS & GAS                                        */}
        {/* =============================================================== */}
        {activeTab === 'gas' && (
          <AdminGasIntegration
            token={token}
            initialWebhookUrl={gasWebhookUrl}
            onWebhookSaved={(u) => setGasWebhookUrl(u)}
            onSubmissionsRefresh={() => fetchDashboardData(token, chartDivision)}
            onUnauthorized={() => onTokenChange(null)}
          />
        )}

        {/* =============================================================== */}
        {/* TAB: FIREBASE CLOUD & FIRESTORE                                 */}
        {/* =============================================================== */}
        {activeTab === 'firebase' && (
          <AdminFirebaseSync
            submissions={submissions}
            questions={questions}
            examConfig={currentExamConfig}
          />
        )}

        {/* =============================================================== */}
        {/* TAB: PENGATURAN                                                 */}
        {/* =============================================================== */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="worktail-card p-6 space-y-4">
              <h2 className="text-base font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                Kontrol Pelaksanaan Ujian
              </h2>
              <p className="text-xs text-[var(--kcic-text-secondary)]">
                Aktifkan atau nonaktifkan akses peserta ke ujian secara real-time. Perubahan langsung
                berlaku di seluruh perangkat peserta.
              </p>
              <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[var(--kcic-card-2)] border border-[var(--kcic-border)]">
                <div>
                  <div className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                    {isExamActive ? 'Ujian Sedang Dibuka' : 'Ujian Sedang Ditutup'}
                  </div>
                  <div className="text-xs text-[var(--kcic-text-secondary)]">
                    Ambang batas kelulusan tetap: &gt; 85% (⅔ Kompetensi + ⅓ Psychotest)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleToggleExamActive}
                  className={`neo-btn-sm border-transparent px-4 py-2 rounded-full text-xs font-bold text-white shrink-0 ${
                    isExamActive
                      ? 'bg-[#E10600] hover:bg-[#B91C1C]'
                      : 'bg-[#16A34A] hover:bg-emerald-700'
                  }`}
                >
                  {isExamActive ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
              </div>

              {settingsMsg && (
                <div className="p-3 rounded-xl bg-[var(--kcic-card-2)] border border-[var(--kcic-border)] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5]">
                  {settingsMsg}
                </div>
              )}
            </div>

            <div className="worktail-card p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#EA580C]" />
                <h2 className="text-base font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                  Keamanan Password Administrator
                </h2>
              </div>

              {authStatus.envOverride ? (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/50 text-xs text-amber-950 dark:text-amber-200 font-medium flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Password admin saat ini dikelola melalui environment variable{' '}
                    <code className="font-mono font-bold">ADMIN_PASSWORD</code> di server.
                  </span>
                </div>
              ) : (
                <form onSubmit={handleUpdatePassword} className="space-y-3">
                  <div>
                    <label
                      htmlFor="admin-new-pass"
                      className="block text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1"
                    >
                      Password Admin Baru (Min. 6 karakter)
                    </label>
                    <div className="relative">
                      <input
                        id="admin-new-pass"
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={newAdminPassword}
                        onChange={(e) => setNewAdminPassword(e.target.value)}
                        placeholder="Masukkan password baru"
                        className="neo-input w-full px-3.5 py-2.5 pr-10 rounded-xl text-sm font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((s) => !s)}
                        aria-label={showNewPassword ? 'Sembunyikan password' : 'Lihat password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--kcic-text-secondary)] hover:text-[#18181B] dark:hover:text-white"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="admin-confirm-new-pass"
                      className="block text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1"
                    >
                      Konfirmasi Password Baru
                    </label>
                    <input
                      id="admin-confirm-new-pass"
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmNewAdminPassword}
                      onChange={(e) => setConfirmNewAdminPassword(e.target.value)}
                      placeholder="Ulangi password baru"
                      className="neo-input w-full px-3.5 py-2.5 rounded-xl text-sm font-medium"
                    />
                  </div>
                  <button
                    type="submit"
                    className="neo-btn px-5 py-2.5 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-white text-white dark:text-[#18181B] text-xs font-bold"
                  >
                    Perbarui Password
                  </button>
                </form>
              )}
            </div>

            <BiometricPasskeyCard
              token={token}
              onUnauthorized={() => onTokenChange(null)}
              onPasskeyCountChange={(count) =>
                setAuthStatus((prev) =>
                  prev.passkeyCount === count ? prev : { ...prev, passkeyCount: count }
                )
              }
            />
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB: BANTUAN & PANDUAN SISTEM                                   */}
        {/* =============================================================== */}
        {activeTab === 'help' && (
          <div className="space-y-6">
            <div className="worktail-card p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C2410C] dark:text-[#FB923C] mb-1">
                    <HelpCircle className="w-3.5 h-3.5" />
                    Panduan Operasional Enterprise
                  </div>
                  <h2 className="text-lg font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                    Pusat Bantuan Sistem Post Test KAI Services &amp; KCIC
                  </h2>
                  <p className="text-xs text-[var(--kcic-text-secondary)] mt-1 max-w-2xl leading-relaxed">
                    Referensi resmi tata cara pengelolaan soal, aturan penilaian kelulusan, pemantauan
                    real-time, login biometrik sidik jari, dan sinkronisasi data cloud.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenMonitoring}
                  className="neo-btn-sm inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-white text-white dark:text-[#18181B] border-transparent text-xs font-bold whitespace-nowrap shrink-0"
                >
                  <Activity className="w-3.5 h-3.5" />
                  Buka Monitoring Live
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="worktail-card p-5 space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#EA580C]/12 text-[#EA580C] flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                      Struktur Ujian &amp; Acak Soal Anti-Contek
                    </h3>
                    <p className="text-[11px] text-[var(--kcic-text-secondary)]">
                      Total {currentExamConfig.totalCount} soal aktif saat ini
                    </p>
                  </div>
                </div>
                <ul className="text-xs text-[#18181B]/90 dark:text-[#CBD5E1] space-y-1.5 leading-relaxed list-disc pl-4">
                  <li>
                    <strong>Bagian 1 — Kompetensi ({currentExamConfig.kompetensiCount} soal):</strong>{' '}
                    Pengetahuan KAI Services &amp; KCIC, K3, SOP &amp; APD, serta Basic Cleaning.
                  </li>
                  <li>
                    <strong>Bagian 2 — Psychotest ({currentExamConfig.psychotestCount} soal):</strong>{' '}
                    Logika numerik, ketelitian kerja, dan pemahaman situasional.
                  </li>
                  <li>
                    Urutan soal dan opsi jawaban diacak per peserta dengan algoritma Fisher-Yates tanpa
                    mengubah bank soal asli.
                  </li>
                </ul>
                <button
                  type="button"
                  onClick={() => setActiveTab('questions')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#C2410C] dark:text-[#FB923C] hover:underline"
                >
                  Kelola Bank Soal
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="worktail-card p-5 space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#6366F1]/12 text-[#6366F1] dark:text-[#A5B4FC] flex items-center justify-center shrink-0">
                    <BarChart2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                      Formula Penilaian &amp; Kelulusan Resmi
                    </h3>
                    <p className="text-[11px] text-[var(--kcic-text-secondary)]">
                      Standar evaluasi karyawan CUKER EMU TA.2026
                    </p>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--kcic-card-2)] border border-[var(--kcic-border)] text-xs font-mono-nums text-[#18181B] dark:text-[#F4F4F5]">
                  Nilai Akhir = (⅔ × Nilai Kompetensi) + (⅓ × Nilai Psychotest)
                </div>
                <p className="text-xs text-[var(--kcic-text-secondary)] leading-relaxed">
                  Peserta dinyatakan <strong className="text-[#16A34A] dark:text-[#4ADE80]">LULUS</strong>{' '}
                  apabila Nilai Akhir lebih besar dari <strong className="font-mono-nums">85.00%</strong>{' '}
                  (&gt; 85%). Perhitungan dilakukan penuh di server dan tidak dapat dimanipulasi dari sisi
                  peramban peserta.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('reports')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#C2410C] dark:text-[#FB923C] hover:underline"
                >
                  Buka Pusat Laporan &amp; Ekspor
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="worktail-card p-5 space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-[#16A34A] dark:text-[#4ADE80] flex items-center justify-center shrink-0">
                    <Fingerprint className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                      Login Biometrik / Fingerprint (WebAuthn)
                    </h3>
                    <p className="text-[11px] text-[var(--kcic-text-secondary)]">
                      Akses cepat Admin &amp; Dashboard Monitoring
                    </p>
                  </div>
                </div>
                <p className="text-xs text-[var(--kcic-text-secondary)] leading-relaxed">
                  Daftarkan sidik jari atau kunci layar perangkat melalui menu Pengaturan agar dapat masuk ke
                  Portal Admin maupun Dashboard Monitoring tanpa mengetik password setiap sesi. Jika browser
                  membuka aplikasi di dalam iframe preview yang membatasi WebAuthn, buka tautan di tab baru.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#C2410C] dark:text-[#FB923C] hover:underline"
                >
                  Atur Fingerprint &amp; Keamanan
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="worktail-card p-5 space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#0891B2]/12 text-[#0891B2] dark:text-[#22D3EE] flex items-center justify-center shrink-0">
                    <Cloud className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                      Sinkronisasi Google Sheets &amp; Firebase Cloud
                    </h3>
                    <p className="text-[11px] text-[var(--kcic-text-secondary)]">
                      Backup otomatis &amp; pencatatan spreadsheet real-time
                    </p>
                  </div>
                </div>
                <p className="text-xs text-[var(--kcic-text-secondary)] leading-relaxed">
                  Setiap pengumpulan ujian otomatis dikirim ke Google Apps Script Webhook (jika URL aktif)
                  serta disinkronkan ke koleksi Firestore saat Admin Cloud terotorisasi.
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveTab('gas')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#C2410C] dark:text-[#FB923C] hover:underline"
                  >
                    Konfigurasi GAS
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('firebase')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#6366F1] dark:text-[#A5B4FC] hover:underline"
                  >
                    Status Firebase Cloud
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ================================================================= */}
      {/* DETAIL JAWABAN PESERTA MODAL (ADMIN ONLY)                        */}
      {/* ================================================================= */}
      <AnimatePresence>
        {(detailModal || loadingDetail) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            data-lenis-prevent
            className="fixed inset-0 z-50 bg-black/55 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="admin-detail-modal-title"
              initial={{ opacity: 0, scale: 0.97, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="neo-card-lg rounded-3xl max-w-4xl w-full p-6 my-8 max-h-[90vh] flex flex-col"
            >
              {loadingDetail || !detailModal ? (
                <div className="py-12 text-center text-sm text-[var(--kcic-text-secondary)]">
                  Memuat detail jawaban peserta...
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--kcic-border)]">
                    <div>
                      <h2
                        id="admin-detail-modal-title"
                        className="text-lg font-extrabold text-[#18181B] dark:text-[#F4F4F5]"
                      >
                        Detail Jawaban Peserta — {detailModal.nama}
                      </h2>
                      <p className="text-xs text-[var(--kcic-text-secondary)] mt-0.5 font-medium">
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
                        className="neo-btn-sm border-transparent inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-white text-white dark:text-[#18181B] text-xs font-bold whitespace-nowrap"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print to PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailModal(null)}
                        aria-label="Tutup detail"
                        className="neo-btn-sm p-1.5 rounded-full bg-white dark:bg-[#22252C] text-[var(--kcic-text-secondary)] hover:text-[#18181B] dark:hover:text-white"
                        title="Tutup"
                      >
                        <X className="w-4 h-4" />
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
                      <div className="text-base font-extrabold text-[#EA580C] font-mono-nums">
                        {detailModal.nilaiPsychotest.toFixed(2)}% ({detailModal.benarPsychotest}/
                        {detailModal.totalPsychotest})
                      </div>
                    </div>
                    <div className="bg-[var(--kcic-card-2)] border border-[var(--kcic-border)] p-3 rounded-2xl">
                      <div className="text-[var(--kcic-text-secondary)] font-semibold">
                        Nilai Akhir Gabungan
                      </div>
                      <div className="text-base font-extrabold text-[#18181B] dark:text-[#F4F4F5] font-mono-nums">
                        {detailModal.nilaiAkhir.toFixed(2)}%
                      </div>
                    </div>
                    <div className="bg-[var(--kcic-card-2)] border border-[var(--kcic-border)] p-3 rounded-2xl">
                      <div className="text-[var(--kcic-text-secondary)] font-semibold inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#EA580C]" />
                        Durasi Pengerjaan
                      </div>
                      <div className="text-base font-extrabold text-[#18181B] dark:text-[#F4F4F5] font-mono-nums">
                        {formatDurationClock(detailModal.durationSeconds)}
                      </div>
                    </div>
                    <div
                      className={`p-3 rounded-2xl border ${
                        detailModal.statusKelulusan === 'LULUS'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-700/60 text-[#16A34A] dark:text-[#4ADE80]'
                          : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-700/60 text-[#E10600] dark:text-rose-400'
                      }`}
                    >
                      <div className="text-[#18181B] dark:text-[#F4F4F5] font-semibold">
                        Status Kelulusan
                      </div>
                      <div className="text-base font-extrabold">{detailModal.statusKelulusan}</div>
                    </div>
                  </div>

                  <div data-lenis-prevent className="flex-1 overflow-y-auto mt-4 space-y-2.5 pr-1">
                    {detailModal.details.map((d, idx) => (
                      <div
                        key={d.questionId}
                        className={`p-3.5 rounded-2xl border text-xs ${
                          d.isCorrect
                            ? 'bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-300 dark:border-emerald-700/50'
                            : 'bg-red-50/60 dark:bg-red-950/25 border-red-300 dark:border-red-700/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                            #{idx + 1} · {d.section} ({d.category} — {d.subcategory})
                          </span>
                          <span
                            className={`font-extrabold ${
                              d.isCorrect ? 'text-[#16A34A] dark:text-[#4ADE80]' : 'text-[#E10600] dark:text-rose-400'
                            }`}
                          >
                            {d.isCorrect ? 'BENAR' : 'SALAH'}
                          </span>
                        </div>
                        <p className="text-[#18181B] dark:text-[#F4F4F5] font-semibold mb-2">
                          {d.question}
                        </p>
                        <div className="flex flex-wrap gap-4 text-[11px] text-[var(--kcic-text-secondary)]">
                          <span>
                            Jawaban Peserta:{' '}
                            <strong className="font-mono-nums text-[#18181B] dark:text-[#F4F4F5]">
                              {d.participantAnswer ?? 'Tidak dijawab'}
                            </strong>
                          </span>
                          <span className="text-[#16A34A] dark:text-[#4ADE80]">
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

      {/* ================================================================= */}
      {/* DELETE SUBMISSION CONFIRMATION MODAL                              */}
      {/* ================================================================= */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            data-lenis-prevent
            className="fixed inset-0 z-50 bg-black/55 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="admin-delete-modal-title"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="neo-card-lg rounded-3xl max-w-md w-full p-6"
            >
              <div className="flex items-start gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-700/60 text-[#E10600] flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    id="admin-delete-modal-title"
                    className="text-base font-extrabold text-[#18181B] dark:text-[#F4F4F5]"
                  >
                    Hapus Hasil Ujian Peserta?
                  </h2>
                  <p className="text-xs text-[var(--kcic-text-secondary)] mt-1 leading-relaxed">
                    Data hasil ujian atas nama{' '}
                    <strong className="text-[#18181B] dark:text-[#F4F4F5]">
                      {deleteTarget.nama}
                    </strong>{' '}
                    (NIPKWT <span className="font-mono-nums">{deleteTarget.nipkwt}</span>) akan
                    dihapus dari database lokal dan Firestore Cloud.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={deletingSub}
                  onClick={() => setDeleteTarget(null)}
                  className="neo-btn-sm px-4 py-2 rounded-full bg-white dark:bg-[#22252C] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] hover:bg-[var(--kcic-card-2)]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deletingSub}
                  onClick={() => executeDeleteSubmission(deleteTarget.id, deleteTarget.nama)}
                  className="neo-btn px-4 py-2 rounded-full bg-[#E10600] hover:bg-[#B91C1C] text-white text-xs font-bold disabled:opacity-60"
                >
                  {deletingSub ? 'Menghapus...' : 'Ya, Hapus Data'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// =========================================================================
// REUSABLE SUBMISSIONS TABLE COMPONENT
// =========================================================================

interface SubmissionsTableProps {
  title: string;
  submissions: SubmissionSummary[];
  totalMatching?: number;
  onViewAll?: () => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  divisionFilter: string;
  onDivisionChange: (val: string) => void;
  statusFilter: string;
  onStatusChange: (val: string) => void;
  exportMenuOpen: boolean;
  exportDropdownRef: React.RefObject<HTMLDivElement | null>;
  onToggleExportMenu: () => void;
  onCloseExportMenu: () => void;
  onBulkExport: (format: 'excel' | 'csv' | 'pdf') => void;
  onOpenDetail: (id: number) => void;
  onPrintParticipant: (id: number) => void;
  printingId: number | null;
  onRequestDelete: (submission: SubmissionSummary) => void;
  formatDateTime: (iso: string) => string;
}

const SubmissionsTableCard: React.FC<SubmissionsTableProps> = ({
  title,
  submissions,
  totalMatching,
  onViewAll,
  searchQuery,
  onSearchChange,
  divisionFilter,
  onDivisionChange,
  statusFilter,
  onStatusChange,
  exportMenuOpen,
  exportDropdownRef,
  onToggleExportMenu,
  onCloseExportMenu,
  onBulkExport,
  onOpenDetail,
  onPrintParticipant,
  printingId,
  onRequestDelete,
  formatDateTime,
}) => (
  <div className="worktail-card overflow-hidden">
    <div className="p-4 sm:p-5 border-b border-[var(--kcic-border)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-[#EA580C]" />
          <h2 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">{title}</h2>
        </div>
        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="lg:hidden inline-flex items-center gap-1 text-xs font-bold text-[#C2410C] dark:text-[#FB923C] hover:underline whitespace-nowrap"
          >
            Lihat Semua
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 sm:flex-none sm:w-56">
          <Search
            aria-hidden="true"
            className="w-3.5 h-3.5 text-[var(--kcic-text-secondary)] absolute left-3 top-1/2 -translate-y-1/2"
          />
          <input
            id="admin-submissions-search"
            type="text"
            aria-label="Cari nama atau NIPKWT peserta"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari nama atau NIPKWT..."
            className="neo-input w-full pl-8 pr-3 py-2 rounded-full text-xs font-medium"
          />
        </div>

        <select
          aria-label="Filter divisi peserta"
          value={divisionFilter}
          onChange={(e) => onDivisionChange(e.target.value)}
          className="neo-input px-3 py-2 rounded-full text-xs font-bold"
        >
          <option value="Semua">Semua Divisi</option>
          <option value="Regular">Regular</option>
          <option value="Salonisasi">Salonisasi</option>
          <option value="Boggie">Boggie</option>
        </select>

        <select
          aria-label="Filter status kelulusan"
          value={statusFilter}
          onChange={(e) => onStatusChange(e.target.value)}
          className="neo-input px-3 py-2 rounded-full text-xs font-bold"
        >
          <option value="Semua">Semua Status</option>
          <option value="LULUS">LULUS</option>
          <option value="TIDAK LULUS">TIDAK LULUS</option>
        </select>

        <div ref={exportDropdownRef} className="relative">
          <button
            type="button"
            onClick={onToggleExportMenu}
            aria-haspopup="menu"
            aria-expanded={exportMenuOpen}
            className="neo-btn-sm inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white dark:bg-[#22252C] hover:bg-[var(--kcic-card-2)] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>

          {exportMenuOpen && (
            <div className="neo-card-lg absolute right-0 mt-1.5 w-44 rounded-2xl z-30 py-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  onBulkExport('excel');
                  onCloseExportMenu();
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-[var(--kcic-card-2)] font-bold text-[#18181B] dark:text-[#F4F4F5]"
              >
                Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkExport('csv');
                  onCloseExportMenu();
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-[var(--kcic-card-2)] font-bold text-[#18181B] dark:text-[#F4F4F5]"
              >
                CSV (.csv)
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkExport('pdf');
                  onCloseExportMenu();
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-[var(--kcic-card-2)] font-bold text-[#18181B] dark:text-[#F4F4F5]"
              >
                Laporan PDF (.pdf)
              </button>
            </div>
          )}
        </div>

        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="hidden lg:inline-flex items-center gap-1 text-xs font-bold text-[#C2410C] dark:text-[#FB923C] hover:underline whitespace-nowrap shrink-0 ml-1"
          >
            Lihat Semua
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>

    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-[var(--kcic-card-2)] text-[var(--kcic-text-secondary)] text-xs border-b border-[var(--kcic-border)]">
            <th className="py-3 px-4 font-bold">No</th>
            <th className="py-3 px-4 font-bold">Nama</th>
            <th className="py-3 px-4 font-bold">NIPKWT</th>
            <th className="py-3 px-4 font-bold">Divisi</th>
            <th className="py-3 px-4 font-bold text-right">Kompetensi (66,67%)</th>
            <th className="py-3 px-4 font-bold text-right">Psychotest (33,33%)</th>
            <th className="py-3 px-4 font-bold text-right">Nilai Akhir</th>
            <th className="py-3 px-4 font-bold">Status</th>
            <th className="py-3 px-4 font-bold text-right">Durasi</th>
            <th className="py-3 px-4 font-bold">Sheets</th>
            <th className="py-3 px-4 font-bold">Waktu Ujian</th>
            <th className="py-3 px-4 font-bold text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--kcic-border)] text-xs">
          {submissions.map((s, idx) => (
            <tr key={s.id} className="hover:bg-[var(--kcic-card-2)]/70 transition-colors">
              <td className="py-3 px-4 font-mono-nums font-semibold text-[var(--kcic-text-secondary)]">
                {idx + 1}
              </td>
              <td className="py-3 px-4 font-bold text-[#18181B] dark:text-[#F4F4F5]">{s.nama}</td>
              <td className="py-3 px-4 font-mono-nums text-[var(--kcic-text-secondary)]">
                {s.nipkwt}
              </td>
              <td className="py-3 px-4 text-[#18181B] dark:text-[#F4F4F5]">{s.divisi}</td>
              <td className="py-3 px-4 text-right font-mono-nums text-[#6366F1] dark:text-[#A5B4FC] font-bold">
                {s.nilaiKompetensi.toFixed(2)}
              </td>
              <td className="py-3 px-4 text-right font-mono-nums text-[#7C3AED] dark:text-[#A78BFA] font-bold">
                {s.nilaiPsychotest.toFixed(2)}
              </td>
              <td className="py-3 px-4 text-right font-mono-nums font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                {s.nilaiAkhir.toFixed(2)}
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
              <td className="py-3 px-4 text-right font-mono-nums text-[var(--kcic-text-secondary)] whitespace-nowrap">
                {`${String(Math.floor(Math.max(0, s.durationSeconds || 0) / 60)).padStart(2, '0')}:${String(
                  Math.max(0, s.durationSeconds || 0) % 60
                ).padStart(2, '0')}`}
              </td>
              <td className="py-3 px-4 whitespace-nowrap font-bold">
                <span
                  className={
                    s.gasSynced
                      ? 'text-[#16A34A] dark:text-[#4ADE80]'
                      : 'text-[var(--kcic-text-secondary)]'
                  }
                >
                  {s.gasSynced ? 'Tercatat' : 'Belum'}
                </span>
              </td>
              <td className="py-3 px-4 font-mono-nums text-[var(--kcic-text-secondary)] whitespace-nowrap">
                {formatDateTime(s.submittedAt)}
              </td>
              <td className="py-3 px-4 text-right whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => onOpenDetail(s.id)}
                  className="neo-btn-sm border-transparent inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-white text-white dark:text-[#18181B] text-[11px] font-bold mr-2 whitespace-nowrap"
                >
                  <Eye className="w-3 h-3" />
                  Detail
                </button>
                <button
                  type="button"
                  disabled={printingId === s.id}
                  onClick={() => onPrintParticipant(s.id)}
                  title="Print Ringkasan Hasil ke PDF"
                  className="neo-btn-sm inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white dark:bg-[#22252C] hover:bg-[var(--kcic-card-2)] text-[#18181B] dark:text-[#F4F4F5] text-[11px] font-bold mr-2 whitespace-nowrap disabled:opacity-50"
                >
                  <Printer className="w-3 h-3" />
                  {printingId === s.id ? 'Menyiapkan...' : 'Print PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => onRequestDelete(s)}
                  className="neo-btn-sm p-1.5 rounded-full bg-white dark:bg-[#22252C] text-[var(--kcic-text-secondary)] hover:text-[#E10600] hover:bg-red-50 dark:hover:bg-red-950/40"
                  title="Hapus Data"
                  aria-label={`Hapus data ${s.nama}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </td>
            </tr>
          ))}
          {submissions.length === 0 && (
            <tr>
              <td colSpan={12} className="py-10 text-center text-[var(--kcic-text-secondary)]">
                Belum ada peserta yang menyelesaikan ujian atau sesuai kriteria filter.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>

    {typeof totalMatching === 'number' && totalMatching > submissions.length && onViewAll && (
      <div className="px-5 py-3 border-t border-[var(--kcic-border)] bg-[var(--kcic-card-2)] flex items-center justify-between text-xs">
        <span className="text-[var(--kcic-text-secondary)] font-mono-nums font-medium">
          Menampilkan {submissions.length} data terbaru dari total {totalMatching} hasil ujian.
        </span>
        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-1 font-bold text-[#C2410C] dark:text-[#FB923C] hover:underline whitespace-nowrap"
        >
          Lihat Semua Hasil
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    )}
  </div>
);
