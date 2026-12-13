import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Fingerprint,
  Info,
  Plus,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type { AdminPasskeyInfo } from '../types.ts';
import {
  BiometricFlowError,
  checkBiometricSupport,
  detectDefaultDeviceLabel,
  registerAdminFingerprint,
  type BiometricSupportInfo,
} from '../utils/webauthn.ts';
import { useToast } from './Toast.tsx';

interface BiometricPasskeyCardProps {
  token: string;
  onUnauthorized: () => void;
  onPasskeyCountChange?: (count: number) => void;
}

export const BiometricPasskeyCard: React.FC<BiometricPasskeyCardProps> = ({
  token,
  onUnauthorized,
  onPasskeyCountChange,
}) => {
  const { showToast } = useToast();
  const [credentials, setCredentials] = useState<AdminPasskeyInfo[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deviceName, setDeviceName] = useState<string>(detectDefaultDeviceLabel);
  const [iframeBlockedHint, setIframeBlockedHint] = useState(false);
  const [supportChecked, setSupportChecked] = useState(false);
  const [supportInfo, setSupportInfo] = useState<BiometricSupportInfo>({
    supported: false,
    platformAvailable: false,
    secureContext: false,
    inIframe: false,
  });

  const onUnauthorizedRef = React.useRef(onUnauthorized);
  const onPasskeyCountChangeRef = React.useRef(onPasskeyCountChange);

  useEffect(() => {
    onUnauthorizedRef.current = onUnauthorized;
    onPasskeyCountChangeRef.current = onPasskeyCountChange;
  }, [onUnauthorized, onPasskeyCountChange]);

  useEffect(() => {
    let active = true;
    checkBiometricSupport()
      .then((info) => {
        if (active) setSupportInfo(info);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setSupportChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadCredentials = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch('/api/admin/webauthn/credentials', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onUnauthorizedRef.current();
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as { credentials: AdminPasskeyInfo[] };
        const list = Array.isArray(data.credentials) ? data.credentials : [];
        setCredentials(list);
        onPasskeyCountChangeRef.current?.(list.length);
      }
    } catch {
      // Ignore silent load errors
    } finally {
      setLoadingList(false);
    }
  }, [token]);

  useEffect(() => {
    loadCredentials();
  }, [loadCredentials]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (registering) return;
    setRegistering(true);
    setIframeBlockedHint(false);
    try {
      const updatedList = await registerAdminFingerprint(token, deviceName);
      setCredentials(updatedList);
      onPasskeyCountChange?.(updatedList.length);
      setDeviceName(detectDefaultDeviceLabel());
      showToast({
        variant: 'success',
        title: 'Fingerprint Terdaftar',
        message: 'Sidik jari / biometrik perangkat kini dapat digunakan untuk login Admin & Monitoring.',
      });
    } catch (err) {
      if (err instanceof BiometricFlowError && err.unauthorized) {
        onUnauthorized();
        return;
      }
      if (err instanceof BiometricFlowError && err.iframeBlocked) {
        setIframeBlockedHint(true);
      }
      showToast({
        variant: 'error',
        title: 'Gagal Mendaftarkan Biometrik',
        message:
          err instanceof Error
            ? err.message
            : 'Tidak dapat mendaftarkan sidik jari pada perangkat ini.',
      });
    } finally {
      setRegistering(false);
    }
  };

  const handleDelete = async (cred: AdminPasskeyInfo) => {
    if (deletingId) return;
    setDeletingId(cred.id);
    try {
      const res = await fetch(
        `/api/admin/webauthn/credentials/${encodeURIComponent(cred.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        showToast({
          variant: 'error',
          title: 'Gagal Menghapus Perangkat',
          message: errData.error || 'Tidak dapat menghapus perangkat biometrik.',
        });
        return;
      }
      const data = (await res.json()) as { credentials: AdminPasskeyInfo[] };
      const list = Array.isArray(data.credentials) ? data.credentials : [];
      setCredentials(list);
      onPasskeyCountChange?.(list.length);
      showToast({
        variant: 'info',
        title: 'Perangkat Biometrik Dihapus',
        message: `${cred.deviceName} tidak lagi dapat digunakan untuk login sidik jari.`,
      });
    } catch {
      showToast({
        variant: 'error',
        title: 'Kesalahan Jaringan',
        message: 'Gagal menghubungi server saat menghapus perangkat biometrik.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const formatTimestamp = (iso: string | null) => {
    if (!iso) return 'Belum pernah dipakai';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const directAppHref = typeof window !== 'undefined' ? window.location.href : '/admin';

  return (
    <div className="worktail-card p-6 space-y-4 lg:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#EA580C]/10 dark:bg-[#FB923C]/15 border border-[#EA580C]/25 dark:border-[#FB923C]/30 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center shrink-0">
            <Fingerprint className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
              Login Sidik Jari &amp; Biometrik (Passkey)
            </h2>
            <p className="text-xs text-[var(--kcic-text-secondary)] mt-0.5 leading-relaxed">
              Daftarkan sensor sidik jari (Android / Touch ID / Windows Hello) untuk masuk cepat ke{' '}
              <strong className="text-[#18181B] dark:text-[#F4F4F5]">Portal Admin</strong> dan{' '}
              <strong className="text-[#18181B] dark:text-[#F4F4F5]">Dashboard Monitoring</strong> tanpa mengetik password.
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
            credentials.length > 0
              ? 'bg-emerald-500/10 border-emerald-500/30 text-[#16A34A] dark:text-emerald-400'
              : 'bg-[var(--kcic-card-2)] border-[var(--kcic-border)] text-[var(--kcic-text-secondary)]'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          {credentials.length > 0
            ? `${credentials.length} Perangkat Aktif`
            : 'Belum Ada Perangkat'}
        </span>
      </div>

      {(supportInfo.inIframe || iframeBlockedHint) && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2 leading-relaxed">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span>
              Anda sedang mengakses aplikasi di dalam jendela pratinjau (iframe). Jika browser memblokir
              sensor sidik jari, buka aplikasi langsung di tab browser penuh.
            </span>
          </div>
          <a
            href={directAppHref}
            target="_blank"
            rel="noopener noreferrer"
            className="neo-btn-sm inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#22252C] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] whitespace-nowrap shrink-0"
          >
            Buka di Tab Baru
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {supportChecked && !supportInfo.supported && (
        <div className="p-3 rounded-2xl bg-red-50 dark:bg-[#E10600]/15 border border-[#E10600]/30 text-xs font-semibold text-[#E10600] dark:text-rose-400">
          Browser Anda saat ini belum mendukung WebAuthn / Passkey. Gunakan Chrome, Edge, atau Safari versi terbaru.
        </div>
      )}

      {supportChecked && supportInfo.supported && !supportInfo.secureContext && (
        <div className="p-3 rounded-2xl bg-red-50 dark:bg-[#E10600]/15 border border-[#E10600]/30 text-xs font-semibold text-[#E10600] dark:text-rose-400">
          Pendaftaran sidik jari / biometrik hanya dapat berjalan melalui koneksi aman HTTPS atau localhost.
        </div>
      )}

      {/* Register new biometric device form */}
      <form onSubmit={handleRegister} className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          maxLength={80}
          value={deviceName}
          onChange={(e) => setDeviceName(e.target.value)}
          aria-label="Nama perangkat biometrik"
          placeholder="Nama perangkat (misal: HP Android Admin)"
          className="neo-input flex-1 px-4 py-2.5 rounded-full text-sm font-medium"
        />
        <button
          type="submit"
          disabled={registering || !supportChecked || !supportInfo.supported || !supportInfo.secureContext}
          className="neo-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-[#E5E4DE] text-white dark:text-[#18181B] text-xs font-bold whitespace-nowrap disabled:opacity-60"
        >
          <Plus className="w-4 h-4" />
          {registering ? 'Memindai Sidik Jari...' : 'Daftarkan Fingerprint Perangkat Ini'}
        </button>
      </form>

      {/* Registered devices list */}
      <div className="space-y-2 pt-1">
        {loadingList ? (
          <div className="py-4 text-xs font-medium text-[var(--kcic-text-secondary)]">
            Memuat daftar perangkat biometrik terdaftar...
          </div>
        ) : credentials.length === 0 ? (
          <div className="p-4 rounded-2xl bg-[var(--kcic-card-2)] border border-dashed border-[var(--kcic-border-strong)] text-xs text-[var(--kcic-text-secondary)] text-center">
            Belum ada sidik jari yang terdaftar. Daftarkan perangkat ini agar login berikutnya cukup sentuh sensor sidik jari.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {credentials.map((cred) => (
              <div
                key={cred.id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--kcic-card-2)] border border-[var(--kcic-border)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-white dark:bg-[#1A1C21] border border-[var(--kcic-border)] text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center shrink-0">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#18181B] dark:text-[#F4F4F5] truncate">
                      {cred.deviceName}
                    </div>
                    <div className="text-[11px] text-[var(--kcic-text-secondary)] truncate">
                      Didaftarkan: {formatTimestamp(cred.createdAt)}
                    </div>
                    <div className="text-[11px] text-[var(--kcic-text-secondary)] truncate">
                      Terakhir dipakai: {formatTimestamp(cred.lastUsedAt)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={deletingId === cred.id}
                  onClick={() => handleDelete(cred)}
                  title="Hapus perangkat biometrik"
                  aria-label={`Hapus ${cred.deviceName}`}
                  className="neo-btn-sm p-2 rounded-full bg-white dark:bg-[#1A1C21] text-[#E10600] dark:text-rose-400 hover:bg-red-50 dark:hover:bg-red-950/30 shrink-0 disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
