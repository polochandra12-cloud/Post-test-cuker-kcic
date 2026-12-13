import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import {
  claimInitialAdminPassword,
  completeExamSessionBySubmit,
  consumeWebAuthnChallenge,
  createAdminSession,
  createQuestion,
  createWebAuthnChallenge,
  deleteAdminPasskey,
  deleteExamSession,
  deleteQuestion,
  deleteSubmission,
  getAdminAuthStatus,
  getAdminPasskeyCount,
  getAdminPasskeyDescriptors,
  getAdminPasskeyForVerification,
  getAdminQuestions,
  getDashboardAnalytics,
  getExamCounts,
  getMonitoringOverview,
  getOrCreateAdminWebAuthnUserId,
  getRandomizedPublicQuestions,
  getSetting,
  getSubmissionDetail,
  getUnsyncedSubmissions,
  gradeAndSaveSubmission,
  isExamActive,
  listAdminPasskeys,
  listSubmissions,
  markSubmissionGasSynced,
  resetDefaultQuestions,
  revokeAdminToken,
  saveAdminPasskey,
  seedDemoSubmissions,
  setSetting,
  updateAdminPasskeyUsage,
  updateAdminPassword,
  updateExamSessionProgress,
  updateQuestion,
  upsertExamSessionStart,
  verifyAdminPassword,
  verifyAdminToken,
} from './server/db.ts';
import { buildGasBundle } from './server/gasTemplates.ts';
import type { AnswerChoice, Division, QuestionCategory, QuestionSection, SubmissionDetail } from './src/types.ts';

const PORT = 3000;
const ALLOWED_DIVISIONS: Division[] = ['Regular', 'Salonisasi', 'Boggie'];
const ALLOWED_CHOICES: AnswerChoice[] = ['A', 'B', 'C', 'D'];
const ALLOWED_CATEGORIES: QuestionCategory[] = [
  'K3',
  'Pengetahuan KAI Services & KCIC',
  'Basic Cleaning',
  'Psychotest',
];
const ALLOWED_GAS_HOSTS = new Set(['script.google.com', 'script.googleusercontent.com']);

function validateGasWebhookUrl(rawUrl: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { valid: true, normalized: '' };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { valid: false, normalized: '', error: 'URL Google Apps Script harus menggunakan protokol HTTPS.' };
    }
    if (!ALLOWED_GAS_HOSTS.has(parsed.hostname.toLowerCase())) {
      return {
        valid: false,
        normalized: '',
        error: 'Host harus berasal dari script.google.com atau script.googleusercontent.com.',
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, normalized: '', error: 'Format URL tidak valid.' };
  }
}

async function pushToGasWebhook(
  webhookUrl: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; message?: string }> {
  const check = validateGasWebhookUrl(webhookUrl);
  if (!check.valid || !check.normalized) {
    return { ok: false, message: check.error || 'URL GAS belum diatur.' };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const resp = await fetch(check.normalized, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) {
      return { ok: false, message: `HTTP ${resp.status}` };
    }
    const text = await resp.text();
    try {
      const json = JSON.parse(text) as { ok?: boolean; message?: string; error?: string };
      return {
        ok: Boolean(json.ok),
        message: json.message || json.error || (json.ok ? 'Terkirim' : 'Gagal mencatat data di GAS.'),
      };
    } catch {
      return {
        ok: false,
        message:
          'Respons dari Google Apps Script bukan JSON valid. Pastikan Web App di-deploy dengan akses "Anyone".',
      };
    }
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Gagal menghubungi GAS.' };
  }
}

function formatDetailJawaban(details: SubmissionDetail['details']): string {
  return details
    .map((d) => `Q${d.orderIndex}:${d.participantAnswer ?? '-'}(${d.isCorrect ? 1 : 0})`)
    .join(' | ');
}

function formatDurationText(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) return `${hrs} jam ${mins} menit ${secs} detik`;
  if (mins > 0) return `${mins} menit ${secs} detik`;
  return `${secs} detik`;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

function asPlainObject(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val) ? (val as Record<string, unknown>) : {};
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Sesi admin tidak valid atau sudah kedaluwarsa. Silakan login kembali.' });
    return;
  }
  next();
}

