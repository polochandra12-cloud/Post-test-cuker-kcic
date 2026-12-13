import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AuthenticatorTransport } from '@simplewebauthn/server';
import type {
  AdminPasskeyInfo,
  AdminQuestion,
  AnswerChoice,
  CategoryScore,
  DashboardAnalytics,
  Division,
  DivisionStats,
  ExamSessionRecord,
  MonitoringDivisionBreakdown,
  MonitoringOverview,
  PublicQuestion,
  QuestionCategory,
  QuestionSection,
  SubmissionAnswerDetail,
  SubmissionDetail,
  SubmissionSummary,
} from '../src/types.ts';
import { DEFAULT_QUESTIONS } from './questionBank.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'posttest.db');
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_index INTEGER NOT NULL,
    section TEXT NOT NULL CHECK(section IN ('Kompetensi', 'Psychotest')),
    category TEXT NOT NULL,
    subcategory TEXT NOT NULL,
    question TEXT NOT NULL,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    option_c TEXT NOT NULL,
    option_d TEXT NOT NULL,
    correct_answer TEXT NOT NULL CHECK(correct_answer IN ('A', 'B', 'C', 'D')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nama TEXT NOT NULL,
    nipkwt TEXT NOT NULL,
    divisi TEXT NOT NULL CHECK(divisi IN ('Regular', 'Salonisasi', 'Boggie')),
    benar_kompetensi INTEGER NOT NULL,
    total_kompetensi INTEGER NOT NULL,
    nilai_kompetensi REAL NOT NULL,
    benar_psychotest INTEGER NOT NULL,
    total_psychotest INTEGER NOT NULL,
    nilai_psychotest REAL NOT NULL,
    nilai_akhir REAL NOT NULL,
    status_kelulusan TEXT NOT NULL CHECK(status_kelulusan IN ('LULUS', 'TIDAK LULUS')),
    category_scores_json TEXT NOT NULL,
    answers_json TEXT NOT NULL,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    submitted_at TEXT NOT NULL,
    gas_synced INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_sessions (
    token_hash TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS exam_sessions (
    session_id TEXT PRIMARY KEY,
    nama TEXT NOT NULL,
    nipkwt TEXT NOT NULL,
    divisi TEXT NOT NULL CHECK(divisi IN ('Regular', 'Salonisasi', 'Boggie')),
    status TEXT NOT NULL CHECK(status IN ('SEDANG_MENGERJAKAN', 'SELESAI')),
    current_section TEXT NOT NULL DEFAULT 'Kompetensi' CHECK(current_section IN ('Kompetensi', 'Psychotest')),
    current_question_index INTEGER NOT NULL DEFAULT 0,
    answered_kompetensi INTEGER NOT NULL DEFAULT 0,
    answered_psychotest INTEGER NOT NULL DEFAULT 0,
    total_kompetensi INTEGER NOT NULL DEFAULT 40,
    total_psychotest INTEGER NOT NULL DEFAULT 20,
    started_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    finished_at TEXT,
    submission_id INTEGER,
    nilai_kompetensi REAL,
    nilai_psychotest REAL,
    nilai_akhir REAL,
    status_kelulusan TEXT,
    duration_seconds INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS webauthn_credentials (
    id TEXT PRIMARY KEY,
    public_key TEXT NOT NULL,
    counter INTEGER NOT NULL DEFAULT 0,
    transports_json TEXT NOT NULL DEFAULT '[]',
    device_type TEXT NOT NULL DEFAULT 'singleDevice',
    backed_up INTEGER NOT NULL DEFAULT 0,
    device_name TEXT NOT NULL DEFAULT 'Perangkat Biometrik',
    created_at TEXT NOT NULL,
    last_used_at TEXT
  );

  CREATE TABLE IF NOT EXISTS webauthn_challenges (
    challenge_id TEXT PRIMARY KEY,
    challenge TEXT NOT NULL,
    purpose TEXT NOT NULL CHECK(purpose IN ('register', 'authenticate')),
    rp_id TEXT NOT NULL,
    origin TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );
`);

// Ensure schema migrations for pre-existing SQLite databases
const subCols = db.prepare('PRAGMA table_info(submissions)').all() as { name: string }[];
if (!subCols.some((c) => c.name === 'duration_seconds')) {
  db.exec('ALTER TABLE submissions ADD COLUMN duration_seconds INTEGER NOT NULL DEFAULT 0');
}

// Seed default questions if table is empty
const questionCountRow = db.prepare('SELECT COUNT(*) as cnt FROM questions').get() as { cnt: number };
if (questionCountRow.cnt === 0) {
  const insertStmt = db.prepare(`
    INSERT INTO questions (order_index, section, category, subcategory, question, option_a, option_b, option_c, option_d, correct_answer)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seedMany = db.transaction((items: typeof DEFAULT_QUESTIONS) => {
    for (const q of items) {
      insertStmt.run(
        q.orderIndex,
        q.section,
        q.category,
        q.subcategory,
        q.question,
        q.options.A,
        q.options.B,
        q.options.C,
        q.options.D,
        q.correctAnswer
      );
    }
  });
  seedMany(DEFAULT_QUESTIONS);
}

// Seed default settings if absent
const ensureSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
ensureSetting.run('exam_active', 'true');
ensureSetting.run('gas_webhook_url', process.env.GAS_WEBHOOK_URL?.trim() || '');

// =========================================================================
// SETTINGS & ADMIN AUTHENTICATION
// =========================================================================

export function getSetting(key: string): string {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  return row ? row.value : '';
}

export function setSetting(key: string, value: string): void {
  db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, value);
}

export function isExamActive(): boolean {
  return getSetting('exam_active') !== 'false';
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  const expectedBuf = Buffer.from(hashHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function getAdminAuthStatus(): { configured: boolean; envOverride: boolean; passkeyCount: number } {
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  const passkeyRow = db.prepare('SELECT COUNT(*) as cnt FROM webauthn_credentials').get() as { cnt: number };
  if (envPass) {
    return { configured: true, envOverride: true, passkeyCount: passkeyRow.cnt };
  }
  const storedHash = getSetting('admin_password_hash');
  return { configured: Boolean(storedHash), envOverride: false, passkeyCount: passkeyRow.cnt };
}

export function verifyAdminPassword(password: string): boolean {
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  if (envPass) {
    const a = Buffer.from(password);
    const b = Buffer.from(envPass);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const storedHash = getSetting('admin_password_hash');
  if (!storedHash) return false;
  return verifyPasswordHash(password, storedHash);
}

export function claimInitialAdminPassword(password: string): boolean {
  const status = getAdminAuthStatus();
  if (status.configured) return false;
  const hashed = hashPassword(password);
  setSetting('admin_password_hash', hashed);
  return true;
}

export function updateAdminPassword(newPassword: string): boolean {
  if (process.env.ADMIN_PASSWORD?.trim()) return false;
  const hashed = hashPassword(newPassword);
  setSetting('admin_password_hash', hashed);
  return true;
}

export function createAdminSession(): { token: string; expiresAt: number } {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const now = Date.now();
  const expiresAt = now + 12 * 60 * 60 * 1000; // 12 hours
  db.prepare('DELETE FROM admin_sessions WHERE expires_at < ?').run(now);
  db.prepare('INSERT INTO admin_sessions (token_hash, created_at, expires_at) VALUES (?, ?, ?)').run(
    tokenHash,
    now,
    expiresAt
  );
  return { token, expiresAt };
}

export function verifyAdminToken(token: string | undefined | null): boolean {
  if (!token) return false;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const now = Date.now();
  const row = db
    .prepare('SELECT expires_at FROM admin_sessions WHERE token_hash = ?')
    .get(tokenHash) as { expires_at: number } | undefined;
  if (!row) return false;
  if (row.expires_at < now) {
    db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash);
    return false;
  }
  return true;
}

export function revokeAdminToken(token: string): void {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash);
}

// =========================================================================
// QUESTIONS (PUBLIC vs ADMIN)
// =========================================================================

interface QuestionRow {
  id: number;
  order_index: number;
  section: QuestionSection;
  category: QuestionCategory;
  subcategory: string;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: AnswerChoice;
}

export function getPublicQuestions(): PublicQuestion[] {
  const rows = db
    .prepare(
      'SELECT id, order_index, section, category, subcategory, question, option_a, option_b, option_c, option_d FROM questions ORDER BY order_index ASC, id ASC'
    )
    .all() as Omit<QuestionRow, 'correct_answer'>[];

  return rows.map((r) => ({
    id: r.id,
    orderIndex: r.order_index,
    section: r.section,
    category: r.category,
    subcategory: r.subcategory,
    question: r.question,
    options: {
      A: r.option_a,
      B: r.option_b,
      C: r.option_c,
      D: r.option_d,
    },
  }));
}

function shuffleWithCrypto<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function getRandomizedPublicQuestions(): PublicQuestion[] {
  const all = getPublicQuestions();
  const kompetensi = shuffleWithCrypto(all.filter((q) => q.section === 'Kompetensi'));
  const psychotest = shuffleWithCrypto(all.filter((q) => q.section === 'Psychotest'));
  return [...kompetensi, ...psychotest];
}

export function getAdminQuestions(): AdminQuestion[] {
  const rows = db
    .prepare(
      'SELECT id, order_index, section, category, subcategory, question, option_a, option_b, option_c, option_d, correct_answer FROM questions ORDER BY order_index ASC, id ASC'
    )
    .all() as QuestionRow[];

  return rows.map((r) => ({
    id: r.id,
    orderIndex: r.order_index,
    section: r.section,
    category: r.category,
    subcategory: r.subcategory,
    question: r.question,
    options: {
      A: r.option_a,
      B: r.option_b,
      C: r.option_c,
      D: r.option_d,
    },
    correctAnswer: r.correct_answer,
  }));
}

export function updateQuestion(
  id: number,
  data: {
    section: QuestionSection;
    category: QuestionCategory;
    subcategory: string;
    question: string;
    options: { A: string; B: string; C: string; D: string };
    correctAnswer: AnswerChoice;
  }
): AdminQuestion | null {
  const result = db
    .prepare(
      `UPDATE questions
       SET section = ?, category = ?, subcategory = ?, question = ?, option_a = ?, option_b = ?, option_c = ?, option_d = ?, correct_answer = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      data.section,
      data.category,
      data.subcategory,
      data.question,
      data.options.A,
      data.options.B,
      data.options.C,
      data.options.D,
      data.correctAnswer,
      id
    );

  if (result.changes === 0) return null;
  const row = db
    .prepare(
      'SELECT id, order_index, section, category, subcategory, question, option_a, option_b, option_c, option_d, correct_answer FROM questions WHERE id = ?'
    )
    .get(id) as QuestionRow;
  return {
    id: row.id,
    orderIndex: row.order_index,
    section: row.section,
    category: row.category,
    subcategory: row.subcategory,
    question: row.question,
    options: { A: row.option_a, B: row.option_b, C: row.option_c, D: row.option_d },
    correctAnswer: row.correct_answer,
  };
}

export function createQuestion(data: {
  section: QuestionSection;
  category: QuestionCategory;
  subcategory: string;
  question: string;
  options: { A: string; B: string; C: string; D: string };
  correctAnswer: AnswerChoice;
}): AdminQuestion {
  const maxOrder = db.prepare('SELECT COALESCE(MAX(order_index), 0) as max_idx FROM questions').get() as {
    max_idx: number;
  };
  const nextOrder = maxOrder.max_idx + 1;
  const info = db
    .prepare(
      `INSERT INTO questions (order_index, section, category, subcategory, question, option_a, option_b, option_c, option_d, correct_answer)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      nextOrder,
      data.section,
      data.category,
      data.subcategory,
      data.question,
      data.options.A,
      data.options.B,
      data.options.C,
      data.options.D,
      data.correctAnswer
    );
  const id = Number(info.lastInsertRowid);
  return {
    id,
    orderIndex: nextOrder,
    section: data.section,
    category: data.category,
    subcategory: data.subcategory,
    question: data.question,
    options: data.options,
    correctAnswer: data.correctAnswer,
  };
}

export function deleteQuestion(id: number): boolean {
  const result = db.prepare('DELETE FROM questions WHERE id = ?').run(id);
  return result.changes > 0;
}

export function resetDefaultQuestions(): number {
  const resetTx = db.transaction(() => {
    db.prepare('DELETE FROM questions').run();
    const insertStmt = db.prepare(`
      INSERT INTO questions (order_index, section, category, subcategory, question, option_a, option_b, option_c, option_d, correct_answer)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const q of DEFAULT_QUESTIONS) {
      insertStmt.run(
        q.orderIndex,
        q.section,
        q.category,
        q.subcategory,
        q.question,
        q.options.A,
        q.options.B,
        q.options.C,
        q.options.D,
        q.correctAnswer
      );
    }
    return DEFAULT_QUESTIONS.length;
  });
  return resetTx();
}

export function getExamCounts(): { kompetensiCount: number; psychotestCount: number; totalCount: number } {
  const k = db.prepare("SELECT COUNT(*) as cnt FROM questions WHERE section = 'Kompetensi'").get() as { cnt: number };
  const p = db.prepare("SELECT COUNT(*) as cnt FROM questions WHERE section = 'Psychotest'").get() as { cnt: number };
  return {
    kompetensiCount: k.cnt,
    psychotestCount: p.cnt,
    totalCount: k.cnt + p.cnt,
  };
}

// =========================================================================
// GRADING & SUBMISSIONS (SERVER-SIDE ONLY)
// =========================================================================

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function gradeAndSaveSubmission(input: {
  nama: string;
  nipkwt: string;
  divisi: Division;
  answers: Record<string, AnswerChoice>;
  durationSeconds: number;
}): { summary: SubmissionSummary; answerDetails: SubmissionAnswerDetail[] } {
  const questions = getAdminQuestions();
  const kompetensiQuestions = questions.filter((q) => q.section === 'Kompetensi');
  const psychotestQuestions = questions.filter((q) => q.section === 'Psychotest');

  let benarKompetensi = 0;
  let benarPsychotest = 0;

  const categoryBuckets = new Map<string, { correct: number; total: number }>();
  const answerDetails: SubmissionAnswerDetail[] = [];

  for (const q of questions) {
    const rawAns = input.answers[String(q.id)];
    const participantAnswer: AnswerChoice | null =
      rawAns === 'A' || rawAns === 'B' || rawAns === 'C' || rawAns === 'D' ? rawAns : null;
    const isCorrect = participantAnswer !== null && participantAnswer === q.correctAnswer;

    if (q.section === 'Kompetensi' && isCorrect) {
      benarKompetensi += 1;
    } else if (q.section === 'Psychotest' && isCorrect) {
      benarPsychotest += 1;
    }

    const bucket = categoryBuckets.get(q.category) || { correct: 0, total: 0 };
    bucket.total += 1;
    if (isCorrect) bucket.correct += 1;
    categoryBuckets.set(q.category, bucket);

    answerDetails.push({
      questionId: q.id,
      orderIndex: q.orderIndex,
      section: q.section,
      category: q.category,
      subcategory: q.subcategory,
      question: q.question,
      options: q.options,
      participantAnswer,
      correctAnswer: q.correctAnswer,
      isCorrect,
    });
  }

  const totalKompetensi = kompetensiQuestions.length || 40;
  const totalPsychotest = psychotestQuestions.length || 20;

  // Rumus resmi:
  // Nilai Kompetensi = (Jumlah jawaban benar / 40) * 100
  // Nilai Psychotest = (Jumlah jawaban benar / 20) * 100
  // Nilai Akhir = (Nilai Kompetensi * 2/3) + (Nilai Psychotest * 1/3)
  // LULUS: Nilai akhir > 85% | TIDAK LULUS: <= 85%
  const nilaiKompetensi = round2((benarKompetensi / totalKompetensi) * 100);
  const nilaiPsychotest = round2((benarPsychotest / totalPsychotest) * 100);
  const nilaiAkhir = round2(nilaiKompetensi * (2 / 3) + nilaiPsychotest * (1 / 3));
  const statusKelulusan: 'LULUS' | 'TIDAK LULUS' = nilaiAkhir > 85 ? 'LULUS' : 'TIDAK LULUS';

  const categoryScores: CategoryScore[] = Array.from(categoryBuckets.entries()).map(([category, b]) => ({
    category,
    correct: b.correct,
    total: b.total,
    percentage: b.total > 0 ? round2((b.correct / b.total) * 100) : 0,
  }));

  const clampedDurationSeconds = Math.min(
    86400,
    Math.max(0, Math.round(Number(input.durationSeconds) || 0))
  );

  const submittedAt = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO submissions (
        nama, nipkwt, divisi,
        benar_kompetensi, total_kompetensi, nilai_kompetensi,
        benar_psychotest, total_psychotest, nilai_psychotest,
        nilai_akhir, status_kelulusan,
        category_scores_json, answers_json, duration_seconds, submitted_at, gas_synced
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    )
    .run(
      input.nama,
      input.nipkwt,
      input.divisi,
      benarKompetensi,
      totalKompetensi,
      nilaiKompetensi,
      benarPsychotest,
      totalPsychotest,
      nilaiPsychotest,
      nilaiAkhir,
      statusKelulusan,
      JSON.stringify(categoryScores),
      JSON.stringify(answerDetails),
      clampedDurationSeconds,
      submittedAt
    );

  const summary: SubmissionSummary = {
    id: Number(info.lastInsertRowid),
    nama: input.nama,
    nipkwt: input.nipkwt,
    divisi: input.divisi,
    benarKompetensi,
    totalKompetensi,
    nilaiKompetensi,
    benarPsychotest,
    totalPsychotest,
    nilaiPsychotest,
    nilaiAkhir,
    statusKelulusan,
    categoryScores,
    durationSeconds: clampedDurationSeconds,
    submittedAt,
    gasSynced: false,
  };

  return { summary, answerDetails };
}

interface SubmissionRow {
  id: number;
  nama: string;
  nipkwt: string;
  divisi: Division;
  benar_kompetensi: number;
  total_kompetensi: number;
  nilai_kompetensi: number;
  benar_psychotest: number;
  total_psychotest: number;
  nilai_psychotest: number;
  nilai_akhir: number;
  status_kelulusan: 'LULUS' | 'TIDAK LULUS';
  category_scores_json: string;
  answers_json: string;
  duration_seconds: number;
  submitted_at: string;
  gas_synced: number;
}

function mapSubmissionRow(r: SubmissionRow): SubmissionSummary {
  let categoryScores: CategoryScore[] = [];
  try {
    categoryScores = JSON.parse(r.category_scores_json);
  } catch {
    categoryScores = [];
  }
  return {
    id: r.id,
    nama: r.nama,
    nipkwt: r.nipkwt,
    divisi: r.divisi,
    benarKompetensi: r.benar_kompetensi,
    totalKompetensi: r.total_kompetensi,
    nilaiKompetensi: r.nilai_kompetensi,
    benarPsychotest: r.benar_psychotest,
    totalPsychotest: r.total_psychotest,
    nilaiPsychotest: r.nilai_psychotest,
    nilaiAkhir: r.nilai_akhir,
    statusKelulusan: r.status_kelulusan,
    categoryScores,
    durationSeconds: r.duration_seconds,
    submittedAt: r.submitted_at,
    gasSynced: Boolean(r.gas_synced),
  };
}

export function listSubmissions(filters?: {
  search?: string;
  divisi?: string;
  status?: string;
}): SubmissionSummary[] {
  const conditions: string[] = [];
  const params: string[] = [];

  if (filters?.divisi && filters.divisi !== 'Semua') {
    conditions.push('divisi = ?');
    params.push(filters.divisi);
  }
  if (filters?.status && filters.status !== 'Semua') {
    conditions.push('status_kelulusan = ?');
    params.push(filters.status);
  }
  if (filters?.search && filters.search.trim()) {
    conditions.push('(LOWER(nama) LIKE ? OR LOWER(nipkwt) LIKE ?)');
    const q = `%${filters.search.trim().toLowerCase()}%`;
    params.push(q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM submissions ${whereClause} ORDER BY submitted_at DESC, id DESC`)
    .all(...params) as SubmissionRow[];

  return rows.map(mapSubmissionRow);
}

export function getSubmissionDetail(id: number): SubmissionDetail | null {
  const row = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id) as SubmissionRow | undefined;
  if (!row) return null;
  let details: SubmissionAnswerDetail[] = [];
  try {
    details = JSON.parse(row.answers_json);
  } catch {
    details = [];
  }
  return {
    ...mapSubmissionRow(row),
    details,
  };
}

export function deleteSubmission(id: number): boolean {
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM exam_sessions WHERE submission_id = ?').run(id);
    const result = db.prepare('DELETE FROM submissions WHERE id = ?').run(id);
    return result.changes > 0;
  });
  return tx();
}

export function markSubmissionGasSynced(id: number, synced: boolean): void {
  db.prepare('UPDATE submissions SET gas_synced = ? WHERE id = ?').run(synced ? 1 : 0, id);
}

export function getUnsyncedSubmissions(): SubmissionDetail[] {
  const rows = db.prepare('SELECT * FROM submissions WHERE gas_synced = 0 ORDER BY id ASC').all() as SubmissionRow[];
  return rows.map((row) => {
    let details: SubmissionAnswerDetail[] = [];
    try {
      details = JSON.parse(row.answers_json);
    } catch {
      details = [];
    }
    return {
      ...mapSubmissionRow(row),
      details,
    };
  });
}

export function getDashboardAnalytics(divisiFilter?: string): DashboardAnalytics {
  const allRows = db.prepare('SELECT * FROM submissions ORDER BY submitted_at DESC, id DESC').all() as SubmissionRow[];
  const mappedAll = allRows.map(mapSubmissionRow);

  const filtered =
    divisiFilter && divisiFilter !== 'Semua'
      ? mappedAll.filter((s) => s.divisi === divisiFilter)
      : mappedAll;

  const totalPeserta = filtered.length;
  const pesertaLulus = filtered.filter((s) => s.statusKelulusan === 'LULUS').length;
  const pesertaTidakLulus = totalPeserta - pesertaLulus;
  const persentaseKelulusan = totalPeserta > 0 ? round2((pesertaLulus / totalPeserta) * 100) : 0;

  const sumKomp = filtered.reduce((acc, s) => acc + s.nilaiKompetensi, 0);
  const sumPsy = filtered.reduce((acc, s) => acc + s.nilaiPsychotest, 0);
  const sumAkhir = filtered.reduce((acc, s) => acc + s.nilaiAkhir, 0);
  const sumDuration = filtered.reduce((acc, s) => acc + (s.durationSeconds || 0), 0);

  const rataRataKompetensi = totalPeserta > 0 ? round2(sumKomp / totalPeserta) : 0;
  const rataRataPsychotest = totalPeserta > 0 ? round2(sumPsy / totalPeserta) : 0;
  const rataRataAkhir = totalPeserta > 0 ? round2(sumAkhir / totalPeserta) : 0;
  const rataRataDurasiDetik = totalPeserta > 0 ? Math.round(sumDuration / totalPeserta) : 0;

  const categoryNames = ['K3', 'Pengetahuan KAI Services & KCIC', 'Basic Cleaning', 'Psychotest'];
  const categoryAverages = categoryNames.map((cat) => {
    const vals = filtered
      .map((s) => s.categoryScores.find((c) => c.category === cat)?.percentage)
      .filter((v): v is number => typeof v === 'number');
    const avg = vals.length > 0 ? round2(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
    return { category: cat, average: avg };
  });

  const divisions: Division[] = ['Regular', 'Salonisasi', 'Boggie'];
  const divisionStats: DivisionStats[] = divisions.map((div) => {
    const items = mappedAll.filter((s) => s.divisi === div);
    const total = items.length;
    const lulus = items.filter((s) => s.statusKelulusan === 'LULUS').length;
    const tidakLulus = total - lulus;
    const avgKompetensi = total > 0 ? round2(items.reduce((a, b) => a + b.nilaiKompetensi, 0) / total) : 0;
    const avgPsychotest = total > 0 ? round2(items.reduce((a, b) => a + b.nilaiPsychotest, 0) / total) : 0;
    const avgAkhir = total > 0 ? round2(items.reduce((a, b) => a + b.nilaiAkhir, 0) / total) : 0;
    const avgDurationSeconds =
      total > 0 ? Math.round(items.reduce((a, b) => a + (b.durationSeconds || 0), 0) / total) : 0;
    const passRate = total > 0 ? round2((lulus / total) * 100) : 0;
    return {
      divisi: div,
      total,
      lulus,
      tidakLulus,
      avgKompetensi,
      avgPsychotest,
      avgAkhir,
      avgDurationSeconds,
      passRate,
    };
  });

  const topPerformers = [...filtered]
    .sort((a, b) => {
      if (b.nilaiAkhir !== a.nilaiAkhir) return b.nilaiAkhir - a.nilaiAkhir;
      if (b.nilaiKompetensi !== a.nilaiKompetensi) return b.nilaiKompetensi - a.nilaiKompetensi;
      const aDur = a.durationSeconds > 0 ? a.durationSeconds : Number.MAX_SAFE_INTEGER;
      const bDur = b.durationSeconds > 0 ? b.durationSeconds : Number.MAX_SAFE_INTEGER;
      if (aDur !== bDur) return aDur - bDur;
      return a.submittedAt.localeCompare(b.submittedAt);
    })
    .slice(0, 10);

  return {
    totalPeserta,
    pesertaLulus,
    pesertaTidakLulus,
    persentaseKelulusan,
    rataRataKompetensi,
    rataRataPsychotest,
    rataRataAkhir,
    rataRataDurasiDetik,
    categoryAverages,
    divisionStats,
    topPerformers,
    recentSubmissions: filtered.slice(0, 10),
  };
}

export function seedDemoSubmissions(): SubmissionSummary[] {
  const questions = getAdminQuestions();
  const demos: { nama: string; nipkwt: string; divisi: Division; kompCorrect: number; psyCorrect: number }[] = [
    { nama: 'Budi Santoso', nipkwt: '12345678', divisi: 'Regular', kompCorrect: 37, psyCorrect: 17 },
    { nama: 'Siti Aminah', nipkwt: '87654321', divisi: 'Salonisasi', kompCorrect: 35, psyCorrect: 16 },
    { nama: 'Ahmad Fauzi', nipkwt: '11223344', divisi: 'Boggie', kompCorrect: 38, psyCorrect: 18 },
    { nama: 'Dewi Lestari', nipkwt: '55667788', divisi: 'Regular', kompCorrect: 36, psyCorrect: 15 },
    { nama: 'Rudi Hartono', nipkwt: '99001122', divisi: 'Salonisasi', kompCorrect: 32, psyCorrect: 14 },
  ];

  const created: SubmissionSummary[] = [];
  for (const d of demos) {
    const answers: Record<string, AnswerChoice> = {};
    let kCount = 0;
    let pCount = 0;
    for (const q of questions) {
      const choices: AnswerChoice[] = ['A', 'B', 'C', 'D'];
      const wrong = choices.find((c) => c !== q.correctAnswer) || 'A';
      if (q.section === 'Kompetensi') {
        if (kCount < d.kompCorrect) {
          answers[String(q.id)] = q.correctAnswer;
          kCount++;
        } else {
          answers[String(q.id)] = wrong;
        }
      } else {
        if (pCount < d.psyCorrect) {
          answers[String(q.id)] = q.correctAnswer;
          pCount++;
        } else {
          answers[String(q.id)] = wrong;
        }
      }
    }
    const res = gradeAndSaveSubmission({
      nama: d.nama,
      nipkwt: d.nipkwt,
      divisi: d.divisi,
      answers,
      durationSeconds: 1420 + Math.floor(Math.random() * 400),
    });
    created.push(res.summary);
  }
  return created;
}

// =========================================================================
// LIVE EXAM SESSION TRACKING & MONITORING DASHBOARD
// =========================================================================

interface ExamSessionRow {
  session_id: string;
  nama: string;
  nipkwt: string;
  divisi: Division;
  status: 'SEDANG_MENGERJAKAN' | 'SELESAI';
  current_section: QuestionSection;
  current_question_index: number;
  answered_kompetensi: number;
  answered_psychotest: number;
  total_kompetensi: number;
  total_psychotest: number;
  started_at: string;
  last_seen_at: string;
  finished_at: string | null;
  submission_id: number | null;
  nilai_kompetensi: number | null;
  nilai_psychotest: number | null;
  nilai_akhir: number | null;
  status_kelulusan: 'LULUS' | 'TIDAK LULUS' | null;
  duration_seconds: number;
  gas_synced?: number | null;
}

function mapExamSessionRow(r: ExamSessionRow): ExamSessionRecord {
  return {
    sessionId: r.session_id,
    nama: r.nama,
    nipkwt: r.nipkwt,
    divisi: r.divisi,
    status: r.status,
    currentSection: r.current_section,
    currentQuestionIndex: r.current_question_index,
    answeredKompetensi: r.answered_kompetensi,
    answeredPsychotest: r.answered_psychotest,
    totalKompetensi: r.total_kompetensi,
    totalPsychotest: r.total_psychotest,
    startedAt: r.started_at,
    lastSeenAt: r.last_seen_at,
    finishedAt: r.finished_at,
    submissionId: r.submission_id,
    nilaiKompetensi: r.nilai_kompetensi,
    nilaiPsychotest: r.nilai_psychotest,
    nilaiAkhir: r.nilai_akhir,
    statusKelulusan: r.status_kelulusan,
    durationSeconds: r.duration_seconds,
    gasSynced: Boolean(r.gas_synced),
  };
}

export function upsertExamSessionStart(input: {
  sessionId?: string;
  nama: string;
  nipkwt: string;
  divisi: Division;
  currentSection?: QuestionSection;
  currentQuestionIndex?: number;
  answeredKompetensi?: number;
  answeredPsychotest?: number;
  startedAtMs?: number;
}): ExamSessionRecord {
  const counts = getExamCounts();
  const totalKomp = counts.kompetensiCount || 40;
  const totalPsy = counts.psychotestCount || 20;

  const cleanId =
    input.sessionId && /^[a-zA-Z0-9_-]{8,80}$/.test(input.sessionId.trim())
      ? input.sessionId.trim()
      : `sess_${crypto.randomUUID()}`;

  const nowIso = new Date().toISOString();
  const startedAtIso =
    typeof input.startedAtMs === 'number' &&
    Number.isFinite(input.startedAtMs) &&
    input.startedAtMs > 0 &&
    input.startedAtMs <= Date.now()
      ? new Date(input.startedAtMs).toISOString()
      : nowIso;

  const section: QuestionSection = input.currentSection === 'Psychotest' ? 'Psychotest' : 'Kompetensi';
  const qIdx = Math.max(0, Math.round(Number(input.currentQuestionIndex) || 0));
  const ansKomp = Math.min(totalKomp, Math.max(0, Math.round(Number(input.answeredKompetensi) || 0)));
  const ansPsy = Math.min(totalPsy, Math.max(0, Math.round(Number(input.answeredPsychotest) || 0)));

  const existing = db
    .prepare('SELECT session_id, status, started_at FROM exam_sessions WHERE session_id = ?')
    .get(cleanId) as { session_id: string; status: string; started_at: string } | undefined;

  // If the sessionId already finished earlier, allocate a fresh sessionId for the new attempt
  const finalSessionId = existing && existing.status === 'SELESAI' ? `sess_${crypto.randomUUID()}` : cleanId;

  if (existing && existing.status === 'SEDANG_MENGERJAKAN') {
    db.prepare(
      `UPDATE exam_sessions
       SET nama = ?, nipkwt = ?, divisi = ?, current_section = ?, current_question_index = ?,
           answered_kompetensi = ?, answered_psychotest = ?, total_kompetensi = ?, total_psychotest = ?,
           last_seen_at = ?
       WHERE session_id = ?`
    ).run(
      input.nama,
      input.nipkwt,
      input.divisi,
      section,
      qIdx,
      ansKomp,
      ansPsy,
      totalKomp,
      totalPsy,
      nowIso,
      finalSessionId
    );
  } else {
    db.prepare(
      `INSERT INTO exam_sessions (
        session_id, nama, nipkwt, divisi, status, current_section, current_question_index,
        answered_kompetensi, answered_psychotest, total_kompetensi, total_psychotest,
        started_at, last_seen_at, duration_seconds
      ) VALUES (?, ?, ?, ?, 'SEDANG_MENGERJAKAN', ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    ).run(
      finalSessionId,
      input.nama,
      input.nipkwt,
      input.divisi,
      section,
      qIdx,
      ansKomp,
      ansPsy,
      totalKomp,
      totalPsy,
      startedAtIso,
      nowIso
    );
  }

  const row = db
    .prepare(
      `SELECT es.*, s.gas_synced
       FROM exam_sessions es
       LEFT JOIN submissions s ON s.id = es.submission_id
       WHERE es.session_id = ?`
    )
    .get(finalSessionId) as ExamSessionRow;
  return mapExamSessionRow(row);
}

export function updateExamSessionProgress(input: {
  sessionId: string;
  currentSection: QuestionSection;
  currentQuestionIndex: number;
  answeredKompetensi: number;
  answeredPsychotest: number;
}): ExamSessionRecord | null {
  const counts = getExamCounts();
  const totalKomp = counts.kompetensiCount || 40;
  const totalPsy = counts.psychotestCount || 20;
  const section: QuestionSection = input.currentSection === 'Psychotest' ? 'Psychotest' : 'Kompetensi';
  const qIdx = Math.max(0, Math.round(Number(input.currentQuestionIndex) || 0));
  const ansKomp = Math.min(totalKomp, Math.max(0, Math.round(Number(input.answeredKompetensi) || 0)));
  const ansPsy = Math.min(totalPsy, Math.max(0, Math.round(Number(input.answeredPsychotest) || 0)));
  const nowIso = new Date().toISOString();

  const existing = db
    .prepare('SELECT started_at, status FROM exam_sessions WHERE session_id = ?')
    .get(input.sessionId) as { started_at: string; status: string } | undefined;
  if (!existing || existing.status !== 'SEDANG_MENGERJAKAN') return null;

  const startedMs = Date.parse(existing.started_at);
  const elapsedSec = Number.isFinite(startedMs)
    ? Math.min(86400, Math.max(0, Math.round((Date.now() - startedMs) / 1000)))
    : 0;

  db.prepare(
    `UPDATE exam_sessions
     SET current_section = ?, current_question_index = ?, answered_kompetensi = ?,
         answered_psychotest = ?, total_kompetensi = ?, total_psychotest = ?,
         last_seen_at = ?, duration_seconds = ?
     WHERE session_id = ? AND status = 'SEDANG_MENGERJAKAN'`
  ).run(section, qIdx, ansKomp, ansPsy, totalKomp, totalPsy, nowIso, elapsedSec, input.sessionId);

  const row = db
    .prepare(
      `SELECT es.*, s.gas_synced
       FROM exam_sessions es
       LEFT JOIN submissions s ON s.id = es.submission_id
       WHERE es.session_id = ?`
    )
    .get(input.sessionId) as ExamSessionRow | undefined;
  return row ? mapExamSessionRow(row) : null;
}

export function completeExamSessionBySubmit(
  sessionId: string | undefined,
  summary: SubmissionSummary
): ExamSessionRecord {
  const nowIso = summary.submittedAt || new Date().toISOString();
  const cleanId =
    sessionId && /^[a-zA-Z0-9_-]{8,80}$/.test(sessionId.trim()) ? sessionId.trim() : null;

  let targetId = cleanId;
  if (!targetId) {
    const fallback = db
      .prepare(
        `SELECT session_id FROM exam_sessions
         WHERE nipkwt = ? AND status = 'SEDANG_MENGERJAKAN'
         ORDER BY last_seen_at DESC LIMIT 1`
      )
      .get(summary.nipkwt) as { session_id: string } | undefined;
    targetId = fallback?.session_id || `sub_${summary.id}`;
  }

  const existing = db
    .prepare('SELECT session_id FROM exam_sessions WHERE session_id = ?')
    .get(targetId) as { session_id: string } | undefined;

  if (existing) {
    db.prepare(
      `UPDATE exam_sessions
       SET nama = ?, nipkwt = ?, divisi = ?, status = 'SELESAI',
           answered_kompetensi = ?, answered_psychotest = ?,
           total_kompetensi = ?, total_psychotest = ?,
           last_seen_at = ?, finished_at = ?, submission_id = ?,
           nilai_kompetensi = ?, nilai_psychotest = ?, nilai_akhir = ?,
           status_kelulusan = ?, duration_seconds = ?
       WHERE session_id = ?`
    ).run(
      summary.nama,
      summary.nipkwt,
      summary.divisi,
      summary.totalKompetensi,
      summary.totalPsychotest,
      summary.totalKompetensi,
      summary.totalPsychotest,
      nowIso,
      nowIso,
      summary.id,
      summary.nilaiKompetensi,
      summary.nilaiPsychotest,
      summary.nilaiAkhir,
      summary.statusKelulusan,
      summary.durationSeconds,
      targetId
    );
  } else {
    const startedAt = new Date(
      Math.max(0, Date.parse(nowIso) - summary.durationSeconds * 1000)
    ).toISOString();
    db.prepare(
      `INSERT INTO exam_sessions (
        session_id, nama, nipkwt, divisi, status, current_section, current_question_index,
        answered_kompetensi, answered_psychotest, total_kompetensi, total_psychotest,
        started_at, last_seen_at, finished_at, submission_id,
        nilai_kompetensi, nilai_psychotest, nilai_akhir, status_kelulusan, duration_seconds
      ) VALUES (?, ?, ?, ?, 'SELESAI', 'Psychotest', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      targetId,
      summary.nama,
      summary.nipkwt,
      summary.divisi,
      Math.max(0, summary.totalPsychotest - 1),
      summary.totalKompetensi,
      summary.totalPsychotest,
      summary.totalKompetensi,
      summary.totalPsychotest,
      startedAt,
      nowIso,
      nowIso,
      summary.id,
      summary.nilaiKompetensi,
      summary.nilaiPsychotest,
      summary.nilaiAkhir,
      summary.statusKelulusan,
      summary.durationSeconds
    );
  }

  const row = db
    .prepare(
      `SELECT es.*, s.gas_synced
       FROM exam_sessions es
       LEFT JOIN submissions s ON s.id = es.submission_id
       WHERE es.session_id = ?`
    )
    .get(targetId) as ExamSessionRow;
  return mapExamSessionRow(row);
}

export function deleteExamSession(sessionId: string): boolean {
  const result = db
    .prepare("DELETE FROM exam_sessions WHERE session_id = ? AND status = 'SEDANG_MENGERJAKAN'")
    .run(sessionId);
  return result.changes > 0;
}

export function getMonitoringOverview(): MonitoringOverview {
  const sessionRows = db
    .prepare(
      `SELECT es.*, s.gas_synced
       FROM exam_sessions es
       LEFT JOIN submissions s ON s.id = es.submission_id
       ORDER BY
         CASE WHEN es.status = 'SEDANG_MENGERJAKAN' THEN 0 ELSE 1 END ASC,
         es.last_seen_at DESC`
    )
    .all() as ExamSessionRow[];

  const mappedSessions = sessionRows.map(mapExamSessionRow);
  const linkedSubIds = new Set(
    mappedSessions.map((s) => s.submissionId).filter((id): id is number => typeof id === 'number')
  );

  // Also include historical submissions created prior to exam_sessions tracking
  const allSubs = listSubmissions();
  const legacySubRecords: ExamSessionRecord[] = allSubs
    .filter((sub) => !linkedSubIds.has(sub.id))
    .map((sub) => {
      const finishedMs = Date.parse(sub.submittedAt) || Date.now();
      const startedAt = new Date(
        Math.max(0, finishedMs - (sub.durationSeconds || 0) * 1000)
      ).toISOString();
      return {
        sessionId: `sub_${sub.id}`,
        nama: sub.nama,
        nipkwt: sub.nipkwt,
        divisi: sub.divisi,
        status: 'SELESAI',
        currentSection: 'Psychotest',
        currentQuestionIndex: Math.max(0, sub.totalPsychotest - 1),
        answeredKompetensi: sub.totalKompetensi,
        answeredPsychotest: sub.totalPsychotest,
        totalKompetensi: sub.totalKompetensi,
        totalPsychotest: sub.totalPsychotest,
        startedAt,
        lastSeenAt: sub.submittedAt,
        finishedAt: sub.submittedAt,
        submissionId: sub.id,
        nilaiKompetensi: sub.nilaiKompetensi,
        nilaiPsychotest: sub.nilaiPsychotest,
        nilaiAkhir: sub.nilaiAkhir,
        statusKelulusan: sub.statusKelulusan,
        durationSeconds: sub.durationSeconds,
        gasSynced: sub.gasSynced,
      };
    });

  const participants = [...mappedSessions, ...legacySubRecords].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'SEDANG_MENGERJAKAN' ? -1 : 1;
    return b.lastSeenAt.localeCompare(a.lastSeenAt);
  });

  const activeList = participants.filter((p) => p.status === 'SEDANG_MENGERJAKAN');
  const completedList = participants.filter((p) => p.status === 'SELESAI');
  const nowMs = Date.now();
  const IDLE_THRESHOLD_MS = 90_000;
  const aktifRealtime = activeList.filter((p) => {
    const seenMs = Date.parse(p.lastSeenAt);
    return Number.isFinite(seenMs) && nowMs - seenMs <= IDLE_THRESHOLD_MS;
  }).length;
  const jedaAtauIdle = Math.max(0, activeList.length - aktifRealtime);

  const lulus = completedList.filter((p) => p.statusKelulusan === 'LULUS').length;
  const tidakLulus = completedList.length - lulus;
  const persentaseKelulusan =
    completedList.length > 0 ? round2((lulus / completedList.length) * 100) : 0;
  const rataRataNilaiAkhir =
    completedList.length > 0
      ? round2(
          completedList.reduce((acc, p) => acc + (p.nilaiAkhir ?? 0), 0) / completedList.length
        )
      : 0;

  const divisions: Division[] = ['Regular', 'Salonisasi', 'Boggie'];
  const divisionBreakdown: MonitoringDivisionBreakdown[] = divisions.map((div) => {
    const items = participants.filter((p) => p.divisi === div);
    const sedang = items.filter((p) => p.status === 'SEDANG_MENGERJAKAN').length;
    const selesaiDiv = items.filter((p) => p.status === 'SELESAI').length;
    const lulusDiv = items.filter((p) => p.statusKelulusan === 'LULUS').length;
    return {
      divisi: div,
      sedangMengerjakan: sedang,
      selesai: selesaiDiv,
      lulus: lulusDiv,
      total: items.length,
    };
  });

  return {
    totalPeserta: participants.length,
    sedangMengerjakan: activeList.length,
    aktifRealtime,
    jedaAtauIdle,
    selesai: completedList.length,
    lulus,
    tidakLulus,
    persentaseKelulusan,
    rataRataNilaiAkhir,
    divisionBreakdown,
    participants,
  };
}

// =========================================================================
// WEBAUTHN / FINGERPRINT PASSKEY AUTHENTICATION
// =========================================================================

interface WebAuthnCredentialRow {
  id: string;
  public_key: string;
  counter: number;
  transports_json: string;
  device_type: string;
  backed_up: number;
  device_name: string;
  created_at: string;
  last_used_at: string | null;
}

export function getOrCreateAdminWebAuthnUserId(): Uint8Array<ArrayBuffer> {
  let handle = getSetting('webauthn_user_handle');
  if (!handle) {
    handle = crypto.randomBytes(32).toString('base64url');
    setSetting('webauthn_user_handle', handle);
  }
  const rawBuf = Buffer.from(handle, 'base64url');
  const ab = new ArrayBuffer(rawBuf.length);
  const out = new Uint8Array(ab);
  out.set(rawBuf);
  return out;
}

export function getAdminPasskeyCount(): number {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM webauthn_credentials').get() as { cnt: number };
  return row.cnt;
}

export function listAdminPasskeys(): AdminPasskeyInfo[] {
  const rows = db
    .prepare(
      'SELECT id, device_name, device_type, backed_up, created_at, last_used_at FROM webauthn_credentials ORDER BY created_at DESC'
    )
    .all() as Omit<WebAuthnCredentialRow, 'public_key' | 'counter' | 'transports_json'>[];

  return rows.map((r) => ({
    id: r.id,
    deviceName: r.device_name,
    deviceType: r.device_type,
    backedUp: r.backed_up === 1,
    createdAt: r.created_at,
    lastUsedAt: r.last_used_at,
  }));
}

export function getAdminPasskeyDescriptors(): { id: string; transports?: AuthenticatorTransport[] }[] {
  const rows = db
    .prepare('SELECT id, transports_json FROM webauthn_credentials')
    .all() as { id: string; transports_json: string }[];

  return rows.map((r) => {
    let transports: AuthenticatorTransport[] | undefined;
    try {
      const parsed = JSON.parse(r.transports_json);
      if (Array.isArray(parsed) && parsed.length > 0) {
        transports = parsed as AuthenticatorTransport[];
      }
    } catch {
      transports = undefined;
    }
    return { id: r.id, transports };
  });
}

export function getAdminPasskeyForVerification(credentialId: string): {
  id: string;
  publicKey: Uint8Array<ArrayBuffer>;
  counter: number;
  transports?: AuthenticatorTransport[];
} | null {
  const row = db
    .prepare('SELECT id, public_key, counter, transports_json FROM webauthn_credentials WHERE id = ?')
    .get(credentialId) as Pick<WebAuthnCredentialRow, 'id' | 'public_key' | 'counter' | 'transports_json'> | undefined;

  if (!row) return null;

  const rawBuf = Buffer.from(row.public_key, 'base64url');
  const ab = new ArrayBuffer(rawBuf.length);
  const publicKey = new Uint8Array(ab);
  publicKey.set(rawBuf);

  let transports: AuthenticatorTransport[] | undefined;
  try {
    const parsed = JSON.parse(row.transports_json);
    if (Array.isArray(parsed) && parsed.length > 0) {
      transports = parsed as AuthenticatorTransport[];
    }
  } catch {
    transports = undefined;
  }

  return {
    id: row.id,
    publicKey,
    counter: row.counter,
    transports,
  };
}

export function saveAdminPasskey(input: {
  id: string;
  publicKey: Uint8Array;
  counter: number;
  transports?: string[];
  deviceType: string;
  backedUp: boolean;
  deviceName: string;
}): void {
  const nowIso = new Date().toISOString();
  const cleanName = input.deviceName.trim().slice(0, 80) || 'Perangkat Biometrik';
  const publicKeyB64 = Buffer.from(input.publicKey).toString('base64url');
  const transportsJson = JSON.stringify(Array.isArray(input.transports) ? input.transports : []);

  db.prepare(
    `INSERT INTO webauthn_credentials
      (id, public_key, counter, transports_json, device_type, backed_up, device_name, created_at, last_used_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)
     ON CONFLICT(id) DO UPDATE SET
      public_key = excluded.public_key,
      counter = excluded.counter,
      transports_json = excluded.transports_json,
      device_type = excluded.device_type,
      backed_up = excluded.backed_up,
      device_name = excluded.device_name`
  ).run(
    input.id,
    publicKeyB64,
    input.counter,
    transportsJson,
    input.deviceType,
    input.backedUp ? 1 : 0,
    cleanName,
    nowIso
  );
}

export function updateAdminPasskeyUsage(id: string, newCounter: number, backedUp: boolean): void {
  const nowIso = new Date().toISOString();
  db.prepare(
    'UPDATE webauthn_credentials SET counter = ?, backed_up = ?, last_used_at = ? WHERE id = ?'
  ).run(newCounter, backedUp ? 1 : 0, nowIso, id);
}

export function deleteAdminPasskey(id: string): boolean {
  const res = db.prepare('DELETE FROM webauthn_credentials WHERE id = ?').run(id);
  return res.changes > 0;
}

export function createWebAuthnChallenge(input: {
  challenge: string;
  purpose: 'register' | 'authenticate';
  rpId: string;
  origin: string;
}): string {
  const now = Date.now();
  const expiresAt = now + 5 * 60 * 1000; // 5 minutes
  const challengeId = crypto.randomBytes(24).toString('base64url');
  db.prepare('DELETE FROM webauthn_challenges WHERE expires_at < ?').run(now);
  db.prepare(
    `INSERT INTO webauthn_challenges (challenge_id, challenge, purpose, rp_id, origin, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(challengeId, input.challenge, input.purpose, input.rpId, input.origin, expiresAt);
  return challengeId;
}

export function consumeWebAuthnChallenge(
  challengeId: string,
  purpose: 'register' | 'authenticate'
): { challenge: string; rpId: string; origin: string } | null {
  const tx = db.transaction((cid: string, p: 'register' | 'authenticate') => {
    const row = db
      .prepare(
        'SELECT challenge, purpose, rp_id, origin, expires_at FROM webauthn_challenges WHERE challenge_id = ?'
      )
      .get(cid) as
      | {
          challenge: string;
          purpose: string;
          rp_id: string;
          origin: string;
          expires_at: number;
        }
      | undefined;

    if (!row) return null;
    db.prepare('DELETE FROM webauthn_challenges WHERE challenge_id = ?').run(cid);
    if (row.purpose !== p || row.expires_at < Date.now()) {
      return null;
    }
    return { challenge: row.challenge, rpId: row.rp_id, origin: row.origin };
  });

  return tx(challengeId, purpose);
}


