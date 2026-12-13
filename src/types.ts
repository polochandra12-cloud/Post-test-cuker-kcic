export type Division = 'Regular' | 'Salonisasi' | 'Boggie';

export type AnswerChoice = 'A' | 'B' | 'C' | 'D';

export type QuestionSection = 'Kompetensi' | 'Psychotest';

export type QuestionCategory =
  | 'K3'
  | 'Pengetahuan KAI Services & KCIC'
  | 'Basic Cleaning'
  | 'Psychotest';

export type BasicCleaningSubcategory =
  | 'Sweeping'
  | 'Mopping'
  | 'Dusting'
  | 'Glass Cleaning & Toilet Cleaning'
  | 'Umum';

export interface QuestionOptions {
  A: string;
  B: string;
  C: string;
  D: string;
}

export interface PublicQuestion {
  id: number;
  orderIndex: number;
  section: QuestionSection;
  category: QuestionCategory;
  subcategory: string;
  question: string;
  options: QuestionOptions;
}

export interface AdminQuestion extends PublicQuestion {
  correctAnswer: AnswerChoice;
}

export interface CategoryScore {
  category: string;
  correct: number;
  total: number;
  percentage: number;
}

export interface SubmissionSummary {
  id: number;
  nama: string;
  nipkwt: string;
  divisi: Division;
  benarKompetensi: number;
  totalKompetensi: number;
  nilaiKompetensi: number;
  benarPsychotest: number;
  totalPsychotest: number;
  nilaiPsychotest: number;
  nilaiAkhir: number;
  statusKelulusan: 'LULUS' | 'TIDAK LULUS';
  categoryScores: CategoryScore[];
  durationSeconds: number;
  submittedAt: string;
  gasSynced: boolean;
}

export interface SubmissionAnswerDetail {
  questionId: number;
  orderIndex: number;
  section: QuestionSection;
  category: QuestionCategory;
  subcategory: string;
  question: string;
  options: QuestionOptions;
  participantAnswer: AnswerChoice | null;
  correctAnswer: AnswerChoice;
  isCorrect: boolean;
}

export interface SubmissionDetail extends SubmissionSummary {
  details: SubmissionAnswerDetail[];
}

export interface DivisionStats {
  divisi: Division;
  total: number;
  lulus: number;
  tidakLulus: number;
  avgKompetensi: number;
  avgPsychotest: number;
  avgAkhir: number;
  avgDurationSeconds: number;
  passRate: number;
}

export interface DashboardAnalytics {
  totalPeserta: number;
  pesertaLulus: number;
  pesertaTidakLulus: number;
  persentaseKelulusan: number;
  rataRataKompetensi: number;
  rataRataPsychotest: number;
  rataRataAkhir: number;
  rataRataDurasiDetik: number;
  categoryAverages: {
    category: string;
    average: number;
  }[];
  divisionStats: DivisionStats[];
  topPerformers: SubmissionSummary[];
  recentSubmissions: SubmissionSummary[];
}

export interface ExamConfigStatus {
  isExamActive: boolean;
  kompetensiCount: number;
  psychotestCount: number;
  totalCount: number;
  passingThreshold: number;
}

export interface GasBundleFile {
  filename: string;
  language: 'javascript' | 'html' | 'markdown';
  description: string;
  content: string;
}

export interface AdminNotification {
  id: string;
  nama: string;
  nipkwt: string;
  divisi: Division;
  nilaiAkhir: number;
  statusKelulusan: 'LULUS' | 'TIDAK LULUS';
  submittedAt: string;
  read: boolean;
}

export type ExamSessionStatus = 'SEDANG_MENGERJAKAN' | 'SELESAI';

export interface ExamSessionRecord {
  sessionId: string;
  nama: string;
  nipkwt: string;
  divisi: Division;
  status: ExamSessionStatus;
  currentSection: QuestionSection;
  currentQuestionIndex: number;
  answeredKompetensi: number;
  answeredPsychotest: number;
  totalKompetensi: number;
  totalPsychotest: number;
  startedAt: string;
  lastSeenAt: string;
  finishedAt: string | null;
  submissionId: number | null;
  nilaiKompetensi: number | null;
  nilaiPsychotest: number | null;
  nilaiAkhir: number | null;
  statusKelulusan: 'LULUS' | 'TIDAK LULUS' | null;
  durationSeconds: number;
  gasSynced: boolean;
}

export interface MonitoringDivisionBreakdown {
  divisi: Division;
  sedangMengerjakan: number;
  selesai: number;
  lulus: number;
  total: number;
}

export interface MonitoringOverview {
  totalPeserta: number;
  sedangMengerjakan: number;
  aktifRealtime: number;
  jedaAtauIdle: number;
  selesai: number;
  lulus: number;
  tidakLulus: number;
  persentaseKelulusan: number;
  rataRataNilaiAkhir: number;
  divisionBreakdown: MonitoringDivisionBreakdown[];
  participants: ExamSessionRecord[];
}

export interface AdminAuthStatus {
  configured: boolean;
  envOverride: boolean;
  passkeyCount: number;
}

export interface AdminPasskeyInfo {
  id: string;
  deviceName: string;
  deviceType: string;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

