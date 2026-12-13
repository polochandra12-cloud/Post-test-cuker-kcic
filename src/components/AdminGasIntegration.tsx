import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Download, FileCode2, Link2, RefreshCw, TableProperties } from 'lucide-react';
import type { GasBundleFile } from '../types.ts';
import { useToast } from './Toast.tsx';

interface AdminGasIntegrationProps {
  token: string;
  initialWebhookUrl: string;
  onWebhookSaved: (url: string) => void;
  onSubmissionsRefresh: () => Promise<void>;
  onUnauthorized?: () => void;
}

export const AdminGasIntegration: React.FC<AdminGasIntegrationProps> = ({
  token,
  initialWebhookUrl,
  onWebhookSaved,
  onSubmissionsRefresh,
  onUnauthorized,
}) => {
  const { showToast } = useToast();
  const [webhookUrl, setWebhookUrl] = useState(initialWebhookUrl);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [bundleFiles, setBundleFiles] = useState<GasBundleFile[]>([]);
  const [bundleLoading, setBundleLoading] = useState(false);
  const [bundleError, setBundleError] = useState('');
  const [activeFile, setActiveFile] = useState<string>('Code.gs');
  const [copiedFile, setCopiedFile] = useState<string>('');

  useEffect(() => {
    setWebhookUrl(initialWebhookUrl);
  }, [initialWebhookUrl]);

  const loadBundle = useCallback(async () => {
    setBundleLoading(true);
    setBundleError('');
    try {
      const r = await fetch('/api/admin/gas/bundle', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (r.status === 401) {
        onUnauthorized?.();
        return;
      }
      if (!r.ok) {
        const err = (await r.json().catch(() => ({}))) as { error?: string };
        setBundleError(err.error || 'Gagal memuat paket kode Google Apps Script.');
        return;
      }
      const data = (await r.json().catch(() => ({}))) as { files?: GasBundleFile[] };
      if (data.files) {
        setBundleFiles(data.files);
      }
    } catch {
      setBundleError('Tidak dapat menghubungi server untuk memuat kode Google Apps Script.');
    } finally {
      setBundleLoading(false);
    }
  }, [token, onUnauthorized]);

  useEffect(() => {
    loadBundle();
  }, [loadBundle]);

  const handleSaveWebhook = async () => {
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ gasWebhookUrl: webhookUrl.trim() }),
      });
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { gasWebhookUrl?: string; error?: string };
      if (!res.ok) {
        const msg = data.error || 'Gagal menyimpan URL.';
        setStatusMsg({ type: 'err', text: msg });
        showToast({ variant: 'error', title: 'Gagal Menyimpan URL GAS', message: msg });
        return;
      }
      onWebhookSaved(data.gasWebhookUrl || '');
      const okMsg = 'URL Google Apps Script berhasil disimpan.';
      setStatusMsg({ type: 'ok', text: okMsg });
      showToast({ variant: 'success', title: 'URL GAS Tersimpan', message: okMsg });
    } catch {
      const errMsg = 'Gagal menghubungi server saat menyimpan URL GAS.';
      setStatusMsg({ type: 'err', text: errMsg });
      showToast({ variant: 'error', title: 'Kesalahan Jaringan', message: errMsg });
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/gas/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ gasWebhookUrl: webhookUrl.trim() }),
      });
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) {
        const msg = data.error || 'Koneksi gagal.';
        setStatusMsg({ type: 'err', text: msg });
        showToast({ variant: 'error', title: 'Koneksi GAS Gagal', message: msg });
      } else {
        const okMsg = data.message || 'Koneksi ke Google Apps Script berhasil!';
        setStatusMsg({ type: 'ok', text: okMsg });
        showToast({ variant: 'success', title: 'Koneksi GAS Aktif', message: okMsg });
      }
    } catch {
      const errMsg = 'Gagal menghubungi endpoint Google Apps Script.';
      setStatusMsg({ type: 'err', text: errMsg });
      showToast({ variant: 'error', title: 'Kesalahan Jaringan GAS', message: errMsg });
    } finally {
      setTesting(false);
    }
  };

  const handleSyncAll = async () => {
    setSyncing(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/gas/sync-all', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        syncedCount?: number;
        totalUnsynced?: number;
        error?: string;
      };
      if (!res.ok) {
        const msg = data.error || 'Sinkronisasi gagal.';
        setStatusMsg({ type: 'err', text: msg });
        showToast({ variant: 'error', title: 'Sinkronisasi Sheets Gagal', message: msg });
      } else {
        await onSubmissionsRefresh();
        const okMsg = `Berhasil menyinkronkan ${data.syncedCount ?? 0} dari ${data.totalUnsynced ?? 0} data ke Google Spreadsheet.`;
        setStatusMsg({ type: 'ok', text: okMsg });
        showToast({ variant: 'success', title: 'Sinkronisasi Google Sheets Selesai', message: okMsg });
      }
    } catch {
      const errMsg = 'Gagal menghubungi server saat menyinkronkan data ke Google Spreadsheet.';
      setStatusMsg({ type: 'err', text: errMsg });
      showToast({ variant: 'error', title: 'Kesalahan Jaringan GAS', message: errMsg });
    } finally {
      setSyncing(false);
    }
  };

  const currentFile = bundleFiles.find((f) => f.filename === activeFile) || bundleFiles[0];

  const handleCopy = async (file: GasBundleFile) => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedFile(file.filename);
      showToast({
        variant: 'info',
        title: 'Kode Disalin',
        message: `Isi file ${file.filename} disalin ke clipboard.`,
      });
      setTimeout(() => setCopiedFile(''), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownload = (file: GasBundleFile) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast({
      variant: 'success',
      title: 'File GAS Diunduh',
      message: `File ${file.filename} berhasil diunduh.`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Live Webhook Connection */}
      <div className="worktail-card p-6">
        <div className="flex items-center gap-2.5 mb-2">
          <Link2 className="w-5 h-5 text-[#EA580C] dark:text-[#FB923C]" />
          <h2 className="text-lg font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
            Koneksi Real-Time Google Spreadsheet (Google Apps Script)
          </h2>
        </div>
        <p className="text-xs text-[var(--kcic-text-secondary)] mb-4 leading-relaxed">
          Tempelkan URL Web App dari Google Apps Script (<code className="font-mono font-semibold text-[#18181B] dark:text-[#F4F4F5]">https://script.google.com/macros/s/.../exec</code>).
          Setiap peserta yang menyelesaikan ujian akan langsung tercatat ke Google Spreadsheet secara otomatis.
        </p>

        <div className="flex flex-col md:flex-row gap-3">
          <input
            type="url"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            aria-label="URL Web App Google Apps Script"
            placeholder="https://script.google.com/macros/s/AKfycb.../exec"
            className="neo-input flex-1 px-4 py-2.5 rounded-full text-xs font-mono"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSaveWebhook}
              className="neo-btn px-4 py-2.5 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-[#E5E4DE] text-white dark:text-[#18181B] text-xs font-bold whitespace-nowrap"
            >
              Simpan URL
            </button>
            <button
              type="button"
              disabled={testing}
              onClick={handleTestConnection}
              className="neo-btn-sm px-4 py-2.5 rounded-full bg-white dark:bg-[#22252C] hover:bg-[var(--kcic-card-2)] text-[#18181B] dark:text-[#F4F4F5] text-xs font-bold whitespace-nowrap disabled:opacity-60"
            >
              {testing ? 'Menguji...' : 'Test Koneksi'}
            </button>
            <button
              type="button"
              disabled={syncing}
              onClick={handleSyncAll}
              className="neo-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sinkronkan Semua Data
            </button>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`mt-3 p-3 rounded-2xl text-xs font-bold border ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-700/60 text-[#16A34A] dark:text-emerald-400'
                : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-700/60 text-[#E10600] dark:text-rose-400'
            }`}
          >
            {statusMsg.text}
          </div>
        )}
      </div>

      {/* Exact Google Spreadsheet Column Structure */}
      <div className="worktail-card p-6">
        <div className="flex items-center gap-2.5 mb-3">
          <TableProperties className="w-5 h-5 text-[#6366F1] dark:text-[#A5B4FC]" />
          <h3 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
            Struktur Kolom Google Spreadsheet (Sheet: Hasil Ujian)
          </h3>
        </div>
        <div className="overflow-x-auto border border-[var(--kcic-border)] rounded-2xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[var(--kcic-card-2)] text-[var(--kcic-text-secondary)] text-[11px] uppercase tracking-wider border-b border-[var(--kcic-border)]">
                <th className="py-2.5 px-3 font-bold">Kolom A</th>
                <th className="py-2.5 px-3 font-bold">Kolom B</th>
                <th className="py-2.5 px-3 font-bold">Kolom C</th>
                <th className="py-2.5 px-3 font-bold">Kolom D</th>
                <th className="py-2.5 px-3 font-bold">Kolom E</th>
                <th className="py-2.5 px-3 font-bold">Kolom F</th>
                <th className="py-2.5 px-3 font-bold">Kolom G</th>
                <th className="py-2.5 px-3 font-bold">Kolom H</th>
                <th className="py-2.5 px-3 font-bold">Kolom I</th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-white dark:bg-[#1A1C21] font-bold text-[#18181B] dark:text-[#F4F4F5]">
                <td className="py-2.5 px-3">Nama</td>
                <td className="py-2.5 px-3">NIPKWT</td>
                <td className="py-2.5 px-3">Divisi</td>
                <td className="py-2.5 px-3">Nilai Kompetensi (%)</td>
                <td className="py-2.5 px-3">Nilai Psychotest (%)</td>
                <td className="py-2.5 px-3">Nilai Akhir Gabungan (%)</td>
                <td className="py-2.5 px-3">Status Kelulusan</td>
                <td className="py-2.5 px-3">Durasi (Detik)</td>
                <td className="py-2.5 px-3">Durasi Pengerjaan</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-[var(--kcic-text-secondary)] mt-2.5">
          Kolom A–G mengikuti struktur inti hasil ujian dan Kolom H–I mencatat analitik durasi pengerjaan. Sheet tambahan <strong className="text-[#18181B] dark:text-[#F4F4F5]">Detail Pelaksanaan</strong> juga dibuat otomatis oleh <code className="font-mono font-semibold text-[#18181B] dark:text-[#F4F4F5]">Code.gs</code> untuk mencatat Waktu Pelaksanaan, Jumlah Benar Kompetensi, Jumlah Benar Psychotest, Durasi, dan Detail Jawaban Peserta.
        </p>
      </div>

      {/* Complete GAS Source Bundle */}
      <div className="worktail-card overflow-hidden">
        <div className="p-5 border-b border-[var(--kcic-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileCode2 className="w-5 h-5 text-[#EA580C] dark:text-[#FB923C]" />
            <div>
              <h3 className="text-sm font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                Paket Kode Lengkap Google Apps Script Web App
              </h3>
              <p className="text-xs text-[var(--kcic-text-secondary)]">
                Termasuk seluruh 60 soal &amp; kunci jawaban terkini, Code.gs, Index.html, Admin.html, CSS/JS, dan Panduan Deployment.
              </p>
            </div>
          </div>
          {currentFile && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy(currentFile)}
                className="neo-btn-sm inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#22252C] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] hover:bg-[var(--kcic-card-2)]"
              >
                {copiedFile === currentFile.filename ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Salin Kode
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleDownload(currentFile)}
                className="neo-btn-sm border-transparent inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-[#E5E4DE] text-white dark:text-[#18181B] text-xs font-bold"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh {currentFile.filename}
              </button>
            </div>
          )}
        </div>

        {/* File Tabs */}
        <div className="flex items-center gap-1.5 px-4 pt-3 bg-[var(--kcic-card-2)] border-b border-[var(--kcic-border)] overflow-x-auto">
          {bundleFiles.map((f) => (
            <button
              key={f.filename}
              type="button"
              onClick={() => setActiveFile(f.filename)}
              className={`px-3.5 py-2 text-xs font-bold rounded-t-xl border border-b-0 transition-colors whitespace-nowrap shrink-0 ${
                activeFile === f.filename
                  ? 'bg-[var(--kcic-card)] text-[#18181B] dark:text-[#F4F4F5] border-[var(--kcic-border)] -mb-[1px] pb-2.5'
                  : 'bg-transparent text-[var(--kcic-text-secondary)] border-transparent hover:text-[#18181B] dark:hover:text-[#F4F4F5]'
              }`}
            >
              {f.filename}
            </button>
          ))}
        </div>

        {bundleError && (
          <div className="p-4 flex flex-wrap items-center justify-between gap-3 bg-red-50 dark:bg-red-950/40 border-b border-[var(--kcic-border)] text-xs text-[#E10600] dark:text-rose-400">
            <span className="font-bold">{bundleError}</span>
            <button
              type="button"
              onClick={loadBundle}
              className="neo-btn-sm border-transparent px-3.5 py-1.5 rounded-full bg-[#E10600] hover:bg-[#BD0500] text-white font-bold whitespace-nowrap"
            >
              Muat Ulang Paket Kode
            </button>
          </div>
        )}

        {bundleLoading && bundleFiles.length === 0 ? (
          <div className="p-6 text-xs text-[var(--kcic-text-secondary)]">
            Memuat paket kode Google Apps Script...
          </div>
        ) : (
          currentFile && (
            <div className="p-4">
              <p className="text-xs font-medium text-[var(--kcic-text-secondary)] mb-3">
                {currentFile.description}
              </p>
              <pre className="bg-[#18181B] dark:bg-[#0D0E11] text-zinc-100 rounded-2xl border border-[var(--kcic-border)] p-4 text-[11px] font-mono overflow-x-auto max-h-[460px] leading-relaxed">
                <code>{currentFile.content}</code>
              </pre>
            </div>
          )
        )}
      </div>
    </div>
  );
};
