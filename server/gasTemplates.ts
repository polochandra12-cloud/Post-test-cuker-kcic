import type { AdminQuestion, GasBundleFile } from '../src/types.ts';

export function buildGasBundle(questions: AdminQuestion[]): GasBundleFile[] {
  const serializedQuestions = JSON.stringify(
    questions.map((q) => ({
      orderIndex: q.orderIndex,
      section: q.section,
      category: q.category,
      subcategory: q.subcategory,
      question: q.question,
      optionA: q.options.A,
      optionB: q.options.B,
      optionC: q.options.C,
      optionD: q.options.D,
      correctAnswer: q.correctAnswer,
    })),
    null,
    2
  );

  const codeGs = `/**
 * POST TEST EMPLOYEE COMPETENCY & PSYCHOTEST SYSTEM
 * KAI Services & KCIC — Google Apps Script Backend (Code.gs)
 *
 * Fitur:
 * - Penyimpanan otomatis hasil ujian ke Google Spreadsheet (Kolom A-G persis sesuai standar)
 * - Penilaian di sisi server (kunci jawaban tidak pernah dikirim ke browser peserta)
 * - Sheet tambahan untuk Detail Pelaksanaan, Bank Soal, dan Pengaturan
 * - Webhook doPost() untuk sinkronisasi otomatis dari aplikasi web eksternal
 * - Proteksi LockService agar data antar peserta tidak pernah tertukar
 */

const SHEET_HASIL = 'Hasil Ujian';
const SHEET_DETAIL = 'Detail Pelaksanaan';
const SHEET_SOAL = 'Bank Soal';
const SHEET_PENGATURAN = 'Pengaturan';

function doGet(e) {
  const page = (e && e.parameter && e.parameter.page) ? String(e.parameter.page).toLowerCase() : 'index';
  if (page === 'admin') {
    return HtmlService.createTemplateFromFile('Admin')
      .evaluate()
      .setTitle('Admin Panel — Post Test KAI Services & KCIC')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Post Test Employee Competency & Psychotest — KAI Services & KCIC')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Webhook receiver (doPost) untuk integrasi otomatis dari Web App / Express Server.
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);

    if (payload.action === 'ping') {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: true, message: 'Koneksi Google Apps Script aktif dan siap mencatat data.' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    ensureSheetsExist_();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetHasil = ss.getSheetByName(SHEET_HASIL);
    const sheetDetail = ss.getSheetByName(SHEET_DETAIL);

    const nama = String(payload.nama || '').trim();
    const nipkwt = String(payload.nipkwt || '').trim();
    const divisi = String(payload.divisi || '').trim();
    const nilaiKomp = Number(payload.nilaiKompetensi || 0);
    const nilaiPsy = Number(payload.nilaiPsychotest || 0);
    const nilaiAkhir = Number(payload.nilaiAkhir || 0);
    const status = String(payload.statusKelulusan || (nilaiAkhir > 85 ? 'LULUS' : 'TIDAK LULUS'));
    const durationSeconds = Math.max(0, Math.round(Number(payload.durationSeconds || 0)));
    const durasiText = String(payload.durasiPengerjaan || formatDuration_(durationSeconds));

    if (!nama || !nipkwt || !divisi) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: 'Data identitas peserta tidak lengkap.' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    // SUSUNAN KOLOM A-G PERSIS SESUAI KETENTUAN + H-I DURASI UNTUK ANALITIK:
    // A: Nama | B: NIPKWT | C: Divisi | D: Nilai Kompetensi (%) | E: Nilai Psychotest (%) | F: Nilai Akhir Gabungan (%) | G: Status Kelulusan | H: Durasi (Detik) | I: Durasi Pengerjaan
    sheetHasil.appendRow([
      nama,
      nipkwt,
      divisi,
      nilaiKomp.toFixed(2),
      nilaiPsy.toFixed(2),
      nilaiAkhir.toFixed(2),
      status,
      durationSeconds,
      durasiText
    ]);

    // Sheet Tambahan: Detail Pelaksanaan
    const waktu = payload.submittedAt
      ? Utilities.formatDate(new Date(payload.submittedAt), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss')
      : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');

    sheetDetail.appendRow([
      waktu,
      nama,
      nipkwt,
      divisi,
      Number(payload.benarKompetensi || 0),
      Number(payload.benarPsychotest || 0),
      nilaiKomp.toFixed(2),
      nilaiPsy.toFixed(2),
      nilaiAkhir.toFixed(2),
      status,
      durationSeconds,
      durasiText,
      String(payload.detailJawaban || '-')
    ]);

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, message: 'Data berhasil dicatat ke Google Spreadsheet.' })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: err.message })
    ).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Jalankan fungsi setupDatabase() SEKALI di editor Apps Script untuk membuat seluruh sheet dan 60 bank soal.
 */
function setupDatabase() {
  ensureSheetsExist_(true);
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ADMIN_PASSWORD')) {
    // Segera ubah password admin melalui Project Settings -> Script Properties atau fungsi setAdminPassword('PasswordBaru')
    props.setProperty('ADMIN_PASSWORD', 'KAI_ADMIN_GANTI_SEGERA');
  }
  return 'Setup database berhasil. Silakan atur ADMIN_PASSWORD di Script Properties sebelum deployment.';
}

function setAdminPassword(newPassword) {
  if (!newPassword || String(newPassword).length < 6) {
    throw new Error('Password minimal 6 karakter.');
  }
  PropertiesService.getScriptProperties().setProperty('ADMIN_PASSWORD', String(newPassword));
  return 'Password admin berhasil diperbarui.';
}

function formatDuration_(seconds) {
  var safe = Math.max(0, Math.round(Number(seconds || 0)));
  var hrs = Math.floor(safe / 3600);
  var mins = Math.floor((safe % 3600) / 60);
  var secs = safe % 60;
  if (hrs > 0) return hrs + ' jam ' + mins + ' menit ' + secs + ' detik';
  if (mins > 0) return mins + ' menit ' + secs + ' detik';
  return secs + ' detik';
}

function ensureSheetsExist_(forceSeedQuestions) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let hasil = ss.getSheetByName(SHEET_HASIL);
  if (!hasil) {
    hasil = ss.insertSheet(SHEET_HASIL);
    hasil.appendRow([
      'Nama',
      'NIPKWT',
      'Divisi',
      'Nilai Kompetensi (%)',
      'Nilai Psychotest (%)',
      'Nilai Akhir Gabungan (%)',
      'Status Kelulusan',
      'Durasi (Detik)',
      'Durasi Pengerjaan'
    ]);
    hasil.getRange('A1:I1').setFontWeight('bold').setBackground('#0A224E').setFontColor('#FFFFFF');
    hasil.setFrozenRows(1);
  } else if (hasil.getLastColumn() < 9) {
    hasil.getRange('H1:I1').setValues([['Durasi (Detik)', 'Durasi Pengerjaan']])
      .setFontWeight('bold').setBackground('#0A224E').setFontColor('#FFFFFF');
  }

  let detail = ss.getSheetByName(SHEET_DETAIL);
  if (!detail) {
    detail = ss.insertSheet(SHEET_DETAIL);
    detail.appendRow([
      'Waktu Pelaksanaan',
      'Nama',
      'NIPKWT',
      'Divisi',
      'Jumlah Benar Kompetensi',
      'Jumlah Benar Psychotest',
      'Nilai Kompetensi (%)',
      'Nilai Psychotest (%)',
      'Nilai Akhir Gabungan (%)',
      'Status Kelulusan',
      'Durasi (Detik)',
      'Durasi Pengerjaan',
      'Detail Jawaban Peserta'
    ]);
    detail.getRange('A1:M1').setFontWeight('bold').setBackground('#0A224E').setFontColor('#FFFFFF');
    detail.setFrozenRows(1);
  }

  let pengaturan = ss.getSheetByName(SHEET_PENGATURAN);
  if (!pengaturan) {
    pengaturan = ss.insertSheet(SHEET_PENGATURAN);
    pengaturan.appendRow(['Parameter', 'Nilai']);
    pengaturan.appendRow(['EXAM_ACTIVE', 'TRUE']);
    pengaturan.getRange('A1:B1').setFontWeight('bold').setBackground('#0A224E').setFontColor('#FFFFFF');
  }

  let soal = ss.getSheetByName(SHEET_SOAL);
  if (!soal) {
    soal = ss.insertSheet(SHEET_SOAL);
    soal.appendRow([
      'ID',
      'Urutan',
      'Bagian',
      'Kategori',
      'Subkategori',
      'Pertanyaan',
      'Opsi A',
      'Opsi B',
      'Opsi C',
      'Opsi D',
      'Kunci Jawaban'
    ]);
    soal.getRange('A1:K1').setFontWeight('bold').setBackground('#0A224E').setFontColor('#FFFFFF');
    soal.setFrozenRows(1);
    forceSeedQuestions = true;
  }

  if (forceSeedQuestions && soal.getLastRow() <= 1) {
    const rows = DEFAULT_QUESTIONS_SEED.map(function (q, idx) {
      return [
        idx + 1,
        q.orderIndex,
        q.section,
        q.category,
        q.subcategory,
        q.question,
        q.optionA,
        q.optionB,
        q.optionC,
        q.optionD,
        q.correctAnswer
      ];
    });
    if (rows.length > 0) {
      soal.getRange(2, 1, rows.length, 11).setValues(rows);
    }
  }
}

// =========================================================================
// ENDPOINT PESERTA (TANPA KUNCI JAWABAN)
// =========================================================================

function getExamStatusAndQuestions() {
  ensureSheetsExist_(false);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const pengaturan = ss.getSheetByName(SHEET_PENGATURAN);
  const statusVal = String(pengaturan.getRange('B2').getValue() || 'TRUE').toUpperCase();
  const isExamActive = statusVal === 'TRUE';

  if (!isExamActive) {
    return { isExamActive: false, questions: [] };
  }

  const soalSheet = ss.getSheetByName(SHEET_SOAL);
  const lastRow = soalSheet.getLastRow();
  if (lastRow < 2) {
    return { isExamActive: true, questions: [] };
  }

  // Ambil hanya kolom A-J (kolom K adalah Kunci Jawaban, TIDAK PERNAH dikirim ke peserta)
  const values = soalSheet.getRange(2, 1, lastRow - 1, 10).getValues();
  const rawQuestions = values.map(function (row) {
    return {
      id: Number(row[0]),
      orderIndex: Number(row[1]),
      section: String(row[2]),
      category: String(row[3]),
      subcategory: String(row[4]),
      question: String(row[5]),
      options: {
        A: String(row[6]),
        B: String(row[7]),
        C: String(row[8]),
        D: String(row[9])
      }
    };
  });

  const kompetensi = shuffleArray_(rawQuestions.filter(function (q) { return q.section === 'Kompetensi'; }));
  const psychotest = shuffleArray_(rawQuestions.filter(function (q) { return q.section === 'Psychotest'; }));

  return { isExamActive: true, questions: kompetensi.concat(psychotest) };
}

function shuffleArray_(arr) {
  var copy = arr.slice();
  for (var i = copy.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function submitParticipantExam(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    ensureSheetsExist_(false);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const pengaturan = ss.getSheetByName(SHEET_PENGATURAN);
    if (String(pengaturan.getRange('B2').getValue()).toUpperCase() !== 'TRUE') {
      throw new Error('Ujian sedang dinonaktifkan oleh administrator.');
    }

    const nama = String(payload.nama || '').trim();
    const nipkwt = String(payload.nipkwt || '').trim();
    const divisi = String(payload.divisi || '').trim();
    const answers = payload.answers || {};

    if (!nama || !nipkwt || ['Regular', 'Salonisasi', 'Boggie'].indexOf(divisi) === -1) {
      throw new Error('Identitas peserta tidak valid.');
    }

    const soalSheet = ss.getSheetByName(SHEET_SOAL);
    const lastSoalRow = soalSheet.getLastRow();
    if (lastSoalRow < 2) {
      throw new Error('Bank soal masih kosong. Hubungi administrator.');
    }
    const values = soalSheet.getRange(2, 1, lastSoalRow - 1, 11).getValues();

    let totalKomp = 0;
    let benarKomp = 0;
    let totalPsy = 0;
    let benarPsy = 0;
    const detailArr = [];

    values.forEach(function (row) {
      const id = String(row[0]);
      const section = String(row[2]);
      const key = String(row[10]).trim().toUpperCase();
      const userAns = answers[id] ? String(answers[id]).trim().toUpperCase() : '-';
      const isCorrect = userAns === key;

      if (section === 'Kompetensi') {
        totalKomp++;
        if (isCorrect) benarKomp++;
      } else {
        totalPsy++;
        if (isCorrect) benarPsy++;
      }

      detailArr.push('Q' + row[1] + ':' + userAns + (isCorrect ? '(1)' : '(0)'));
    });

    const nilaiKomp = totalKomp > 0 ? Math.round((benarKomp / totalKomp) * 10000) / 100 : 0;
    const nilaiPsy = totalPsy > 0 ? Math.round((benarPsy / totalPsy) * 10000) / 100 : 0;
    const nilaiAkhir = Math.round(((nilaiKomp * (2 / 3)) + (nilaiPsy * (1 / 3))) * 100) / 100;
    const status = nilaiAkhir > 85 ? 'LULUS' : 'TIDAK LULUS';
    const durationSeconds = Math.max(0, Math.round(Number(payload.durationSeconds || 0)));
    const durasiText = formatDuration_(durationSeconds);

    const sheetHasil = ss.getSheetByName(SHEET_HASIL);
    sheetHasil.appendRow([
      nama,
      nipkwt,
      divisi,
      nilaiKomp.toFixed(2),
      nilaiPsy.toFixed(2),
      nilaiAkhir.toFixed(2),
      status,
      durationSeconds,
      durasiText
    ]);

    const sheetDetail = ss.getSheetByName(SHEET_DETAIL);
    const waktu = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
    sheetDetail.appendRow([
      waktu,
      nama,
      nipkwt,
      divisi,
      benarKomp,
      benarPsy,
      nilaiKomp.toFixed(2),
      nilaiPsy.toFixed(2),
      nilaiAkhir.toFixed(2),
      status,
      durationSeconds,
      durasiText,
      detailArr.join(' | ')
    ]);

    // Hanya mengembalikan ringkasan nilai akhir — TIDAK ADA kunci jawaban yang dikembalikan
    return {
      nama: nama,
      nipkwt: nipkwt,
      divisi: divisi,
      nilaiKompetensi: nilaiKomp,
      nilaiPsychotest: nilaiPsy,
      nilaiAkhir: nilaiAkhir,
      statusKelulusan: status,
      durationSeconds: durationSeconds,
      submittedAt: waktu
    };
  } finally {
    lock.releaseLock();
  }
}

// =========================================================================
// ENDPOINT ADMIN (TERPROTEKSI TOKEN SERVER)
// =========================================================================

function adminLogin(password) {
  const expected = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  if (!expected) {
    throw new Error('ADMIN_PASSWORD belum diatur di Script Properties.');
  }
  if (String(password) !== String(expected)) {
    throw new Error('Password admin salah.');
  }
  const token = Utilities.getUuid();
  CacheService.getScriptCache().put('ADMIN_TOKEN_' + token, 'VALID', 21600);
  return { token: token };
}

function assertAdmin_(token) {
  if (!token || CacheService.getScriptCache().get('ADMIN_TOKEN_' + token) !== 'VALID') {
    throw new Error('Sesi admin tidak valid atau sudah kedaluwarsa.');
  }
}

function getAdminDashboardData(token) {
  assertAdmin_(token);
  ensureSheetsExist_(false);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const detailSheet = ss.getSheetByName(SHEET_DETAIL);
  const pengaturan = ss.getSheetByName(SHEET_PENGATURAN);
  const soalSheet = ss.getSheetByName(SHEET_SOAL);

  const isExamActive = String(pengaturan.getRange('B2').getValue()).toUpperCase() === 'TRUE';

  const detailCols = Math.min(13, Math.max(11, detailSheet.getLastColumn()));
  const detailRows = detailSheet.getLastRow() > 1
    ? detailSheet.getRange(2, 1, detailSheet.getLastRow() - 1, detailCols).getValues()
    : [];

  const submissions = detailRows.map(function (r, idx) {
    const hasDurationCols = detailCols >= 13;
    return {
      rowIndex: idx + 2,
      waktu: String(r[0]),
      nama: String(r[1]),
      nipkwt: String(r[2]),
      divisi: String(r[3]),
      benarKompetensi: Number(r[4]),
      benarPsychotest: Number(r[5]),
      nilaiKompetensi: Number(r[6]),
      nilaiPsychotest: Number(r[7]),
      nilaiAkhir: Number(r[8]),
      statusKelulusan: String(r[9]),
      durationSeconds: hasDurationCols ? Number(r[10] || 0) : 0,
      durasiPengerjaan: hasDurationCols ? String(r[11] || '-') : '-',
      detailJawaban: String(hasDurationCols ? r[12] : r[10])
    };
  }).reverse();

  const soalRows = soalSheet.getLastRow() > 1
    ? soalSheet.getRange(2, 1, soalSheet.getLastRow() - 1, 11).getValues()
    : [];

  const questions = soalRows.map(function (r) {
    return {
      id: Number(r[0]),
      orderIndex: Number(r[1]),
      section: String(r[2]),
      category: String(r[3]),
      subcategory: String(r[4]),
      question: String(r[5]),
      optionA: String(r[6]),
      optionB: String(r[7]),
      optionC: String(r[8]),
      optionD: String(r[9]),
      correctAnswer: String(r[10])
    };
  });

  return {
    isExamActive: isExamActive,
    submissions: submissions,
    questions: questions
  };
}

function adminToggleExam(token, active) {
  assertAdmin_(token);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.getSheetByName(SHEET_PENGATURAN).getRange('B2').setValue(active ? 'TRUE' : 'FALSE');
  return { isExamActive: Boolean(active) };
}

function adminUpdateQuestion(token, q) {
  assertAdmin_(token);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_SOAL);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    throw new Error('Bank soal kosong.');
  }
  const rows = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = 0; i < rows.length; i++) {
    if (Number(rows[i][0]) === Number(q.id)) {
      sheet.getRange(i + 2, 3, 1, 9).setValues([[
        q.section,
        q.category,
        q.subcategory,
        q.question,
        q.optionA,
        q.optionB,
        q.optionC,
        q.optionD,
        q.correctAnswer
      ]]);
      return { ok: true };
    }
  }
  throw new Error('Soal tidak ditemukan.');
}

const DEFAULT_QUESTIONS_SEED = ${serializedQuestions};
`;

  const stylesHtml = `<style>
  :root {
    --navy: #0A224E;
    --blue: #1D4ED8;
    --bg: #F4F7FB;
    --border: #E2E8F0;
    --green: #16A34A;
    --red: #DC2626;
  }
  * { box-sizing: border-box; font-family: 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif; }
  body { margin: 0; background: var(--bg); color: #0F172A; }
  .topbar { background: var(--navy); color: #fff; padding: 16px 24px; display: flex; justify-content: space-between; align-items: center; }
  .container { max-width: 960px; margin: 24px auto; padding: 0 16px; }
  .card { background: #fff; border: 1px solid var(--border); border-radius: 12px; padding: 24px; box-shadow: 0 1px 3px rgba(15,23,42,0.06); }
  .btn { border: 0; border-radius: 8px; padding: 10px 18px; font-weight: 600; cursor: pointer; font-size: 14px; }
  .btn-primary { background: var(--blue); color: #fff; }
  .btn-secondary { background: #E2E8F0; color: #0F172A; }
  .btn-success { background: var(--green); color: #fff; }
  .input, select { width: 100%; padding: 10px 12px; border: 1px solid #CBD5E1; border-radius: 8px; font-size: 14px; margin-top: 6px; }
  .option-item { display: flex; gap: 12px; align-items: flex-start; padding: 14px; border: 1px solid var(--border); border-radius: 10px; margin-bottom: 10px; cursor: pointer; }
  .option-item.selected { border-color: var(--blue); background: #EFF6FF; }
  .q-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(40px, 1fr)); gap: 6px; margin-top: 12px; }
  .q-dot { padding: 8px 0; border-radius: 6px; border: 1px solid #CBD5E1; background: #fff; font-weight: 600; cursor: pointer; font-size: 12px; }
  .q-dot.answered { background: #DBEAFE; border-color: #3B82F6; color: #1E40AF; }
  .q-dot.active { outline: 2px solid var(--navy); }
  .progress-bar { height: 8px; background: #E2E8F0; border-radius: 999px; overflow: hidden; margin: 12px 0; }
  .progress-fill { height: 100%; background: var(--blue); transition: width 0.2s; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th { background: var(--navy); color: #fff; text-align: left; padding: 10px 12px; }
  td { padding: 10px 12px; border-bottom: 1px solid var(--border); }
</style>`;

  const indexHtml = `<!DOCTYPE html>
<html lang="id">
<head>
  <base target="_top">
  <meta charset="UTF-8">
  <title>Post Test Employee Competency & Psychotest System</title>
  <?!= include('Styles'); ?>
</head>
<body>
  <header class="topbar">
    <div>
      <div style="font-weight: 800; font-size: 16px;">POST TEST EMPLOYEE COMPETENCY &amp; PSYCHOTEST SYSTEM</div>
      <div style="font-size: 12px; opacity: 0.85;">KAI Services &amp; KCIC</div>
    </div>
    <div id="exam-timer-box" style="display:none; background:rgba(255,255,255,0.14); border:1px solid rgba(255,255,255,0.25); padding:6px 12px; border-radius:8px; font-size:13px; font-weight:700; font-variant-numeric:tabular-nums;">
      Waktu Ujian: <span id="exam-timer">00:00</span>
    </div>
  </header>

  <main class="container">
    <div id="view-loading" class="card">Memuat sistem ujian...</div>

    <div id="view-closed" class="card" style="display:none; text-align:center;">
      <h2 style="color:#DC2626;">Ujian Sedang Dinonaktifkan</h2>
      <p>Sesi Post Test saat ini belum dibuka oleh Administrator. Silakan hubungi pengawas ujian.</p>
    </div>

    <div id="view-identity" class="card" style="display:none;">
      <h2 style="margin-top:0; color:#0A224E;">Identitas Peserta Post Test</h2>
      <p style="color:#475569; font-size:14px;">Lengkapi data diri Anda sebelum memulai Ujian Kompetensi (40 soal) dan Psychotest (20 soal).</p>
      <div style="margin-bottom:14px;">
        <label><strong>Nama Lengkap</strong></label>
        <input id="inp-nama" class="input" type="text" placeholder="Masukkan nama lengkap" required>
      </div>
      <div style="margin-bottom:14px;">
        <label><strong>NIPKWT</strong></label>
        <input id="inp-nipkwt" class="input" type="text" placeholder="Masukkan nomor NIPKWT" required>
      </div>
      <div style="margin-bottom:20px;">
        <label><strong>Divisi</strong></label>
        <select id="inp-divisi">
          <option value="">-- Pilih Divisi --</option>
          <option value="Regular">Regular</option>
          <option value="Salonisasi">Salonisasi</option>
          <option value="Boggie">Boggie</option>
        </select>
      </div>
      <button class="btn btn-primary" onclick="startExam()">Mulai Ujian</button>
    </div>

    <div id="view-exam" style="display:none;">
      <div class="card" style="margin-bottom:16px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div>
            <strong id="section-title" style="color:#0A224E; font-size:16px;"></strong>
            <div id="category-subtitle" style="font-size:13px; color:#475569;"></div>
          </div>
          <div style="display:flex; gap:8px;">
            <button id="tab-kompetensi" class="btn btn-primary" onclick="switchSection('Kompetensi')">1. Ujian Kompetensi (40)</button>
            <button id="tab-psychotest" class="btn btn-secondary" onclick="switchSection('Psychotest')">2. Psychotest (20)</button>
          </div>
        </div>
        <div class="progress-bar"><div id="progress-fill" class="progress-fill" style="width:0%"></div></div>
        <div id="progress-text" style="font-size:12px; color:#475569;"></div>
      </div>

      <div class="card" style="margin-bottom:16px;">
        <div id="q-number" style="font-size:13px; font-weight:700; color:#1D4ED8; margin-bottom:8px;"></div>
        <div id="q-text" style="font-size:16px; font-weight:600; margin-bottom:18px; line-height:1.5;"></div>
        <div id="q-options"></div>
        <div style="display:flex; justify-content:space-between; margin-top:20px; gap:10px; flex-wrap:wrap;">
          <button id="btn-prev" class="btn btn-secondary" onclick="prevQuestion()">Sebelumnya</button>
          <div style="display:flex; gap:8px;">
            <button id="btn-next" class="btn btn-primary" onclick="nextQuestion()">Selanjutnya</button>
            <button id="btn-finish" class="btn btn-success" onclick="confirmSubmit()">Selesaikan Ujian</button>
          </div>
        </div>
      </div>

    </div>

    <div id="view-result" class="card" style="display:none; text-align:center;">
      <h2 style="color:#0A224E; margin-top:0;">Hasil Akhir Post Test</h2>
      <p id="res-identity" style="color:#475569;"></p>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:12px; margin:20px 0;">
        <div class="card"><div style="font-size:12px; color:#64748B;">Nilai Kompetensi (2/3)</div><div id="res-komp" style="font-size:24px; font-weight:800; color:#1D4ED8;"></div></div>
        <div class="card"><div style="font-size:12px; color:#64748B;">Nilai Psychotest (1/3)</div><div id="res-psy" style="font-size:24px; font-weight:800; color:#1D4ED8;"></div></div>
        <div class="card"><div style="font-size:12px; color:#64748B;">Nilai Akhir Gabungan</div><div id="res-akhir" style="font-size:24px; font-weight:800; color:#0A224E;"></div></div>
      </div>
      <div id="res-status" style="font-size:20px; font-weight:800; padding:12px; border-radius:8px;"></div>
    </div>
  </main>
  <?!= include('Scripts'); ?>
</body>
</html>`;

  const scriptsHtml = `<script>
  var allQuestions = [];
  var questionOrder = [];
  var currentSection = 'Kompetensi';
  var currentIndex = 0;
  var answers = {};
  var participant = { nama: '', nipkwt: '', divisi: '' };
  var examStartedAt = 0;
  var timerInterval = null;

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTimerClock(secs) {
    var safe = Math.max(0, Math.floor(secs));
    var h = Math.floor(safe / 3600);
    var m = Math.floor((safe % 3600) / 60);
    var s = safe % 60;
    var mm = m < 10 ? '0' + m : '' + m;
    var ss = s < 10 ? '0' + s : '' + s;
    if (h > 0) {
      var hh = h < 10 ? '0' + h : '' + h;
      return hh + ':' + mm + ':' + ss;
    }
    return mm + ':' + ss;
  }

  function startHeaderTimer() {
    document.getElementById('exam-timer-box').style.display = 'block';
    if (timerInterval) clearInterval(timerInterval);
    var updateClock = function() {
      var elapsed = Math.max(0, Math.floor((Date.now() - examStartedAt) / 1000));
      document.getElementById('exam-timer').textContent = formatTimerClock(elapsed);
    };
    updateClock();
    timerInterval = setInterval(updateClock, 1000);
  }

  var isSubmittingGas = false;

  window.onload = function() {
    google.script.run
      .withSuccessHandler(function(res) {
        document.getElementById('view-loading').style.display = 'none';
        if (!res || !res.isExamActive) {
          document.getElementById('view-closed').style.display = 'block';
          return;
        }
        allQuestions = res.questions || [];
        document.getElementById('view-identity').style.display = 'block';
      })
      .withFailureHandler(function(err) {
        document.getElementById('view-loading').innerHTML =
          '<strong style="color:#DC2626;">Gagal memuat soal ujian.</strong><p style="font-size:13px;color:#475569;margin-top:8px;">' +
          escHtml(err && err.message ? err.message : 'Silakan muat ulang halaman.') +
          '</p>';
      })
      .getExamStatusAndQuestions();
  };

  function applySavedQuestionOrderGas(fetched, savedOrder) {
    if (!Array.isArray(savedOrder) || savedOrder.length === 0) return fetched;
    var byId = {};
    for (var i = 0; i < fetched.length; i++) byId[String(fetched[i].id)] = fetched[i];
    var used = {};
    var komp = [];
    var psy = [];
    for (var j = 0; j < savedOrder.length; j++) {
      var k = String(savedOrder[j]);
      if (used[k] || !byId[k]) continue;
      used[k] = true;
      if (byId[k].section === 'Kompetensi') komp.push(byId[k]);
      else psy.push(byId[k]);
    }
    for (var m = 0; m < fetched.length; m++) {
      var fk = String(fetched[m].id);
      if (used[fk]) continue;
      if (fetched[m].section === 'Kompetensi') komp.push(fetched[m]);
      else psy.push(fetched[m]);
    }
    return komp.concat(psy);
  }

  function startExam() {
    var nama = document.getElementById('inp-nama').value.trim();
    var nipkwt = document.getElementById('inp-nipkwt').value.trim();
    var divisi = document.getElementById('inp-divisi').value;
    if (!nama || !nipkwt || !divisi) {
      alert('Harap lengkapi Nama, NIPKWT, dan Divisi terlebih dahulu.');
      return;
    }
    participant = { nama: nama, nipkwt: nipkwt, divisi: divisi };
    examStartedAt = Date.now();
    var savedOrder = null;
    var saved = localStorage.getItem('kai_posttest_' + nipkwt);
    if (saved) {
      try {
        var parsed = JSON.parse(saved);
        if (parsed && parsed.answers) {
          answers = parsed.answers;
          if (parsed.startedAt) examStartedAt = Number(parsed.startedAt) || examStartedAt;
          if (Array.isArray(parsed.questionOrder)) savedOrder = parsed.questionOrder;
        } else {
          answers = parsed || {};
        }
      } catch(e) {}
    }
    allQuestions = applySavedQuestionOrderGas(allQuestions, savedOrder);
    questionOrder = allQuestions.map(function(q) { return q.id; });
    localStorage.setItem('kai_posttest_' + nipkwt, JSON.stringify({ answers: answers, startedAt: examStartedAt, questionOrder: questionOrder }));
    document.getElementById('view-identity').style.display = 'none';
    document.getElementById('view-exam').style.display = 'block';
    startHeaderTimer();
    renderQuestion();
  }

  function sectionQuestions() {
    return allQuestions.filter(function(q) { return q.section === currentSection; });
  }

  function switchSection(sec) {
    currentSection = sec;
    currentIndex = 0;
    document.getElementById('tab-kompetensi').className = 'btn ' + (sec === 'Kompetensi' ? 'btn-primary' : 'btn-secondary');
    document.getElementById('tab-psychotest').className = 'btn ' + (sec === 'Psychotest' ? 'btn-primary' : 'btn-secondary');
    renderQuestion();
  }

  function renderQuestion() {
    var list = sectionQuestions();
    if (!list.length) return;
    var q = list[currentIndex];
    document.getElementById('section-title').textContent = currentSection === 'Kompetensi' ? 'UJIAN KOMPETENSI (40 SOAL)' : 'PSYCHOTEST (20 SOAL)';
    document.getElementById('category-subtitle').textContent = q.category + ' — ' + q.subcategory;
    var selectedKey = answers[String(q.id)];
    document.getElementById('q-number').textContent = 'Soal ' + (currentIndex + 1) + ' dari ' + list.length + (selectedKey ? ' · Sudah dijawab (' + selectedKey + ')' : ' · Belum dijawab');
    document.getElementById('q-text').textContent = q.question;

    var optsHtml = '';
    ['A', 'B', 'C', 'D'].forEach(function(key) {
      var selected = selectedKey === key;
      optsHtml += '<div class="option-item ' + (selected ? 'selected' : '') + '" onclick="selectOption(' + q.id + ', \\'' + key + '\\')">' +
        '<strong>' + key + '.</strong> <span>' + escHtml(q.options[key]) + '</span></div>';
    });
    document.getElementById('q-options').innerHTML = optsHtml;

    var totalAnswered = Object.keys(answers).length;
    var pct = Math.round((totalAnswered / allQuestions.length) * 100);
    document.getElementById('progress-fill').style.width = pct + '%';
    document.getElementById('progress-text').textContent = totalAnswered + ' dari ' + allQuestions.length + ' soal terjawab (' + pct + '%) · Belum dijawab: ' + Math.max(0, allQuestions.length - totalAnswered) + ' soal';

    var canPrev = currentIndex > 0 || (currentSection === 'Psychotest' && allQuestions.some(function(item) { return item.section === 'Kompetensi'; }));
    document.getElementById('btn-prev').disabled = !canPrev;
    document.getElementById('btn-next').style.display = currentIndex < list.length - 1 ? 'inline-block' : 'none';
  }

  function selectOption(qId, choice) {
    answers[String(qId)] = choice;
    localStorage.setItem('kai_posttest_' + participant.nipkwt, JSON.stringify({ answers: answers, startedAt: examStartedAt, questionOrder: questionOrder }));
    renderQuestion();
  }

  function prevQuestion() {
    if (currentIndex > 0) {
      currentIndex--;
      renderQuestion();
    } else if (currentSection === 'Psychotest') {
      var kompList = allQuestions.filter(function(item) { return item.section === 'Kompetensi'; });
      if (kompList.length > 0) {
        currentSection = 'Kompetensi';
        currentIndex = kompList.length - 1;
        document.getElementById('tab-kompetensi').className = 'btn btn-primary';
        document.getElementById('tab-psychotest').className = 'btn btn-secondary';
        renderQuestion();
      }
    }
  }
  function nextQuestion() { var l = sectionQuestions(); if (currentIndex < l.length - 1) { currentIndex++; renderQuestion(); } }

  function confirmSubmit() {
    if (isSubmittingGas) return;
    var totalAnswered = Object.keys(answers).length;
    if (!confirm('Anda telah menjawab ' + totalAnswered + ' dari ' + allQuestions.length + ' soal. Setelah dikirim, jawaban tidak dapat diubah. Kirim sekarang?')) return;
    isSubmittingGas = true;
    var finishBtn = document.getElementById('btn-finish');
    if (finishBtn) finishBtn.disabled = true;
    var durationSeconds = Math.max(1, Math.round((Date.now() - examStartedAt) / 1000));
    google.script.run.withSuccessHandler(function(res) {
      isSubmittingGas = false;
      if (finishBtn) finishBtn.disabled = false;
      if (timerInterval) clearInterval(timerInterval);
      document.getElementById('exam-timer-box').style.display = 'none';
      localStorage.removeItem('kai_posttest_' + participant.nipkwt);
      document.getElementById('view-exam').style.display = 'none';
      document.getElementById('view-result').style.display = 'block';
      document.getElementById('res-identity').textContent = res.nama + ' (' + res.nipkwt + ') — Divisi ' + res.divisi + ' · Durasi ' + formatTimerClock(res.durationSeconds || durationSeconds);
      document.getElementById('res-komp').textContent = res.nilaiKompetensi.toFixed(2) + '%';
      document.getElementById('res-psy').textContent = res.nilaiPsychotest.toFixed(2) + '%';
      document.getElementById('res-akhir').textContent = res.nilaiAkhir.toFixed(2) + '%';
      var st = document.getElementById('res-status');
      st.textContent = res.statusKelulusan;
      st.style.background = res.statusKelulusan === 'LULUS' ? '#DCFCE7' : '#FEE2E2';
      st.style.color = res.statusKelulusan === 'LULUS' ? '#16A34A' : '#DC2626';
    }).withFailureHandler(function(err) {
      isSubmittingGas = false;
      if (finishBtn) finishBtn.disabled = false;
      alert('Gagal mengirim: ' + (err && err.message ? err.message : 'Kesalahan server.'));
    }).submitParticipantExam({
      nama: participant.nama,
      nipkwt: participant.nipkwt,
      divisi: participant.divisi,
      answers: answers,
      durationSeconds: durationSeconds
    });
  }
</script>`;

  const adminHtml = `<!DOCTYPE html>
<html lang="id">
<head>
  <base target="_top">
  <meta charset="UTF-8">
  <title>Admin Panel — Post Test KAI Services & KCIC</title>
  <?!= include('Styles'); ?>
</head>
<body>
  <header class="topbar">
    <div>
      <div style="font-weight:800; font-size:16px;">ADMIN PANEL — POST TEST EMPLOYEE COMPETENCY &amp; PSYCHOTEST</div>
      <div style="font-size:12px; opacity:0.85;">KAI Services &amp; KCIC</div>
    </div>
    <button id="btn-logout" class="btn btn-secondary" style="display:none;" onclick="logoutAdmin()">Logout</button>
  </header>

  <main class="container" style="max-width:1200px;">
    <div id="admin-login" class="card" style="max-width:420px; margin:48px auto;">
      <h2 style="margin-top:0; color:#0A224E;">Login Administrator</h2>
      <p style="font-size:13px; color:#475569;">Masukkan password admin yang tersimpan di Script Properties.</p>
      <input id="admin-pass" class="input" type="password" placeholder="Password Admin" onkeydown="if(event.key==='Enter')loginAdmin()">
      <button class="btn btn-primary" style="width:100%; margin-top:14px;" onclick="loginAdmin()">Masuk Dashboard</button>
    </div>

    <div id="admin-dashboard" style="display:none;">
      <div class="card" style="margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
        <div>
          <strong>Status Ujian:</strong> <span id="exam-status-text"></span>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-primary" onclick="toggleExam()">Aktifkan / Nonaktifkan Ujian</button>
          <button class="btn btn-success" onclick="downloadCsv()">Unduh CSV</button>
        </div>
      </div>

      <div id="kpi-row" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px,1fr)); gap:12px; margin-bottom:16px;"></div>

      <div class="card" style="margin-bottom:16px; overflow-x:auto;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; gap:8px; flex-wrap:wrap;">
          <h3 style="margin:0;">Hasil Ujian Peserta</h3>
          <div style="display:flex; gap:8px;">
            <input id="search-input" class="input" style="margin:0; width:220px;" placeholder="Cari nama / NIPKWT..." oninput="renderTable()">
            <select id="divisi-filter" style="margin:0; width:160px;" onchange="renderTable()">
              <option value="Semua">Semua Divisi</option>
              <option value="Regular">Regular</option>
              <option value="Salonisasi">Salonisasi</option>
              <option value="Boggie">Boggie</option>
            </select>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Waktu</th><th>Nama</th><th>NIPKWT</th><th>Divisi</th>
              <th>Kompetensi</th><th>Psychotest</th><th>Nilai Akhir</th><th>Durasi</th><th>Status</th>
            </tr>
          </thead>
          <tbody id="submissions-body"></tbody>
        </table>
      </div>
    </div>
  </main>

  <script>
    var adminToken = '';
    var dashData = { isExamActive: true, submissions: [], questions: [] };

    function loginAdmin() {
      var pass = document.getElementById('admin-pass').value;
      google.script.run.withSuccessHandler(function(res) {
        adminToken = res.token;
        document.getElementById('admin-login').style.display = 'none';
        document.getElementById('admin-dashboard').style.display = 'block';
        document.getElementById('btn-logout').style.display = 'inline-block';
        loadDashboard();
      }).withFailureHandler(function(err) {
        alert(err.message);
      }).adminLogin(pass);
    }

    function logoutAdmin() {
      adminToken = '';
      location.reload();
    }

    function loadDashboard() {
      google.script.run
        .withSuccessHandler(function(data) {
          dashData = data;
          document.getElementById('exam-status-text').textContent = data.isExamActive ? 'AKTIF' : 'NONAKTIF';
          renderKpis();
          renderTable();
        })
        .withFailureHandler(function(err) {
          alert(err && err.message ? err.message : 'Sesi admin berakhir. Silakan login kembali.');
          logoutAdmin();
        })
        .getAdminDashboardData(adminToken);
    }

    function toggleExam() {
      google.script.run
        .withSuccessHandler(function() { loadDashboard(); })
        .withFailureHandler(function(err) {
          alert(err && err.message ? err.message : 'Gagal mengubah status ujian.');
        })
        .adminToggleExam(adminToken, !dashData.isExamActive);
    }

    function renderKpis() {
      var subs = dashData.submissions;
      var total = subs.length;
      var lulus = subs.filter(function(s) { return s.statusKelulusan === 'LULUS'; }).length;
      var tidak = total - lulus;
      var avg = total ? (subs.reduce(function(a,b){ return a + b.nilaiAkhir; }, 0) / total).toFixed(2) : '0.00';
      document.getElementById('kpi-row').innerHTML =
        '<div class="card"><div>Total Peserta</div><strong style="font-size:24px;">' + total + '</strong></div>' +
        '<div class="card"><div style="color:#16A34A;">Lulus</div><strong style="font-size:24px;color:#16A34A;">' + lulus + '</strong></div>' +
        '<div class="card"><div style="color:#DC2626;">Tidak Lulus</div><strong style="font-size:24px;color:#DC2626;">' + tidak + '</strong></div>' +
        '<div class="card"><div style="color:#1D4ED8;">Rata-rata Akhir</div><strong style="font-size:24px;color:#1D4ED8;">' + avg + '%</strong></div>';
    }

    function escHtmlAdmin(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function csvCell(val) {
      return '"' + String(val == null ? '' : val).replace(/"/g, '""') + '"';
    }

    function renderTable() {
      var q = document.getElementById('search-input').value.toLowerCase();
      var div = document.getElementById('divisi-filter').value;
      var rows = dashData.submissions.filter(function(s) {
        var matchDiv = div === 'Semua' || s.divisi === div;
        var matchQ = !q || s.nama.toLowerCase().indexOf(q) !== -1 || s.nipkwt.toLowerCase().indexOf(q) !== -1;
        return matchDiv && matchQ;
      });
      var html = '';
      rows.forEach(function(s) {
        var color = s.statusKelulusan === 'LULUS' ? '#16A34A' : '#DC2626';
        html += '<tr><td>' + escHtmlAdmin(s.waktu) + '</td><td>' + escHtmlAdmin(s.nama) + '</td><td>' + escHtmlAdmin(s.nipkwt) + '</td><td>' + escHtmlAdmin(s.divisi) +
          '</td><td>' + s.nilaiKompetensi.toFixed(2) + '%</td><td>' + s.nilaiPsychotest.toFixed(2) + '%</td><td><strong>' +
          s.nilaiAkhir.toFixed(2) + '%</strong></td><td>' + escHtmlAdmin(s.durasiPengerjaan || '-') + '</td><td style="color:' + color + ';font-weight:700;">' + escHtmlAdmin(s.statusKelulusan) + '</td></tr>';
      });
      document.getElementById('submissions-body').innerHTML = html || '<tr><td colspan="9">Belum ada data.</td></tr>';
    }

    function downloadCsv() {
      var lines = ['Nama,NIPKWT,Divisi,Nilai Kompetensi (%),Nilai Psychotest (%),Nilai Akhir Gabungan (%),Status Kelulusan,Durasi (Detik)'];
      dashData.submissions.forEach(function(s) {
        lines.push([
          csvCell(s.nama),
          csvCell(s.nipkwt),
          csvCell(s.divisi),
          csvCell(s.nilaiKompetensi.toFixed(2)),
          csvCell(s.nilaiPsychotest.toFixed(2)),
          csvCell(s.nilaiAkhir.toFixed(2)),
          csvCell(s.statusKelulusan),
          csvCell(Number(s.durationSeconds || 0))
        ].join(','));
      });
      var blob = new Blob([lines.join('\\n')], { type: 'text/csv;charset=utf-8;' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'hasil_posttest_kai_kcic.csv';
      a.click();
    }
  </script>
</body>
</html>`;

  const guideMd = `# Panduan Instalasi & Deployment Google Apps Script Web App
## Post Test Employee Competency & Psychotest System (KAI Services & KCIC)

### Tahap 1 — Membuat Google Spreadsheet Database
1. Buka Google Drive dan buat **Google Spreadsheet** baru, beri nama: \`Database Post Test KAI Services & KCIC\`.
2. Klik menu **Extensions (Ekstensi) -> Apps Script**.

### Tahap 2 — Memasukkan Kode Google Apps Script
1. Di editor Apps Script, buka file \`Code.gs\`, hapus seluruh isi bawaan, lalu tempelkan seluruh isi file **Code.gs** yang diunduh dari dashboard ini.
2. Buat file HTML baru dengan ikon **+** -> **HTML**, beri nama persis:
   - \`Index\` (tempelkan isi **Index.html**)
   - \`Admin\` (tempelkan isi **Admin.html**)
   - \`Styles\` (tempelkan isi **Styles.html**)
   - \`Scripts\` (tempelkan isi **Scripts.html**)
3. Simpan semua file (\`Ctrl + S\`).

### Tahap 3 — Inisialisasi Sheet & Password Admin
1. Pada toolbar editor Apps Script, pilih fungsi **\`setupDatabase\`**, lalu klik **Run (Jalankan)**.
2. Berikan izin akses (Review Permissions -> Advanced -> Allow).
3. Sheet \`Hasil Ujian\` (kolom A–G persis sesuai standar), \`Detail Pelaksanaan\`, \`Bank Soal\` (60 soal beserta kunci), dan \`Pengaturan\` akan terbuat otomatis.
4. Buka menu **Project Settings (Pengaturan Proyek)** -> bagian **Script Properties**, ubah nilai property \`ADMIN_PASSWORD\` menjadi password rahasia pilihan Anda.

### Tahap 4 — Deployment Menjadi Web App
1. Klik tombol **Deploy -> New deployment**.
2. Pilih tipe **Web app**.
3. Atur konfigurasi:
   - **Execute as**: \`Me\` (agar penyimpanan ke Spreadsheet berjalan atas otoritas pembuat, bukan peserta).
   - **Who has access**: \`Anyone\` (agar seluruh peserta dapat membuka link ujian tanpa login Google Admin).
4. Klik **Deploy**, lalu salin **Web App URL** (\`https://script.google.com/macros/s/.../exec\`).
   - Link Peserta: \`<WEB_APP_URL>\`
   - Link Admin: \`<WEB_APP_URL>?page=admin\`

### Tahap 5 — Hubungkan ke Aplikasi Web Real-Time Ini (Opsional / Sinkronisasi Otomatis)
1. Masuk ke halaman **Pengaturan** atau **Google Sheets & GAS** pada Dashboard Admin aplikasi web ini.
2. Tempelkan **Web App URL** di kolom **Google Apps Script Web App URL**, lalu klik **Simpan & Test Koneksi**.
3. Setiap kali peserta menyelesaikan ujian di aplikasi web ini, hasil otomatis masuk ke Google Spreadsheet secara real-time!
`;

  return [
    {
      filename: 'Code.gs',
      language: 'javascript',
      description: 'Backend Google Apps Script lengkap: penilaian server-side, LockService, doGet/doPost webhook, dan 60 soal.',
      content: codeGs,
    },
    {
      filename: 'Index.html',
      language: 'html',
      description: 'Halaman Ujian Peserta standalone untuk Google Apps Script Web App (tanpa kunci jawaban).',
      content: indexHtml,
    },
    {
      filename: 'Admin.html',
      language: 'html',
      description: 'Halaman Dashboard Admin untuk Google Apps Script Web App (?page=admin).',
      content: adminHtml,
    },
    {
      filename: 'Styles.html',
      language: 'html',
      description: 'Stylesheet terpisah untuk include CSS pada Google Apps Script Web App.',
      content: stylesHtml,
    },
    {
      filename: 'Scripts.html',
      language: 'html',
      description: 'Logika JavaScript frontend untuk halaman peserta Google Apps Script Web App.',
      content: scriptsHtml,
    },
    {
      filename: 'PANDUAN_INSTALASI.md',
      language: 'markdown',
      description: 'Panduan lengkap instalasi, konfigurasi Spreadsheet, dan deployment Web App.',
      content: guideMd,
    },
  ];
}