function resolveWebAuthnContext(req: Request): { ok: true; rpID: string; origin: string } | { ok: false; error: string } {
  const rawForwardedHost = req.get('x-forwarded-host');
  const rawHostHeader = (rawForwardedHost ? rawForwardedHost.split(',')[0] : req.get('host'))?.trim();
  const originHeader = req.get('origin')?.trim();

  if (!originHeader) {
    return { ok: false, error: 'Header Origin wajib tersedia untuk autentikasi biometrik.' };
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(originHeader);
  } catch {
    return { ok: false, error: 'Header Origin tidak valid.' };
  }

  const originHostname = parsedOrigin.hostname.toLowerCase();
  const isLocalhost =
    originHostname === 'localhost' || originHostname === '127.0.0.1' || originHostname === '[::1]';
  if (parsedOrigin.protocol !== 'https:' && !(parsedOrigin.protocol === 'http:' && isLocalhost)) {
    return { ok: false, error: 'Autentikasi sidik jari / biometrik hanya didukung pada koneksi HTTPS.' };
  }

  if (rawHostHeader) {
    try {
      const hostHostname = new URL(`https://${rawHostHeader}`).hostname.toLowerCase();
      if (hostHostname !== originHostname) {
        return { ok: false, error: 'Origin permintaan tidak cocok dengan host server.' };
      }
    } catch {
      return { ok: false, error: 'Header Host permintaan tidak valid.' };
    }
  }

  const envRpId = process.env.WEBAUTHN_RP_ID?.trim().toLowerCase();
  const rpID = envRpId || originHostname;
  return { ok: true, rpID, origin: parsedOrigin.origin };
}

function extractInlineScriptHashes(htmlPath: string): string[] {
  try {
    if (!fs.existsSync(htmlPath)) return [];
    const html = fs.readFileSync(htmlPath, 'utf8');
    const hashes: string[] = [];
    const scriptTagRe = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
    let match: RegExpExecArray | null;
    while ((match = scriptTagRe.exec(html)) !== null) {
      const code = match[1];
      if (code && code.trim().length > 0) {
        const digest = crypto.createHash('sha256').update(code, 'utf8').digest('base64');
        hashes.push(`'sha256-${digest}'`);
      }
    }
    return hashes;
  } catch {
    return [];
  }
}

function buildContentSecurityPolicy(isProd: boolean, inlineHashes: string[]): string {
  const scriptSrc = isProd
    ? ["'self'", ...inlineHashes, 'https://apis.google.com', 'https://www.gstatic.com'].join(' ')
    : "'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://www.gstatic.com";

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob:",
    "connect-src 'self' ws: wss: https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com",
    "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
    "frame-ancestors 'self' https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

function createAuthRateLimiter(maxAttempts = 20, windowMs = 5 * 60 * 1000) {
  const buckets = new Map<string, number[]>();
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of buckets.entries()) {
      const recent = timestamps.filter((t) => t > cutoff);
      if (recent.length === 0) {
        buckets.delete(key);
      } else {
        buckets.set(key, recent);
      }
    }
  }, windowMs);
  cleanupTimer.unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const recent = (buckets.get(ip) ?? []).filter((t) => t > cutoff);
    if (recent.length >= maxAttempts) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      res.status(429).json({
        error: 'Terlalu banyak percobaan autentikasi. Silakan tunggu beberapa menit sebelum mencoba lagi.',
      });
      return;
    }
    recent.push(now);
    buckets.set(ip, recent);
    next();
  };
}

