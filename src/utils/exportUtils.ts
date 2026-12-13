import type { DashboardAnalytics, SubmissionDetail, SubmissionSummary } from '../types.ts';

function formatTimestamp(iso: string): string {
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

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs} detik`;
  return `${mins} menit ${secs} detik`;
}

function sanitizeFilenamePart(value: string): string {
  return (
    value
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'Peserta'
  );
}

export async function exportToExcel(submissions: SubmissionSummary[], filenamePrefix = 'Hasil_PostTest_KAI_KCIC'): Promise<void> {
  const xlsxMod = await import('xlsx');
  const xlsxWithDefault = xlsxMod as unknown as { default?: typeof xlsxMod };
  const XLSX = xlsxMod.utils ? xlsxMod : (xlsxWithDefault.default ?? xlsxMod);
  // Sheet 1: Columns A-G matching Google Spreadsheet requirement + H-I Duration for analytics
  const sheet1Data = submissions.map((s) => ({
    Nama: s.nama,
    NIPKWT: s.nipkwt,
    Divisi: s.divisi,
    'Nilai Kompetensi (%)': Number(s.nilaiKompetensi.toFixed(2)),
    'Nilai Psychotest (%)': Number(s.nilaiPsychotest.toFixed(2)),
    'Nilai Akhir Gabungan (%)': Number(s.nilaiAkhir.toFixed(2)),
    'Status Kelulusan': s.statusKelulusan,
    'Durasi (Detik)': s.durationSeconds,
    'Durasi Pengerjaan': formatDuration(s.durationSeconds),
  }));

  // Sheet 2: Execution details
  const sheet2Data = submissions.map((s) => ({
    'Waktu Pelaksanaan': formatTimestamp(s.submittedAt),
    Nama: s.nama,
    NIPKWT: s.nipkwt,
    Divisi: s.divisi,
    'Benar Kompetensi': s.benarKompetensi,
    'Total Soal Kompetensi': s.totalKompetensi,
    'Benar Psychotest': s.benarPsychotest,
    'Total Soal Psychotest': s.totalPsychotest,
    'Durasi Pengerjaan (Detik)': s.durationSeconds,
    'Nilai Akhir (%)': Number(s.nilaiAkhir.toFixed(2)),
    'Status Kelulusan': s.statusKelulusan,
  }));

  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.json_to_sheet(sheet1Data);
  const ws2 = XLSX.utils.json_to_sheet(sheet2Data);

  ws1['!cols'] = [
    { wch: 26 },
    { wch: 16 },
    { wch: 14 },
    { wch: 22 },
    { wch: 22 },
    { wch: 25 },
    { wch: 18 },
    { wch: 16 },
    { wch: 22 },
  ];
  ws2['!cols'] = [
    { wch: 20 },
    { wch: 24 },
    { wch: 16 },
    { wch: 14 },
    { wch: 18 },
    { wch: 20 },
    { wch: 18 },
    { wch: 20 },
    { wch: 22 },
    { wch: 16 },
    { wch: 18 },
  ];

  XLSX.utils.book_append_sheet(wb, ws1, 'Hasil Ujian');
  XLSX.utils.book_append_sheet(wb, ws2, 'Detail Pelaksanaan');

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `${filenamePrefix}_${dateTag}.xlsx`);
}

export function exportToCsv(submissions: SubmissionSummary[], filenamePrefix = 'Hasil_PostTest_KAI_KCIC'): void {
  const headers = [
    'Nama',
    'NIPKWT',
    'Divisi',
    'Nilai Kompetensi (%)',
    'Nilai Psychotest (%)',
    'Nilai Akhir Gabungan (%)',
    'Status Kelulusan',
    'Durasi (Detik)',
    'Durasi Pengerjaan',
    'Waktu Pelaksanaan',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = submissions.map((s) =>
    [
      escapeCsv(s.nama),
      escapeCsv(s.nipkwt),
      escapeCsv(s.divisi),
      s.nilaiKompetensi.toFixed(2),
      s.nilaiPsychotest.toFixed(2),
      s.nilaiAkhir.toFixed(2),
      escapeCsv(s.statusKelulusan),
      s.durationSeconds,
      escapeCsv(formatDuration(s.durationSeconds)),
      escapeCsv(formatTimestamp(s.submittedAt)),
    ].join(',')
  );

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `${filenamePrefix}_${dateTag}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportToPdf(
  submissions: SubmissionSummary[],
  analytics?: DashboardAnalytics,
  filenamePrefix = 'Laporan_PostTest_KAI_KCIC'
): Promise<void> {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  // Header Banner
  doc.setFillColor(10, 34, 78);
  doc.rect(0, 0, 297, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('CUKER EMU TA.2026 — POST TEST COMPETENCY & PSYCHOTEST', 14, 11);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('KAI Services & KCIC — Laporan Resmi Hasil Evaluasi Karyawan', 14, 18);
  doc.text(`Dicetak: ${new Date().toLocaleString('id-ID')}`, 283, 18, { align: 'right' });

  // Summary block
  doc.setTextColor(15, 23, 42);
  let startY = 34;
  if (analytics) {
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    const summaryText = `Total Peserta: ${analytics.totalPeserta}   |   Lulus: ${analytics.pesertaLulus} (${analytics.persentaseKelulusan}%)   |   Tidak Lulus: ${analytics.pesertaTidakLulus}   |   Rata-rata Kompetensi: ${analytics.rataRataKompetensi}%   |   Rata-rata Psychotest: ${analytics.rataRataPsychotest}%   |   Rata-rata Akhir: ${analytics.rataRataAkhir}%`;
    const wrappedSummary = doc.splitTextToSize(summaryText, 269) as string[];
    doc.text(wrappedSummary, 14, startY);
    startY += wrappedSummary.length * 4.8 + 2;
  }

  autoTable(doc, {
    startY,
    head: [
      [
        'No',
        'Nama',
        'NIPKWT',
        'Divisi',
        'Kompetensi (2/3)',
        'Psychotest (1/3)',
        'Nilai Akhir',
        'Durasi',
        'Status Kelulusan',
        'Waktu Ujian',
      ],
    ],
    body: submissions.map((s, idx) => [
      idx + 1,
      s.nama,
      s.nipkwt,
      s.divisi,
      `${s.nilaiKompetensi.toFixed(2)}%`,
      `${s.nilaiPsychotest.toFixed(2)}%`,
      `${s.nilaiAkhir.toFixed(2)}%`,
      formatDuration(s.durationSeconds),
      s.statusKelulusan,
      formatTimestamp(s.submittedAt),
    ]),
    styles: {
      fontSize: 8.5,
      cellPadding: 3,
    },
    headStyles: {
      fillColor: [10, 34, 78],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 8) {
        const val = String(data.cell.raw);
        if (val === 'LULUS') {
          data.cell.styles.textColor = [22, 163, 74];
          data.cell.styles.fontStyle = 'bold';
        } else {
          data.cell.styles.textColor = [220, 38, 38];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  const dateTag = new Date().toISOString().slice(0, 10);
  doc.save(`${filenamePrefix}_${dateTag}.pdf`);
}

export async function exportParticipantPdf(detail: SubmissionDetail): Promise<void> {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2; // 182mm

  // Corporate Navy Header Banner
  doc.setFillColor(10, 34, 78);
  doc.rect(0, 0, pageWidth, 27, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.text('CUKER EMU TA.2026 — POST TEST COMPETENCY & PSYCHOTEST', margin, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('KAI Services & KCIC — Ringkasan Hasil Evaluasi Peserta', margin, 18);
  doc.setFontSize(8);
  doc.text(`Dicetak: ${new Date().toLocaleString('id-ID')}`, pageWidth - margin, 18, {
    align: 'right',
  });

  // Section 1: Identitas Peserta
  let cursorY = 34;
  doc.setTextColor(10, 34, 78);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('IDENTITAS PESERTA', margin, cursorY);

  cursorY += 3;
  const colLeftX = margin + 4;
  const colRightX = margin + contentWidth / 2 + 4;
  const lineHeight = 4.2;

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  const identityRows: {
    leftLabel: string;
    leftLines: string[];
    rightLabel: string;
    rightLines: string[];
  }[] = [
    {
      leftLabel: 'Nama Lengkap',
      leftLines: doc.splitTextToSize(`: ${detail.nama}`, 56) as string[],
      rightLabel: 'Waktu Pelaksanaan',
      rightLines: doc.splitTextToSize(`: ${formatTimestamp(detail.submittedAt)}`, 52) as string[],
    },
    {
      leftLabel: 'NIPKWT',
      leftLines: doc.splitTextToSize(`: ${detail.nipkwt}`, 56) as string[],
      rightLabel: 'Durasi Pengerjaan',
      rightLines: doc.splitTextToSize(`: ${formatDuration(detail.durationSeconds)}`, 52) as string[],
    },
    {
      leftLabel: 'Divisi',
      leftLines: doc.splitTextToSize(`: ${detail.divisi}`, 56) as string[],
      rightLabel: 'ID Evaluasi',
      rightLines: doc.splitTextToSize(`: #${detail.id}`, 52) as string[],
    },
  ];

  const rowHeights = identityRows.map(
    (r) => Math.max(1, r.leftLines.length, r.rightLines.length) * lineHeight + 2.6
  );
  const boxHeight = Math.max(24, 4 + rowHeights.reduce((a, b) => a + b, 0));

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, cursorY, contentWidth, boxHeight, 2, 2, 'FD');

  let rowY = cursorY + 6.5;
  identityRows.forEach((row, idx) => {
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.text(row.leftLabel, colLeftX, rowY);
    doc.text(row.rightLabel, colRightX, rowY);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.text(row.leftLines, colLeftX + 28, rowY);
    doc.text(row.rightLines, colRightX + 32, rowY);

    rowY += rowHeights[idx];
  });

  // Section 2: Ringkasan Nilai & Kelulusan (4 Summary Cards)
  cursorY += boxHeight + 7;
  doc.setTextColor(10, 34, 78);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('RINGKASAN NILAI & KELULUSAN', margin, cursorY);

  cursorY += 3;
  const gap = 3;
  const cardWidth = (contentWidth - gap * 3) / 4;
  const cardHeight = 22;
  const isPassed = detail.statusKelulusan === 'LULUS';

  const summaryCards: {
    label: string;
    value: string;
    sub: string;
    fill: [number, number, number];
    border: [number, number, number];
    valueColor: [number, number, number];
  }[] = [
    {
      label: 'Kompetensi (2/3)',
      value: `${detail.nilaiKompetensi.toFixed(2)}%`,
      sub: `${detail.benarKompetensi}/${detail.totalKompetensi} jawaban benar`,
      fill: [248, 250, 252],
      border: [203, 213, 225],
      valueColor: [29, 78, 216],
    },
    {
      label: 'Psychotest (1/3)',
      value: `${detail.nilaiPsychotest.toFixed(2)}%`,
      sub: `${detail.benarPsychotest}/${detail.totalPsychotest} jawaban benar`,
      fill: [248, 250, 252],
      border: [203, 213, 225],
      valueColor: [29, 78, 216],
    },
    {
      label: 'Nilai Akhir Gabungan',
      value: `${detail.nilaiAkhir.toFixed(2)}%`,
      sub: 'Bobot 66,67% + 33,33%',
      fill: [239, 246, 255],
      border: [147, 197, 253],
      valueColor: [10, 34, 78],
    },
    {
      label: 'Status Kelulusan',
      value: detail.statusKelulusan,
      sub: 'Ambang batas > 85,00%',
      fill: isPassed ? [236, 253, 245] : [254, 242, 242],
      border: isPassed ? [134, 239, 172] : [252, 165, 165],
      valueColor: isPassed ? [22, 163, 74] : [220, 38, 38],
    },
  ];

  summaryCards.forEach((card, i) => {
    const x = margin + i * (cardWidth + gap);
    doc.setFillColor(...card.fill);
    doc.setDrawColor(...card.border);
    doc.roundedRect(x, cursorY, cardWidth, cardHeight, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(card.label, x + 3, cursorY + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...card.valueColor);
    doc.text(card.value, x + 3, cursorY + 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(card.sub, x + 3, cursorY + 19);
  });

  // Section 3: Rincian Nilai per Kategori
  cursorY += cardHeight + 8;
  doc.setTextColor(10, 34, 78);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('RINCIAN NILAI PER KATEGORI', margin, cursorY);

  autoTable(doc, {
    startY: cursorY + 3,
    margin: { left: margin, right: margin },
    head: [['Kategori Evaluasi', 'Jawaban Benar', 'Total Soal', 'Persentase (%)']],
    body: (detail.categoryScores ?? []).map((cat) => [
      cat.category,
      cat.correct,
      cat.total,
      `${cat.percentage.toFixed(2)}%`,
    ]),
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [10, 34, 78],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      1: { halign: 'center' },
      2: { halign: 'center' },
      3: { halign: 'right', fontStyle: 'bold' },
    },
  });

  // Section 4: Rincian Jawaban Peserta (Audit Admin)
  const afterCatY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? cursorY + 35;

  const auditTitleY = afterCatY + 9;
  if (auditTitleY > 265) {
    doc.addPage();
    cursorY = 18;
  } else {
    cursorY = auditTitleY;
  }

  doc.setTextColor(10, 34, 78);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('RINCIAN JAWABAN PESERTA', margin, cursorY);

  autoTable(doc, {
    startY: cursorY + 3,
    margin: { left: margin, right: margin, bottom: 16 },
    head: [['No', 'Bagian / Kategori', 'Pertanyaan', 'Jawaban', 'Kunci', 'Status']],
    body: (detail.details ?? []).map((item, idx) => [
      idx + 1,
      `${item.section}\n${item.category}${item.subcategory ? ` (${item.subcategory})` : ''}`,
      item.question,
      item.participantAnswer ?? '-',
      item.correctAnswer,
      item.isCorrect ? 'BENAR' : 'SALAH',
    ]),
    styles: {
      fontSize: 7.5,
      cellPadding: 2.2,
      valign: 'top',
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [10, 34, 78],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 36 },
      2: { cellWidth: 91 },
      3: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 13, halign: 'center', fontStyle: 'bold' },
      5: { cellWidth: 17, halign: 'center', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 5) {
        const val = String(data.cell.raw);
        if (val === 'BENAR') {
          data.cell.styles.textColor = [22, 163, 74];
        } else {
          data.cell.styles.textColor = [220, 38, 38];
        }
      }
    },
  });

  // Page Footers across all generated pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, 285, pageWidth - margin, 285);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Dokumen Resmi Admin — CUKER EMU TA.2026 (KAI Services & KCIC)', margin, 290);
    doc.text(`Halaman ${p} dari ${totalPages}`, pageWidth - margin, 290, { align: 'right' });
  }

  const dateTag = new Date().toISOString().slice(0, 10);
  const safeNip = sanitizeFilenamePart(detail.nipkwt);
  const safeName = sanitizeFilenamePart(detail.nama);
  doc.save(`Ringkasan_PostTest_${safeNip}_${safeName}_${dateTag}.pdf`);
}

