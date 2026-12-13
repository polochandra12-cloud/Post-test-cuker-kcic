import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startAuthentication,
  startRegistration,
  WebAuthnError,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import type { AdminPasskeyInfo } from '../types.ts';

export interface BiometricSupportInfo {
  supported: boolean;
  platformAvailable: boolean;
  secureContext: boolean;
  inIframe: boolean;
}

export class BiometricFlowError extends Error {
  unauthorized: boolean;
  iframeBlocked: boolean;

  constructor(message: string, opts?: { unauthorized?: boolean; iframeBlocked?: boolean }) {
    super(message);
    this.name = 'BiometricFlowError';
    this.unauthorized = Boolean(opts?.unauthorized);
    this.iframeBlocked = Boolean(opts?.iframeBlocked);
  }
}

export function isEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export async function checkBiometricSupport(): Promise<BiometricSupportInfo> {
  if (typeof window === 'undefined') {
    return {
      supported: false,
      platformAvailable: false,
      secureContext: false,
      inIframe: false,
    };
  }
  const supported = browserSupportsWebAuthn();
  const secureContext = window.isSecureContext;
  const inIframe = isEmbeddedIframe();
  let platformAvailable = false;
  if (supported && secureContext) {
    try {
      platformAvailable = await platformAuthenticatorIsAvailable();
    } catch {
      platformAvailable = false;
    }
  }
  return { supported, platformAvailable, secureContext, inIframe };
}

export function detectDefaultDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Perangkat Biometrik';
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'Android Fingerprint';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iPhone / iPad Face ID & Touch ID';
  if (/Windows/i.test(ua)) return 'Windows Hello / Laptop';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac Touch ID';
  if (/Linux/i.test(ua)) return 'Linux Biometrik';
  return 'Perangkat Biometrik';
}

function classifyWebAuthnError(err: unknown, mode: 'register' | 'login'): { message: string; iframeBlocked: boolean } {
  const inIframe = isEmbeddedIframe();
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  const lowerMsg = rawMessage.toLowerCase();
  const errName =
    err instanceof WebAuthnError
      ? err.name
      : err instanceof Error
      ? err.name
      : '';

  const mentionsPermissionsPolicy =
    lowerMsg.includes('permissions policy') ||
    lowerMsg.includes('publickey-credentials') ||
    lowerMsg.includes('not enabled in this document') ||
    lowerMsg.includes('not allowed in a nested browsing context');

  if (mentionsPermissionsPolicy || (inIframe && (errName === 'NotAllowedError' || errName === 'SecurityError'))) {
    return {
      iframeBlocked: true,
      message:
        'Akses sensor sidik jari diblokir di dalam pratinjau tersemat (iframe). Klik "Buka di Tab Baru" untuk menggunakan login fingerprint secara langsung, atau gunakan password admin.',
    };
  }

  if (errName === 'InvalidStateError') {
    return {
      iframeBlocked: false,
      message: 'Perangkat sidik jari ini sudah terdaftar sebelumnya pada sistem.',
    };
  }

  if (errName === 'NotAllowedError' || errName === 'AbortError') {
    return {
      iframeBlocked: false,
      message:
        mode === 'register'
          ? 'Pendaftaran sidik jari dibatalkan atau batas waktu habis. Silakan coba kembali.'
          : 'Verifikasi sidik jari dibatalkan atau tidak cocok. Silakan coba lagi atau gunakan password.',
    };
  }

  if (errName === 'SecurityError') {
    return {
      iframeBlocked: false,
      message: 'Autentikasi sidik jari hanya dapat dijalankan pada koneksi HTTPS yang valid.',
    };
  }

  return {
    iframeBlocked: false,
    message:
      rawMessage ||
      (mode === 'register'
        ? 'Gagal mendaftarkan perangkat biometrik.'
        : 'Gagal melakukan login dengan sidik jari.'),
  };
}

export async function registerAdminFingerprint(
  token: string,
  deviceName?: string
): Promise<AdminPasskeyInfo[]> {
  const optRes = await fetch('/api/admin/webauthn/register/options', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });

  if (optRes.status === 401) {
    throw new BiometricFlowError('Sesi admin berakhir. Silakan login kembali.', { unauthorized: true });
  }

  const optData = (await optRes.json().catch(() => ({}))) as {
    challengeId?: string;
    options?: PublicKeyCredentialCreationOptionsJSON;
    error?: string;
  };

  if (!optRes.ok || !optData.challengeId || !optData.options) {
    throw new BiometricFlowError(optData.error || 'Gagal menyiapkan pendaftaran sidik jari.');
  }

  let registrationResponse;
  try {
    registrationResponse = await startRegistration({ optionsJSON: optData.options });
  } catch (err) {
    const parsed = classifyWebAuthnError(err, 'register');
    throw new BiometricFlowError(parsed.message, { iframeBlocked: parsed.iframeBlocked });
  }

  const verifyRes = await fetch('/api/admin/webauthn/register/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      challengeId: optData.challengeId,
      deviceName: (deviceName || detectDefaultDeviceLabel()).trim(),
      response: registrationResponse,
    }),
  });

  if (verifyRes.status === 401) {
    throw new BiometricFlowError('Sesi admin berakhir. Silakan login kembali.', { unauthorized: true });
  }

  const verifyData = (await verifyRes.json().catch(() => ({}))) as {
    ok?: boolean;
    credentials?: AdminPasskeyInfo[];
    error?: string;
  };

  if (!verifyRes.ok || !verifyData.ok) {
    throw new BiometricFlowError(verifyData.error || 'Gagal memverifikasi pendaftaran sidik jari.');
  }

  return verifyData.credentials || [];
}

export async function loginWithAdminFingerprint(): Promise<{ token: string; expiresAt: number }> {
  const optRes = await fetch('/api/admin/webauthn/login/options', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });

  const optData = (await optRes.json().catch(() => ({}))) as {
    challengeId?: string;
    options?: PublicKeyCredentialRequestOptionsJSON;
    error?: string;
  };

  if (!optRes.ok || !optData.challengeId || !optData.options) {
    throw new BiometricFlowError(
      optData.error || 'Login sidik jari belum siap pada perangkat ini.'
    );
  }

  let authResponse;
  try {
    authResponse = await startAuthentication({ optionsJSON: optData.options });
  } catch (err) {
    const parsed = classifyWebAuthnError(err, 'login');
    throw new BiometricFlowError(parsed.message, { iframeBlocked: parsed.iframeBlocked });
  }

  const verifyRes = await fetch('/api/admin/webauthn/login/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      challengeId: optData.challengeId,
      response: authResponse,
    }),
  });

  const verifyData = (await verifyRes.json().catch(() => ({}))) as {
    token?: string;
    expiresAt?: number;
    error?: string;
  };

  if (!verifyRes.ok || !verifyData.token) {
    throw new BiometricFlowError(
      verifyData.error || 'Verifikasi sidik jari ditolak oleh server.'
    );
  }

  return {
    token: verifyData.token,
    expiresAt: verifyData.expiresAt || Date.now() + 12 * 60 * 60 * 1000,
  };
}