async function startServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');
  const inlineScriptHashes = isProd
    ? extractInlineScriptHashes(path.join(distPath, 'index.html'))
    : [];
  const cspHeader = buildContentSecurityPolicy(isProd, inlineScriptHashes);
  const authRateLimiter = createAuthRateLimiter();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=(), usb=(), publickey-credentials-get=(self), publickey-credentials-create=(self)'
    );
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader('Content-Security-Policy', cspHeader);

    const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0].trim().toLowerCase();
    if (req.secure || forwardedProto === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use('/api/admin', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });

  interface ExtWebSocket extends WebSocket {
    isAdmin?: boolean;
    isAlive?: boolean;
  }

  const wsHeartbeatInterval = setInterval(() => {
    wss.clients.forEach((client: ExtWebSocket) => {
      if (client.isAlive === false) {
        client.terminate();
        return;
      }
      client.isAlive = false;
      try {
        client.ping();
      } catch {
        client.terminate();
      }
    });
  }, 25000);
  wsHeartbeatInterval.unref();

  wss.on('close', () => {
    clearInterval(wsHeartbeatInterval);
  });

  server.on('upgrade', (request, socket, head) => {
    socket.on('error', () => {});
    let pathname = '/';
    try {
      const parsed = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      pathname = parsed.pathname;
    } catch {
      pathname = '/';
    }

    if (pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
      return;
    }

    if (process.env.NODE_ENV === 'production') {
      socket.destroy();
    }
  });

  wss.on('connection', (ws: ExtWebSocket, req) => {
    ws.isAlive = true;

    ws.on('error', () => {});
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    try {
      const url = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
      const token = url.searchParams.get('token');
      ws.isAdmin = verifyAdminToken(token);
      ws.send(
        JSON.stringify({
          type: 'connected',
          payload: {
            isAdmin: ws.isAdmin,
            isExamActive: isExamActive(),
          },
        })
      );
    } catch {
      ws.isAdmin = false;
    }

    ws.on('message', (raw) => {
      ws.isAlive = true;
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; token?: string };
        if (msg.type === 'ping') {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'pong', payload: { ts: Date.now() } }));
          }
          return;
        }
        if (msg.type === 'auth' && typeof msg.token === 'string') {
          ws.isAdmin = verifyAdminToken(msg.token);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'auth:ack', payload: { isAdmin: ws.isAdmin } }));
          }
        }
      } catch {
        // Ignore malformed client messages
      }
    });
  });

  function safeWsSend(client: ExtWebSocket, serialized: string) {
    if (client.readyState !== WebSocket.OPEN) return;
    try {
      client.send(serialized);
    } catch {
      // Ignore transient send errors on closing sockets
    }
  }

  function broadcastToAdmins(event: { type: string; payload: unknown }) {
    const serialized = JSON.stringify(event);
    wss.clients.forEach((client: ExtWebSocket) => {
      if (client.isAdmin) {
        safeWsSend(client, serialized);
      }
    });
  }

  function broadcastExamStatus(active: boolean) {
    const serialized = JSON.stringify({
      type: 'exam:status',
      payload: { isExamActive: active },
    });
    wss.clients.forEach((client: ExtWebSocket) => {
      safeWsSend(client, serialized);
    });
  }

  // =========================================================================
  // PARTICIPANT PUBLIC API (STRICTLY NO ANSWER KEYS EXPOSED)
  // =========================================================================

  app.get('/api/exam/status', (_req, res) => {
    const counts = getExamCounts();
    res.json({
      isExamActive: isExamActive(),
      kompetensiCount: counts.kompetensiCount,
      psychotestCount: counts.psychotestCount,
      totalCount: counts.totalCount,
      passingThreshold: 85,
    });
  });

  app.get('/api/exam/questions', (_req, res) => {
    if (!isExamActive()) {
      res.status(403).json({ error: 'Ujian sedang dinonaktifkan oleh administrator.' });
      return;
    }
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    const questions = getRandomizedPublicQuestions();
    res.json({ questions });
  });

  app.post('/api/exam/session/start', (req, res) => {
    if (!isExamActive()) {
      res.status(403).json({ error: 'Ujian sedang dinonaktifkan oleh administrator.' });
      return;
    }

    const body = asPlainObject(req.body);

    const nama = typeof body.nama === 'string' ? body.nama.trim() : '';
    const nipkwt = typeof body.nipkwt === 'string' ? body.nipkwt.trim() : '';
    const divisi = typeof body.divisi === 'string' ? (body.divisi.trim() as Division) : ('' as Division);

    if (!nama || nama.length < 2 || nama.length > 120) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi (2-120 karakter).' });
      return;
    }
    if (!nipkwt || nipkwt.length < 3 || nipkwt.length > 40) {
      res.status(400).json({ error: 'NIPKWT wajib diisi (3-40 karakter).' });
      return;
    }
    if (!ALLOWED_DIVISIONS.includes(divisi)) {
      res.status(400).json({ error: 'Divisi harus dipilih antara Regular, Salonisasi, atau Boggie.' });
      return;
    }

    const currentSection: QuestionSection =
      body.currentSection === 'Psychotest' ? 'Psychotest' : 'Kompetensi';

    const session = upsertExamSessionStart({
      sessionId: typeof body.sessionId === 'string' ? body.sessionId : undefined,
      nama,
      nipkwt,
      divisi,
      currentSection,
      currentQuestionIndex:
        typeof body.currentQuestionIndex === 'number' ? body.currentQuestionIndex : 0,
      answeredKompetensi:
        typeof body.answeredKompetensi === 'number' ? body.answeredKompetensi : 0,
      answeredPsychotest:
        typeof body.answeredPsychotest === 'number' ? body.answeredPsychotest : 0,
      startedAtMs: typeof body.startedAtMs === 'number' ? body.startedAtMs : undefined,
    });

    broadcastToAdmins({
      type: 'monitoring:update',
      payload: session,
    });

    res.status(201).json({ sessionId: session.sessionId, session });
  });

  app.post('/api/exam/session/progress', (req, res) => {
    if (!isExamActive()) {
      res.status(403).json({ error: 'Ujian sedang dinonaktifkan oleh administrator.' });
      return;
    }

    const body = asPlainObject(req.body);

    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    if (!sessionId || !/^[a-zA-Z0-9_-]{8,80}$/.test(sessionId)) {
      res.status(400).json({ error: 'ID sesi tidak valid.' });
      return;
    }

    const currentSection: QuestionSection =
      body.currentSection === 'Psychotest' ? 'Psychotest' : 'Kompetensi';

    const session = updateExamSessionProgress({
      sessionId,
      currentSection,
      currentQuestionIndex:
        typeof body.currentQuestionIndex === 'number' ? body.currentQuestionIndex : 0,
      answeredKompetensi:
        typeof body.answeredKompetensi === 'number' ? body.answeredKompetensi : 0,
      answeredPsychotest:
        typeof body.answeredPsychotest === 'number' ? body.answeredPsychotest : 0,
    });

    if (session) {
      broadcastToAdmins({
        type: 'monitoring:update',
        payload: session,
      });
    }

    res.json({ ok: Boolean(session) });
  });

  app.post('/api/exam/submit', async (req, res, next) => {
    try {
      if (!isExamActive()) {
        res.status(403).json({ error: 'Ujian sedang dinonaktifkan. Pengiriman tidak dapat diproses.' });
        return;
      }

      const body = asPlainObject(req.body);

      const nama = typeof body.nama === 'string' ? body.nama.trim() : '';
      const nipkwt = typeof body.nipkwt === 'string' ? body.nipkwt.trim() : '';
      const divisi = typeof body.divisi === 'string' ? (body.divisi.trim() as Division) : ('' as Division);
      const durationSeconds = typeof body.durationSeconds === 'number' ? body.durationSeconds : 0;

      if (!nama || nama.length < 2 || nama.length > 120) {
        res.status(400).json({ error: 'Nama lengkap wajib diisi (2-120 karakter).' });
        return;
      }
      if (!nipkwt || nipkwt.length < 3 || nipkwt.length > 40) {
        res.status(400).json({ error: 'NIPKWT wajib diisi (3-40 karakter).' });
        return;
      }
      if (!ALLOWED_DIVISIONS.includes(divisi)) {
        res.status(400).json({ error: 'Divisi harus dipilih antara Regular, Salonisasi, atau Boggie.' });
        return;
      }
      if (!body.answers || typeof body.answers !== 'object' || Array.isArray(body.answers)) {
        res.status(400).json({ error: 'Format jawaban tidak valid.' });
        return;
      }

      const cleanAnswers: Record<string, AnswerChoice> = {};
      for (const [k, v] of Object.entries(body.answers as Record<string, unknown>)) {
        if (typeof v === 'string' && ALLOWED_CHOICES.includes(v as AnswerChoice)) {
          cleanAnswers[k] = v as AnswerChoice;
        }
      }

      const { summary, answerDetails } = gradeAndSaveSubmission({
        nama,
        nipkwt,
        divisi,
        answers: cleanAnswers,
        durationSeconds,
      });

      const monitoredSession = completeExamSessionBySubmit(
        typeof body.sessionId === 'string' ? body.sessionId : undefined,
        summary
      );

      // Notify connected Admin & Monitoring dashboards in real time
      broadcastToAdmins({
        type: 'exam:submitted',
        payload: summary,
      });
      broadcastToAdmins({
        type: 'monitoring:update',
        payload: monitoredSession,
      });

      // Async sync to Google Sheets if GAS webhook URL is configured
      const gasUrl = getSetting('gas_webhook_url');
      if (gasUrl) {
        pushToGasWebhook(gasUrl, {
          nama: summary.nama,
          nipkwt: summary.nipkwt,
          divisi: summary.divisi,
          nilaiKompetensi: summary.nilaiKompetensi,
          nilaiPsychotest: summary.nilaiPsychotest,
          nilaiAkhir: summary.nilaiAkhir,
          statusKelulusan: summary.statusKelulusan,
          durationSeconds: summary.durationSeconds,
          durasiPengerjaan: formatDurationText(summary.durationSeconds),
          benarKompetensi: summary.benarKompetensi,
          benarPsychotest: summary.benarPsychotest,
          submittedAt: summary.submittedAt,
          detailJawaban: formatDetailJawaban(answerDetails),
        }).then((syncRes) => {
          if (syncRes.ok) {
            markSubmissionGasSynced(summary.id, true);
            broadcastToAdmins({
              type: 'gas:synced',
              payload: { submissionId: summary.id, gasSynced: true },
            });
          }
        }).catch(() => {});
      }

      // Return ONLY overall results — NEVER return question-level keys or right/wrong per question
      res.status(201).json({
        result: {
          id: summary.id,
          nama: summary.nama,
          nipkwt: summary.nipkwt,
          divisi: summary.divisi,
          nilaiKompetensi: summary.nilaiKompetensi,
          nilaiPsychotest: summary.nilaiPsychotest,
          nilaiAkhir: summary.nilaiAkhir,
          statusKelulusan: summary.statusKelulusan,
          durationSeconds: summary.durationSeconds,
          submittedAt: summary.submittedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // =========================================================================
  // ADMIN AUTHENTICATION ROUTES
  // =========================================================================

  app.get('/api/admin/auth-status', (_req, res) => {
    res.json(getAdminAuthStatus());
  });

  app.post('/api/admin/setup', authRateLimiter, (req, res) => {
    const status = getAdminAuthStatus();
    if (status.configured) {
      res.status(409).json({ error: 'Password admin sudah dikonfigurasi.' });
      return;
    }
    const { password } = asPlainObject(req.body);
    if (typeof password !== 'string' || password.trim().length < 6) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }
    const ok = claimInitialAdminPassword(password.trim());
    if (!ok) {
      res.status(409).json({ error: 'Password admin sudah dikonfigurasi.' });
      return;
    }
    const session = createAdminSession();
    res.status(201).json(session);
  });

  app.post('/api/admin/login', authRateLimiter, (req, res) => {
    const status = getAdminAuthStatus();
    if (!status.configured) {
      res.status(400).json({ error: 'Password admin belum dibuat. Silakan selesaikan setup awal.' });
      return;
    }
    const { password } = asPlainObject(req.body);
    if (typeof password !== 'string' || !verifyAdminPassword(password)) {
      res.status(401).json({ error: 'Password admin salah.' });
      return;
    }
    const session = createAdminSession();
    res.json(session);
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) revokeAdminToken(token);
    res.json({ ok: true });
  });

  // =========================================================================
  // ADMIN WEBAUTHN / FINGERPRINT PASSKEY ROUTES
  // =========================================================================

  app.get('/api/admin/webauthn/credentials', requireAdmin, (_req, res) => {
    res.json({ credentials: listAdminPasskeys() });
  });

  app.post('/api/admin/webauthn/register/options', requireAdmin, async (req, res, next) => {
    try {
      const status = getAdminAuthStatus();
      if (!status.configured) {
        res.status(400).json({ error: 'Password admin harus diaktifkan terlebih dahulu.' });
        return;
      }
      const ctx = resolveWebAuthnContext(req);
      if (!ctx.ok) {
        res.status(400).json({ error: ctx.error });
        return;
      }

      const options = await generateRegistrationOptions({
        rpName: 'CUKER EMU TA.2026 — KCIC',
        rpID: ctx.rpID,
        userID: getOrCreateAdminWebAuthnUserId(),
        userName: 'admin-kcic-cuker',
        userDisplayName: 'Administrator CUKER EMU',
        attestationType: 'none',
        excludeCredentials: getAdminPasskeyDescriptors(),
        authenticatorSelection: {
          residentKey: 'preferred',
          userVerification: 'required',
        },
        preferredAuthenticatorType: 'localDevice',
        timeout: 60000,
      });

      const challengeId = createWebAuthnChallenge({
        challenge: options.challenge,
        purpose: 'register',
        rpId: ctx.rpID,
        origin: ctx.origin,
      });

      res.json({ challengeId, options });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/webauthn/register/verify', requireAdmin, async (req, res, next) => {
    try {
      const ctx = resolveWebAuthnContext(req);
      if (!ctx.ok) {
        res.status(400).json({ error: ctx.error });
        return;
      }

      const body = asPlainObject(req.body);
      const challengeId = typeof body.challengeId === 'string' ? body.challengeId.trim() : '';
      const deviceName = typeof body.deviceName === 'string' ? body.deviceName.trim() : '';
      const response = body.response as RegistrationResponseJSON | undefined;

      if (!challengeId || !response || typeof response.id !== 'string' || response.id.length > 512) {
        res.status(400).json({ error: 'Data registrasi biometrik tidak lengkap.' });
        return;
      }

      const stored = consumeWebAuthnChallenge(challengeId, 'register');
      if (!stored || stored.origin !== ctx.origin || stored.rpId !== ctx.rpID) {
        res.status(400).json({ error: 'Sesi tantangan registrasi telah kedaluwarsa. Silakan ulangi.' });
        return;
      }

      let verification;
      try {
        verification = await verifyRegistrationResponse({
          response,
          expectedChallenge: stored.challenge,
          expectedOrigin: stored.origin,
          expectedRPID: stored.rpId,
          requireUserPresence: true,
          requireUserVerification: true,
        });
      } catch (verifyErr) {
        res.status(400).json({
          error:
            verifyErr instanceof Error
              ? `Verifikasi biometrik gagal: ${verifyErr.message}`
              : 'Verifikasi registrasi biometrik gagal.',
        });
        return;
      }

      if (!verification.verified || !verification.registrationInfo) {
        res.status(400).json({ error: 'Pendaftaran sidik jari / biometrik tidak terverifikasi.' });
        return;
      }

      const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
      saveAdminPasskey({
        id: credential.id,
        publicKey: credential.publicKey,
        counter: credential.counter,
        transports: credential.transports,
        deviceType: credentialDeviceType,
        backedUp: credentialBackedUp,
        deviceName: deviceName || 'Perangkat Biometrik',
      });

      res.status(201).json({ ok: true, credentials: listAdminPasskeys() });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/webauthn/credentials/:id', requireAdmin, (req, res) => {
    const rawId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!rawId || rawId.length < 8 || rawId.length > 512 || !/^[a-zA-Z0-9_-]+$/.test(rawId)) {
      res.status(400).json({ error: 'ID kredensial biometrik tidak valid.' });
      return;
    }
    const deleted = deleteAdminPasskey(rawId);
    if (!deleted) {
      res.status(404).json({ error: 'Perangkat biometrik tidak ditemukan.' });
      return;
    }
    res.json({ ok: true, credentials: listAdminPasskeys() });
  });

  app.post('/api/admin/webauthn/login/options', async (req, res, next) => {
    try {
      const status = getAdminAuthStatus();
      if (!status.configured || getAdminPasskeyCount() === 0) {
        res.status(400).json({
          error: 'Belum ada perangkat sidik jari / biometrik yang terdaftar. Silakan login dengan password terlebih dahulu.',
        });
        return;
      }

      const ctx = resolveWebAuthnContext(req);
      if (!ctx.ok) {
        res.status(400).json({ error: ctx.error });
        return;
      }

      const options = await generateAuthenticationOptions({
        rpID: ctx.rpID,
        allowCredentials: getAdminPasskeyDescriptors(),
        userVerification: 'required',
        timeout: 60000,
      });

      const challengeId = createWebAuthnChallenge({
        challenge: options.challenge,
        purpose: 'authenticate',
        rpId: ctx.rpID,
        origin: ctx.origin,
      });

      res.json({ challengeId, options });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/webauthn/login/verify', authRateLimiter, async (req, res, next) => {
    try {
      const status = getAdminAuthStatus();
      if (!status.configured) {
        res.status(400).json({ error: 'Password admin belum dikonfigurasi.' });
        return;
      }

      const ctx = resolveWebAuthnContext(req);
      if (!ctx.ok) {
        res.status(400).json({ error: ctx.error });
        return;
      }

      const body = asPlainObject(req.body);
      const challengeId = typeof body.challengeId === 'string' ? body.challengeId.trim() : '';
      const response = body.response as AuthenticationResponseJSON | undefined;

      if (!challengeId || !response || typeof response.id !== 'string' || response.id.length > 512) {
        res.status(400).json({ error: 'Respons verifikasi biometrik tidak lengkap.' });
        return;
      }

      const stored = consumeWebAuthnChallenge(challengeId, 'authenticate');
      if (!stored || stored.origin !== ctx.origin || stored.rpId !== ctx.rpID) {
        res.status(400).json({ error: 'Sesi verifikasi biometrik telah kedaluwarsa. Silakan coba lagi.' });
        return;
      }

      const credential = getAdminPasskeyForVerification(response.id);
      if (!credential) {
        res.status(401).json({
          error: 'Sidik jari / passkey perangkat ini tidak terdaftar di server.',
        });
        return;
      }

      let verification;
      try {
        verification = await verifyAuthenticationResponse({
          response,
          expectedChallenge: stored.challenge,
          expectedOrigin: stored.origin,
          expectedRPID: stored.rpId,
          credential,
          requireUserVerification: true,
        });
      } catch {
        res.status(401).json({ error: 'Verifikasi sidik jari / biometrik gagal.' });
        return;
      }

      if (!verification.verified) {
        res.status(401).json({ error: 'Verifikasi sidik jari / biometrik tidak valid.' });
        return;
      }

      updateAdminPasskeyUsage(
        credential.id,
        verification.authenticationInfo.newCounter,
        verification.authenticationInfo.credentialBackedUp
      );

      const session = createAdminSession();
      res.json(session);
    } catch (err) {
      next(err);
    }
  });

  // =========================================================================
  // ADMIN PROTECTED API ROUTES
  // =========================================================================

  app.get('/api/admin/dashboard', requireAdmin, (req, res) => {
    const divisi = typeof req.query.divisi === 'string' ? req.query.divisi : 'Semua';
    const analytics = getDashboardAnalytics(divisi);
    const counts = getExamCounts();
    res.json({
      analytics,
      isExamActive: isExamActive(),
      counts,
    });
  });

  app.get('/api/admin/submissions', requireAdmin, (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const divisi = typeof req.query.divisi === 'string' ? req.query.divisi : 'Semua';
    const status = typeof req.query.status === 'string' ? req.query.status : 'Semua';
    const submissions = listSubmissions({ search, divisi, status });
    res.json({ submissions });
  });

  app.get('/api/admin/submissions/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID peserta tidak valid.' });
      return;
    }
    const detail = getSubmissionDetail(id);
    if (!detail) {
      res.status(404).json({ error: 'Data hasil ujian tidak ditemukan.' });
      return;
    }
    res.json({ submission: detail });
  });

  app.get('/api/admin/monitoring', requireAdmin, (_req, res) => {
    res.json({
      overview: getMonitoringOverview(),
      isExamActive: isExamActive(),
    });
  });

  app.delete('/api/admin/monitoring/sessions/:sessionId', requireAdmin, (req, res) => {
    const rawId = typeof req.params.sessionId === 'string' ? req.params.sessionId.trim() : '';
    if (!rawId || !/^[a-zA-Z0-9_-]{8,80}$/.test(rawId)) {
      res.status(400).json({ error: 'ID sesi tidak valid.' });
      return;
    }
    const deleted = deleteExamSession(rawId);
    if (!deleted) {
      res.status(404).json({ error: 'Sesi aktif tidak ditemukan atau sudah selesai.' });
      return;
    }
    broadcastToAdmins({ type: 'monitoring:update', payload: { deletedSessionId: rawId } });
    broadcastToAdmins({ type: 'analytics:refresh', payload: {} });
    res.json({ ok: true });
  });

  app.delete('/api/admin/submissions/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID tidak valid.' });
      return;
    }
    const deleted = deleteSubmission(id);
    if (!deleted) {
      res.status(404).json({ error: 'Data tidak ditemukan.' });
      return;
    }
    broadcastToAdmins({ type: 'analytics:refresh', payload: {} });
    broadcastToAdmins({ type: 'monitoring:update', payload: { deletedSubmissionId: id } });
    res.json({ ok: true });
  });

  app.get('/api/admin/questions', requireAdmin, (_req, res) => {
    res.json({ questions: getAdminQuestions() });
  });

  app.post('/api/admin/questions', requireAdmin, (req, res) => {
    const b = asPlainObject(req.body);
    const opts = asPlainObject(b.options);
    const section = b.section;
    const category = b.category;
    const subcategory = typeof b.subcategory === 'string' ? b.subcategory.trim() : '';
    const question = typeof b.question === 'string' ? b.question.trim() : '';
    const optA = typeof opts.A === 'string' ? opts.A.trim() : '';
    const optB = typeof opts.B === 'string' ? opts.B.trim() : '';
    const optC = typeof opts.C === 'string' ? opts.C.trim() : '';
    const optD = typeof opts.D === 'string' ? opts.D.trim() : '';
    const correctAnswer = b.correctAnswer;

    if (
      (section !== 'Kompetensi' && section !== 'Psychotest') ||
      typeof category !== 'string' ||
      !ALLOWED_CATEGORIES.includes(category as QuestionCategory) ||
      (section === 'Psychotest' && category !== 'Psychotest') ||
      (section === 'Kompetensi' && category === 'Psychotest') ||
      !subcategory ||
      subcategory.length > 120 ||
      question.length < 3 ||
      question.length > 2000 ||
      !optA ||
      optA.length > 500 ||
      !optB ||
      optB.length > 500 ||
      !optC ||
      optC.length > 500 ||
      !optD ||
      optD.length > 500 ||
      typeof correctAnswer !== 'string' ||
      !ALLOWED_CHOICES.includes(correctAnswer as AnswerChoice)
    ) {
      res.status(400).json({
        error:
          'Seluruh field soal (min. 3 karakter), kategori sesuai bagian, subkategori, opsi A-D, dan kunci jawaban wajib valid.',
      });
      return;
    }

    const created = createQuestion({
      section,
      category: category as QuestionCategory,
      subcategory,
      question,
      options: { A: optA, B: optB, C: optC, D: optD },
      correctAnswer: correctAnswer as AnswerChoice,
    });
    res.status(201).json({ question: created });
  });

  app.put('/api/admin/questions/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID soal tidak valid.' });
      return;
    }
    const b = asPlainObject(req.body);
    const opts = asPlainObject(b.options);
    const section = b.section;
    const category = b.category;
    const subcategory = typeof b.subcategory === 'string' ? b.subcategory.trim() : '';
    const question = typeof b.question === 'string' ? b.question.trim() : '';
    const optA = typeof opts.A === 'string' ? opts.A.trim() : '';
    const optB = typeof opts.B === 'string' ? opts.B.trim() : '';
    const optC = typeof opts.C === 'string' ? opts.C.trim() : '';
    const optD = typeof opts.D === 'string' ? opts.D.trim() : '';
    const correctAnswer = b.correctAnswer;

    if (
      (section !== 'Kompetensi' && section !== 'Psychotest') ||
      typeof category !== 'string' ||
      !ALLOWED_CATEGORIES.includes(category as QuestionCategory) ||
      (section === 'Psychotest' && category !== 'Psychotest') ||
      (section === 'Kompetensi' && category === 'Psychotest') ||
      !subcategory ||
      subcategory.length > 120 ||
      question.length < 3 ||
      question.length > 2000 ||
      !optA ||
      optA.length > 500 ||
      !optB ||
      optB.length > 500 ||
      !optC ||
      optC.length > 500 ||
      !optD ||
      optD.length > 500 ||
      typeof correctAnswer !== 'string' ||
      !ALLOWED_CHOICES.includes(correctAnswer as AnswerChoice)
    ) {
      res.status(400).json({
        error:
          'Data pembaruan soal tidak lengkap, panjang teks tidak sesuai batas, atau kategori tidak sesuai bagian.',
      });
      return;
    }

    const updated = updateQuestion(id, {
      section,
      category: category as QuestionCategory,
      subcategory,
      question,
      options: { A: optA, B: optB, C: optC, D: optD },
      correctAnswer: correctAnswer as AnswerChoice,
    });
    if (!updated) {
      res.status(404).json({ error: 'Soal tidak ditemukan.' });
      return;
    }
    res.json({ question: updated });
  });

  app.delete('/api/admin/questions/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID soal tidak valid.' });
      return;
    }
    const ok = deleteQuestion(id);
    if (!ok) {
      res.status(404).json({ error: 'Soal tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/admin/questions/reset', requireAdmin, (_req, res) => {
    const total = resetDefaultQuestions();
    res.json({ ok: true, total });
  });

  app.get('/api/admin/settings', requireAdmin, (_req, res) => {
    res.json({
      isExamActive: isExamActive(),
      gasWebhookUrl: getSetting('gas_webhook_url'),
      envPasswordOverride: Boolean(process.env.ADMIN_PASSWORD?.trim()),
    });
  });

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const b = asPlainObject(req.body);
    if (typeof b.isExamActive === 'boolean') {
      setSetting('exam_active', b.isExamActive ? 'true' : 'false');
      broadcastExamStatus(b.isExamActive);
    }
    if (typeof b.gasWebhookUrl === 'string') {
      const check = validateGasWebhookUrl(b.gasWebhookUrl);
      if (!check.valid) {
        res.status(400).json({ error: check.error });
        return;
      }
      setSetting('gas_webhook_url', check.normalized);
    }
    res.json({
      isExamActive: isExamActive(),
      gasWebhookUrl: getSetting('gas_webhook_url'),
    });
  });

  app.put('/api/admin/password', requireAdmin, (req, res) => {
    const { newPassword } = asPlainObject(req.body);
    if (typeof newPassword !== 'string' || newPassword.trim().length < 6) {
      res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
      return;
    }
    const updated = updateAdminPassword(newPassword.trim());
    if (!updated) {
      res.status(400).json({ error: 'Password dikelola melalui environment variable ADMIN_PASSWORD.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/admin/gas/test', requireAdmin, async (req, res, next) => {
    try {
      const b = asPlainObject(req.body);
      const rawUrl = typeof b.gasWebhookUrl === 'string' ? b.gasWebhookUrl : getSetting('gas_webhook_url');
      const result = await pushToGasWebhook(rawUrl, { action: 'ping' });
      if (!result.ok) {
        res.status(400).json({ ok: false, error: result.message });
        return;
      }
      res.json({ ok: true, message: result.message });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/gas/sync-all', requireAdmin, async (_req, res, next) => {
    try {
      const gasUrl = getSetting('gas_webhook_url');
      const check = validateGasWebhookUrl(gasUrl);
      if (!check.valid || !check.normalized) {
        res.status(400).json({ error: check.error || 'URL Google Apps Script belum dikonfigurasi.' });
        return;
      }
      const unsynced = getUnsyncedSubmissions();
      let syncedCount = 0;
      for (const item of unsynced) {
        const result = await pushToGasWebhook(check.normalized, {
          nama: item.nama,
          nipkwt: item.nipkwt,
          divisi: item.divisi,
          nilaiKompetensi: item.nilaiKompetensi,
          nilaiPsychotest: item.nilaiPsychotest,
          nilaiAkhir: item.nilaiAkhir,
          statusKelulusan: item.statusKelulusan,
          durationSeconds: item.durationSeconds,
          durasiPengerjaan: formatDurationText(item.durationSeconds),
          benarKompetensi: item.benarKompetensi,
          benarPsychotest: item.benarPsychotest,
          submittedAt: item.submittedAt,
          detailJawaban: formatDetailJawaban(item.details),
        });
        if (result.ok) {
          markSubmissionGasSynced(item.id, true);
          syncedCount++;
        }
      }
      broadcastToAdmins({ type: 'analytics:refresh', payload: {} });
      res.json({ ok: true, totalUnsynced: unsynced.length, syncedCount });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/admin/gas/bundle', requireAdmin, (_req, res) => {
    const questions = getAdminQuestions();
    const files = buildGasBundle(questions);
    res.json({ files });
  });

  app.post('/api/admin/seed-demo', requireAdmin, (_req, res) => {
    const created = seedDemoSubmissions();
    broadcastToAdmins({ type: 'analytics:refresh', payload: {} });
    broadcastToAdmins({ type: 'monitoring:update', payload: {} });
    res.status(201).json({ createdCount: created.length });
  });

  // =========================================================================
  // API 404 & JSON ERROR HANDLERS
  // =========================================================================

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Format payload JSON tidak valid.' });
      return;
    }
    if (
      err &&
      typeof err === 'object' &&
      'status' in err &&
      (err as { status?: unknown }).status === 413
    ) {
      res.status(413).json({ error: 'Ukuran payload melebihi batas maksimal 1 MB.' });
      return;
    }
    if (req.path.startsWith('/api')) {
      console.error('Unhandled API error:', err);
      res.status(500).json({ error: 'Terjadi kesalahan internal pada server.' });
      return;
    }
    next(err);
  });

  // =========================================================================
  // VITE / STATIC FRONTEND SERVING
  // =========================================================================

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      '/assets/aistudio',
      express.static(path.join(distPath, 'assets', 'aistudio'), { maxAge: '7d' })
    );
    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), { maxAge: '1y', immutable: true })
    );
    app.use(
      express.static(distPath, {
        index: false,
        maxAge: '7d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
