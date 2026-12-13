import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Database,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { firebaseConfig } from '../firebase.ts';
import type { AdminQuestion, ExamConfigStatus, SubmissionSummary } from '../types.ts';
import { useFirebase } from './FirebaseContext.tsx';
import { useToast } from './Toast.tsx';

interface AdminFirebaseSyncProps {
  submissions: SubmissionSummary[];
  questions: AdminQuestion[];
  examConfig: ExamConfigStatus;
}

export const AdminFirebaseSync: React.FC<AdminFirebaseSyncProps> = ({
  submissions,
  questions,
  examConfig,
}) => {
  const { showToast } = useToast();
  const {
    user,
    authReady,
    isAdminAuthorized,
    firestoreConnected,
    connectionError,
    authError,
    firestoreError,
    cloudExamConfig,
    cloudSubmissions,
    cloudQuestionCount,
    syncing,
    lastSyncedAt,
    signInWithGoogle,
    signOutFirebase,
    syncAllToFirestore,
    deleteCloudSubmission,
    recheckConnection,
  } = useFirebase();

  const [checkingConn, setCheckingConn] = useState(false);

  const handleRecheck = async () => {
    setCheckingConn(true);
    try {
      const ok = await recheckConnection();
      showToast({
        variant: ok ? 'success' : 'error',
        title: ok ? 'Koneksi Firestore Aktif' : 'Koneksi Firestore Gagal',
        message: ok
          ? `Berhasil terhubung ke database ${firebaseConfig.firestoreDatabaseId}.`
          : 'Tidak dapat menjangkau server Firestore.',
      });
    } finally {
      setCheckingConn(false);
    }
  };

  const handleGoogleSignIn = async () => {
    const ok = await signInWithGoogle();
    if (ok) {
      showToast({
        variant: 'success',
        title: 'Autentikasi Google Admin Berhasil',
        message: 'Akses Firestore Cloud untuk hasil ujian dan bank soal telah diaktifkan.',
      });
    }
  };

  const handleSyncAll = async () => {
    try {
      const res = await syncAllToFirestore({
        submissions,
        questions,
        examConfig,
      });
      showToast({
        variant: 'success',
        title: 'Sinkronisasi Firebase Selesai',
        message: `${res.submissionsSynced} hasil peserta, ${res.questionsSynced} soal rahasia, dan konfigurasi ujian tersimpan di Firestore.`,
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Gagal Sinkronisasi Firestore',
        message: err instanceof Error ? err.message : 'Terjadi kesalahan saat menulis ke Firestore.',
      });
    }
  };

  const handleDeleteCloud = async (submissionId: number, nama: string) => {
    try {
      await deleteCloudSubmission(submissionId);
      showToast({
        variant: 'info',
        title: 'Data Cloud Dihapus',
        message: `Rekaman hasil ujian ${nama} dihapus dari Firestore.`,
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Gagal Menghapus Data Cloud',
        message: err instanceof Error ? err.message : 'Operasi hapus gagal.',
      });
    }
  };

  const formatDurationClock = (seconds: number) => {
    const safe = Math.max(0, Math.round(seconds || 0));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* Header & Auth Card */}
      <div className="worktail-card p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[var(--kcic-border)]">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#18181B] dark:bg-[#F4F3EE] text-white dark:text-[#18181B] flex items-center justify-center shrink-0 shadow-xs">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                Firebase Cloud &amp; Firestore Real-Time Database
              </h2>
              <p className="text-xs text-[var(--kcic-text-secondary)] mt-0.5">
                Project ID: <code className="font-mono font-bold text-[#18181B] dark:text-[#F4F4F5]">{firebaseConfig.projectId}</code> ·
                Database: <code className="font-mono">{firebaseConfig.firestoreDatabaseId}</code>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRecheck}
              disabled={checkingConn}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--kcic-border)] bg-white dark:bg-[#22252C] hover:bg-[var(--kcic-card-2)] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingConn ? 'animate-spin' : ''}`} />
              Uji Koneksi
            </button>

            {user ? (
              <button
                type="button"
                onClick={signOutFirebase}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/60 text-xs font-bold text-[#E10600] dark:text-rose-400 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar Google ({user.email})
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={!authReady}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-[#E5E4DE] text-white dark:text-[#18181B] text-xs font-bold disabled:opacity-60 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                Masuk Google Admin
              </button>
            )}
          </div>
        </div>

        {/* Status Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">
          <div className="p-4 rounded-2xl border border-[var(--kcic-border)] bg-[var(--kcic-card-2)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--kcic-text-secondary)]">
                Status Jaringan Firestore
              </span>
              {firestoreConnected ? (
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] dark:text-emerald-400" />
              ) : (
                <CloudOff className="w-4 h-4 text-[#E10600] dark:text-rose-400" />
              )}
            </div>
            <div className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5] mt-1.5">
              {firestoreConnected === null
                ? 'Memeriksa koneksi...'
                : firestoreConnected
                ? 'Terhubung (Online)'
                : 'Terputus / Offline'}
            </div>
            {connectionError && (
              <p className="text-[11px] text-[#E10600] dark:text-rose-400 mt-1 font-medium">{connectionError}</p>
            )}
          </div>

          <div className="p-4 rounded-2xl border border-[var(--kcic-border)] bg-[var(--kcic-card-2)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--kcic-text-secondary)]">
                Otorisasi RBAC Admin
              </span>
              <ShieldCheck
                className={`w-4 h-4 ${
                  isAdminAuthorized ? 'text-[#16A34A] dark:text-emerald-400' : 'text-[#EA580C] dark:text-[#FB923C]'
                }`}
              />
            </div>
            <div className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5] mt-1.5">
              {!user
                ? 'Belum Login Google'
                : isAdminAuthorized
                ? 'Terverifikasi Admin'
                : 'Akses Ditolak'}
            </div>
            <p className="text-[11px] text-[var(--kcic-text-secondary)] mt-1 truncate">
              {user?.email || 'Masuk dengan akun Google Admin untuk menulis ke Firestore.'}
            </p>
          </div>

          <div className="p-4 rounded-2xl border border-[var(--kcic-border)] bg-[var(--kcic-card-2)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--kcic-text-secondary)]">
                Status Konfigurasi Cloud
              </span>
              <Database className="w-4 h-4 text-[#6366F1] dark:text-[#A5B4FC]" />
            </div>
            <div className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5] mt-1.5">
              {cloudExamConfig
                ? cloudExamConfig.isExamActive
                  ? 'Ujian Aktif di Cloud'
                  : 'Ujian Nonaktif di Cloud'
                : 'Belum Disinkronkan'}
            </div>
            <p className="text-[11px] text-[var(--kcic-text-secondary)] mt-1">
              {lastSyncedAt
                ? `Sinkronisasi terakhir: ${new Date(lastSyncedAt).toLocaleTimeString('id-ID')}`
                : 'Klik Sinkronkan untuk mencadangkan ke Firestore.'}
            </p>
          </div>
        </div>

        {(authError || firestoreError) && (
          <div className="mt-4 p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-[#E10600]/40 text-xs text-[#E10600] dark:text-rose-400 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="break-words">
              <div className="font-extrabold">Peringatan Akses Firebase</div>
              <div className="mt-0.5 font-medium">{authError || firestoreError}</div>
            </div>
          </div>
        )}

        {/* Sync Controls */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-[#EA580C]/8 dark:bg-[#FB923C]/12 border border-[#EA580C]/25 dark:border-[#FB923C]/30">
          <div className="text-xs text-[#18181B] dark:text-[#F4F4F5] space-y-1">
            <div className="font-extrabold">
              Sinkronisasi Database Lokal &rarr; Cloud Firestore (Terproteksi Rules)
            </div>
            <div className="text-[var(--kcic-text-secondary)] font-medium font-mono-nums">
              Lokal: <strong className="text-[#18181B] dark:text-[#F4F4F5]">{submissions.length}</strong> hasil peserta ·{' '}
              <strong className="text-[#18181B] dark:text-[#F4F4F5]">{questions.length}</strong> soal | Cloud Firestore:{' '}
              <strong className="text-[#18181B] dark:text-[#F4F4F5]">{cloudSubmissions.length}</strong> hasil peserta ·{' '}
              <strong className="text-[#18181B] dark:text-[#F4F4F5]">{cloudQuestionCount}</strong> soal
            </div>
          </div>

          <button
            type="button"
            disabled={!isAdminAuthorized || syncing}
            onClick={handleSyncAll}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold disabled:opacity-50 transition-colors"
          >
            <UploadCloud className="w-4 h-4" />
            {syncing ? 'Menyinkronkan...' : 'Sinkronkan Semua ke Firestore'}
          </button>
        </div>
      </div>

      {/* Live Firestore Submissions Table */}
      <div className="worktail-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--kcic-border)] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
              Data Hasil Ujian di Cloud Firestore (Live onSnapshot)
            </h3>
            <p className="text-[11px] text-[var(--kcic-text-secondary)]">
              Hanya dapat dibaca dan dikelola oleh Administrator terautentikasi Google.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full border border-[var(--kcic-border)] bg-[var(--kcic-card-2)] text-xs font-extrabold font-mono-nums text-[#EA580C] dark:text-[#FB923C]">
            {cloudSubmissions.length} Rekaman
          </span>
        </div>

        {!isAdminAuthorized ? (
          <div className="p-8 text-center text-xs font-medium text-[var(--kcic-text-secondary)]">
            Silakan masuk menggunakan akun Google Administrator untuk melihat rekaman real-time
            Firestore.
          </div>
        ) : cloudSubmissions.length === 0 ? (
          <div className="p-8 text-center text-xs font-medium text-[var(--kcic-text-secondary)]">
            Belum ada rekaman hasil ujian di Firestore. Klik{' '}
            <strong className="text-[#18181B] dark:text-[#F4F4F5]">
              Sinkronkan Semua ke Firestore
            </strong>{' '}
            di atas untuk mengunggah data saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[var(--kcic-card-2)] text-[var(--kcic-text-secondary)] text-[11px] uppercase tracking-wider border-b border-[var(--kcic-border)]">
                  <th className="py-3 px-4 font-bold">ID</th>
                  <th className="py-3 px-4 font-bold">Nama</th>
                  <th className="py-3 px-4 font-bold">NIPKWT</th>
                  <th className="py-3 px-4 font-bold">Divisi</th>
                  <th className="py-3 px-4 font-bold text-right">Kompetensi</th>
                  <th className="py-3 px-4 font-bold text-right">Psychotest</th>
                  <th className="py-3 px-4 font-bold text-right">Nilai Akhir</th>
                  <th className="py-3 px-4 font-bold">Status</th>
                  <th className="py-3 px-4 font-bold text-right">Durasi</th>
                  <th className="py-3 px-4 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--kcic-border)] text-xs">
                {cloudSubmissions.map((s) => (
                  <tr key={s.submissionId} className="hover:bg-[var(--kcic-card-2)]/70 transition-colors">
                    <td className="py-3 px-4 font-mono-nums text-[var(--kcic-text-secondary)] font-semibold">
                      #{s.submissionId}
                    </td>
                    <td className="py-3 px-4 font-bold text-[#18181B] dark:text-[#F4F4F5]">
                      {s.nama}
                    </td>
                    <td className="py-3 px-4 font-mono-nums text-[var(--kcic-text-secondary)]">
                      {s.nipkwt}
                    </td>
                    <td className="py-3 px-4 text-[#18181B] dark:text-[#F4F4F5]">{s.divisi}</td>
                    <td className="py-3 px-4 text-right font-mono-nums font-semibold text-[#6366F1] dark:text-[#A5B4FC]">
                      {s.nilaiKompetensi.toFixed(2)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono-nums font-semibold text-[#EA580C] dark:text-[#FB923C]">
                      {s.nilaiPsychotest.toFixed(2)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono-nums font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                      {s.nilaiAkhir.toFixed(2)}%
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-extrabold ${
                          s.statusKelulusan === 'LULUS'
                            ? 'text-[#16A34A] dark:text-emerald-400'
                            : 'text-[#E10600] dark:text-rose-400'
                        }`}
                      >
                        {s.statusKelulusan}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-nums text-[var(--kcic-text-secondary)]">
                      {formatDurationClock(s.durationSeconds)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteCloud(s.submissionId, s.nama)}
                        className="p-1.5 rounded-full border border-[var(--kcic-border)] bg-white dark:bg-[#22252C] text-[var(--kcic-text-secondary)] hover:text-[#E10600] hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                        title="Hapus dari Firestore"
                        aria-label={`Hapus data ${s.nama} dari Firestore`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
