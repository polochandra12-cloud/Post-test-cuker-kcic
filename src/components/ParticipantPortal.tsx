import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useAppWebSocket } from '../hooks/useAppWebSocket.ts';
import type { AnswerChoice, Division, ExamConfigStatus, PublicQuestion } from '../types.ts';
import { KcicAuthLayout } from './KcicAuthLayout.tsx';
import { ThemeSwitcher } from './ThemeSwitcher.tsx';
import { useToast } from './Toast.tsx';

interface ParticipantPortalProps {
  onOpenAdmin: () => void;
  onOpenMonitoring?: () => void;
}

type Stage = 'loading' | 'closed' | 'identity' | 'exam' | 'result';
type ExamSection = 'Kompetensi' | 'Psychotest';

interface SubmissionResultView {
  id: number;
  nama: string;
  nipkwt: string;
  divisi: Division;
  nilaiKompetensi: number;
  nilaiPsychotest: number;
  nilaiAkhir: number;
  statusKelulusan: 'LULUS' | 'TIDAK LULUS';
  durationSeconds?: number;
  submittedAt: string;
}

function formatExamClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

function formatReadableDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs} detik`;
  return `${mins} menit ${secs} detik`;
}

function pickRandomIndex(indices: number[]): number {
  if (indices.length <= 1) return indices[0] ?? 0;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return indices[buf[0] % indices.length];
  }
  return indices[Math.floor(Math.random() * indices.length)];
}

function applySavedQuestionOrder(
  fetched: PublicQuestion[],
  savedOrder: unknown
): PublicQuestion[] {
  if (!Array.isArray(savedOrder) || savedOrder.length === 0) {
    return fetched;
  }
  const byId = new Map<number, PublicQuestion>();
  for (const q of fetched) {
    byId.set(q.id, q);
  }
  const usedIds = new Set<number>();
  const restoredKomp: PublicQuestion[] = [];
  const restoredPsy: PublicQuestion[] = [];

  for (const rawId of savedOrder) {
    const id = typeof rawId === 'number' ? rawId : Number(rawId);
    if (!Number.isInteger(id) || usedIds.has(id)) continue;
    const q = byId.get(id);
    if (!q) continue;
    usedIds.add(id);
    if (q.section === 'Kompetensi') {
      restoredKomp.push(q);
    } else {
      restoredPsy.push(q);
    }
  }

  for (const q of fetched) {
    if (usedIds.has(q.id)) continue;
    if (q.section === 'Kompetensi') {
      restoredKomp.push(q);
    } else {
      restoredPsy.push(q);
    }
  }

  return [...restoredKomp, ...restoredPsy];
}

export const ParticipantPortal: React.FC<ParticipantPortalProps> = ({
  onOpenAdmin,
  onOpenMonitoring,
}) => {
  const { showToast } = useToast();
  const [stage, setStage] = useState<Stage>('loading');
  const [examStatus, setExamStatus] = useState<ExamConfigStatus>({
    isExamActive: true,
    kompetensiCount: 40,
    psychotestCount: 20,
    totalCount: 60,
    passingThreshold: 85,
  });

  // Identity state
  const [nama, setNama] = useState('');
  const [nipkwt, setNipkwt] = useState('');
  const [divisi, setDivisi] = useState<Division | ''>('');
  const [identityError, setIdentityError] = useState('');

  // Exam state
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [activeSection, setActiveSection] = useState<ExamSection>('Kompetensi');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AnswerChoice>>({});
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [result, setResult] = useState<SubmissionResultView | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [startingTrain, setStartingTrain] = useState(false);
  const startedAtRef = useRef<number>(Date.now());
  const sessionIdRef = useRef<string>('');
  const questionOrderRef = useRef<number[]>([]);
  const trainVideoRef = useRef<HTMLVideoElement | null>(null);

  // Live total exam timer ticking every second during active exam
  useEffect(() => {
    if (stage !== 'exam') return;
    const updateElapsed = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)));
    };
    updateElapsed();
    const timerId = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(timerId);
  }, [stage]);

  // Play train pass-through video reliably once mounted
  useEffect(() => {
    if (!startingTrain || !trainVideoRef.current) return;
    trainVideoRef.current.currentTime = 0;
    trainVideoRef.current.play().catch(() => {});
  }, [startingTrain]);

  // Load initial exam status & subscribe to resilient real-time status WebSocket
  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/exam/status');
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as ExamConfigStatus;
      setExamStatus(data);
      setStage((prev) => {
        if (prev === 'result' || prev === 'exam') return prev;
        return data.isExamActive ? 'identity' : 'closed';
      });
    } catch {
      setStage((prev) => (prev === 'loading' ? 'identity' : prev));
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleWsMessage = useCallback(
    (msg: { type: string; payload?: unknown }) => {
      if (msg.type === 'exam:status' || msg.type === 'connected') {
        const payload = (msg.payload || {}) as { isExamActive?: boolean };
        if (typeof payload.isExamActive === 'boolean') {
          const isOpen = payload.isExamActive;
          setExamStatus((prev) => ({ ...prev, isExamActive: isOpen }));
          setStage((prev) => {
            if (prev === 'result') return 'result';
            if (!isOpen && prev !== 'exam') return 'closed';
            if (isOpen && prev === 'closed') return 'identity';
            return prev;
          });
        }
      }
    },
    []
  );

  useAppWebSocket({
    enabled: true,
    onMessage: handleWsMessage,
    onReconnect: loadStatus,
  });

  useEffect(() => {
    if (!showConfirmModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        setShowConfirmModal(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showConfirmModal, submitting]);

  const kompetensiQuestions = useMemo(
    () => questions.filter((q) => q.section === 'Kompetensi'),
    [questions]
  );
  const psychotestQuestions = useMemo(
    () => questions.filter((q) => q.section === 'Psychotest'),
    [questions]
  );

  const activeList = activeSection === 'Kompetensi' ? kompetensiQuestions : psychotestQuestions;
  const currentQuestion = activeList[currentIndex];

  const kompetensiAnsweredCount = useMemo(
    () => kompetensiQuestions.filter((q) => Boolean(answers[String(q.id)])).length,
    [kompetensiQuestions, answers]
  );
  const psychotestAnsweredCount = useMemo(
    () => psychotestQuestions.filter((q) => Boolean(answers[String(q.id)])).length,
    [psychotestQuestions, answers]
  );
  const totalAnswered = kompetensiAnsweredCount + psychotestAnsweredCount;
  const totalQuestions = questions.length;

  const progressSnapshotRef = useRef({
    activeSection: 'Kompetensi' as ExamSection,
    currentIndex: 0,
    kompetensiAnsweredCount: 0,
    psychotestAnsweredCount: 0,
  });

  useEffect(() => {
    progressSnapshotRef.current = {
      activeSection,
      currentIndex,
      kompetensiAnsweredCount,
      psychotestAnsweredCount,
    };
  }, [activeSection, currentIndex, kompetensiAnsweredCount, psychotestAnsweredCount]);

  // Send debounced progress updates + 25s heartbeat while participant is in exam
  useEffect(() => {
    if (stage !== 'exam') return;
    const sid = sessionIdRef.current;
    if (!sid) return;

    const sendProgress = () => {
      const snap = progressSnapshotRef.current;
      fetch('/api/exam/session/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sid,
          currentSection: snap.activeSection,
          currentQuestionIndex: snap.currentIndex,
          answeredKompetensi: snap.kompetensiAnsweredCount,
          answeredPsychotest: snap.psychotestAnsweredCount,
        }),
      }).catch(() => {});
    };

    const debounceId = window.setTimeout(sendProgress, 400);
    return () => window.clearTimeout(debounceId);
  }, [stage, activeSection, currentIndex, kompetensiAnsweredCount, psychotestAnsweredCount]);

  useEffect(() => {
    if (stage !== 'exam') return;
    const sid = sessionIdRef.current;
    if (!sid) return;

    const heartbeatId = window.setInterval(() => {
      const snap = progressSnapshotRef.current;
      fetch('/api/exam/session/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sid,
          currentSection: snap.activeSection,
          currentQuestionIndex: snap.currentIndex,
          answeredKompetensi: snap.kompetensiAnsweredCount,
          answeredPsychotest: snap.psychotestAnsweredCount,
        }),
      }).catch(() => {});
    }, 25000);

    return () => window.clearInterval(heartbeatId);
  }, [stage]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showConfirmModal && !submitting) {
        setShowConfirmModal(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showConfirmModal, submitting]);

  const draftStorageKey = nipkwt.trim() ? `kai_kcic_posttest_${nipkwt.trim()}` : '';

  const persistDraft = (
    nextAnswers: Record<string, AnswerChoice>,
    nextSection: ExamSection,
    nextIndex: number,
    explicitStartedAt?: number,
    explicitSessionId?: string
  ) => {
    if (!draftStorageKey) return;
    try {
      localStorage.setItem(
        draftStorageKey,
        JSON.stringify({
          sessionId: explicitSessionId ?? sessionIdRef.current,
          answers: nextAnswers,
          activeSection: nextSection,
          currentIndex: nextIndex,
          startedAt: explicitStartedAt ?? startedAtRef.current,
          questionOrder: questionOrderRef.current,
        })
      );
    } catch {
      // Ignore storage quota error
    }
  };

  const handleStartExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (startingTrain) return;
    const cleanNama = nama.trim();
    const cleanNip = nipkwt.trim();
    if (cleanNama.length < 2) {
      setIdentityError('Nama lengkap wajib diisi minimal 2 karakter.');
      return;
    }
    if (cleanNip.length < 3) {
      setIdentityError('NIPKWT wajib diisi minimal 3 karakter.');
      return;
    }
    if (!divisi) {
      setIdentityError('Silakan pilih divisi Anda (Regular, Salonisasi, atau Boggie).');
      return;
    }

    setIdentityError('');
    setStartingTrain(true);

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const minAnimationMs = reducedMotion ? 100 : 720;

    try {
      const [res] = await Promise.all([
        fetch('/api/exam/questions'),
        new Promise((resolve) => window.setTimeout(resolve, minAnimationMs)),
      ]);
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setIdentityError(err.error || 'Ujian sedang tidak tersedia.');
        setStartingTrain(false);
        return;
      }
      const data = (await res.json()) as { questions?: PublicQuestion[] };
      if (!Array.isArray(data.questions) || data.questions.length === 0) {
        setIdentityError('Bank soal belum tersedia. Hubungi administrator.');
        setStartingTrain(false);
        return;
      }

      let restoredAnswers: Record<string, AnswerChoice> = {};
      let restoredSection: ExamSection = 'Kompetensi';
      let restoredIndex = 0;
      let restoredStartedAt = Date.now();
      let restoredSessionId = '';
      let savedQuestionOrder: unknown = null;

      // Read saved draft first so we know if this NIPKWT already has a frozen session order
      let parsedDraft: Record<string, unknown> | null = null;
      try {
        const saved = localStorage.getItem(`kai_kcic_posttest_${cleanNip}`);
        if (saved) {
          const parsed = JSON.parse(saved) as Record<string, unknown> | null;
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            parsedDraft = parsed;
            if ('questionOrder' in parsed) {
              savedQuestionOrder = parsed.questionOrder;
            }
          }
        }
      } catch {
        parsedDraft = null;
      }

      const orderedQuestions = applySavedQuestionOrder(data.questions, savedQuestionOrder);
      questionOrderRef.current = orderedQuestions.map((q) => q.id);
      setQuestions(orderedQuestions);

      // Restore draft answers, section, index, start timestamp & sessionId
      const validQuestionIds = new Set(orderedQuestions.map((q) => String(q.id)));
      const pruneAnswers = (raw: unknown): Record<string, AnswerChoice> => {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
        const clean: Record<string, AnswerChoice> = {};
        for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
          if (validQuestionIds.has(k) && (v === 'A' || v === 'B' || v === 'C' || v === 'D')) {
            clean[k] = v;
          }
        }
        return clean;
      };

      if (parsedDraft) {
        if (
          typeof parsedDraft.sessionId === 'string' &&
          /^[a-zA-Z0-9_-]{8,80}$/.test(parsedDraft.sessionId)
        ) {
          restoredSessionId = parsedDraft.sessionId;
        }
        if ('answers' in parsedDraft && parsedDraft.answers && typeof parsedDraft.answers === 'object') {
          restoredAnswers = pruneAnswers(parsedDraft.answers);
          if (parsedDraft.activeSection === 'Kompetensi' || parsedDraft.activeSection === 'Psychotest') {
            restoredSection = parsedDraft.activeSection;
          }
          if (typeof parsedDraft.currentIndex === 'number' && parsedDraft.currentIndex >= 0) {
            restoredIndex = parsedDraft.currentIndex;
          }
          if (
            typeof parsedDraft.startedAt === 'number' &&
            parsedDraft.startedAt > 0 &&
            parsedDraft.startedAt <= Date.now()
          ) {
            restoredStartedAt = parsedDraft.startedAt;
          }
        } else {
          restoredAnswers = pruneAnswers(parsedDraft);
        }
      }

      const kompQs = orderedQuestions.filter((q) => q.section === 'Kompetensi');
      const psyQs = orderedQuestions.filter((q) => q.section === 'Psychotest');
      if (restoredSection === 'Kompetensi' && kompQs.length === 0 && psyQs.length > 0) {
        restoredSection = 'Psychotest';
        restoredIndex = 0;
      } else if (restoredSection === 'Psychotest' && psyQs.length === 0 && kompQs.length > 0) {
        restoredSection = 'Kompetensi';
        restoredIndex = 0;
      }
      const targetSectionLen = restoredSection === 'Kompetensi' ? kompQs.length : psyQs.length;
      const safeIndex = Math.min(restoredIndex, Math.max(0, targetSectionLen - 1));

      if (!restoredSessionId) {
        const rand =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
        restoredSessionId = `sess_${rand}`;
      }

      const initialAnsweredKomp = kompQs.filter((q) => Boolean(restoredAnswers[String(q.id)])).length;
      const initialAnsweredPsy = psyQs.filter((q) => Boolean(restoredAnswers[String(q.id)])).length;

      let activeSessionId = restoredSessionId;
      try {
        const startRes = await fetch('/api/exam/session/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: restoredSessionId,
            nama: cleanNama,
            nipkwt: cleanNip,
            divisi,
            currentSection: restoredSection,
            currentQuestionIndex: safeIndex,
            answeredKompetensi: initialAnsweredKomp,
            answeredPsychotest: initialAnsweredPsy,
            startedAtMs: restoredStartedAt,
          }),
        });
        if (startRes.ok) {
          const startJson = (await startRes.json().catch(() => ({}))) as { sessionId?: string };
          if (startJson.sessionId) {
            activeSessionId = startJson.sessionId;
          }
        }
      } catch {
        // Keep generated sessionId even if monitoring registration had a transient issue
      }

      sessionIdRef.current = activeSessionId;
      startedAtRef.current = restoredStartedAt;
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - restoredStartedAt) / 1000)));
      try {
        localStorage.setItem(
          `kai_kcic_posttest_${cleanNip}`,
          JSON.stringify({
            sessionId: activeSessionId,
            answers: restoredAnswers,
            activeSection: restoredSection,
            currentIndex: safeIndex,
            startedAt: restoredStartedAt,
            questionOrder: questionOrderRef.current,
          })
        );
      } catch {
        // Ignore
      }
      setAnswers(restoredAnswers);
      setActiveSection(restoredSection);
      setCurrentIndex(safeIndex);
      setStartingTrain(false);
      setStage('exam');
    } catch {
      setStartingTrain(false);
      setIdentityError('Gagal memuat soal ujian. Periksa koneksi jaringan Anda.');
    }
  };

  const handleSelectChoice = (questionId: number, choice: AnswerChoice) => {
    setAnswers((prev) => {
      const next = { ...prev, [String(questionId)]: choice };
      persistDraft(next, activeSection, currentIndex);
      return next;
    });
  };

  const handleSwitchSection = (sec: ExamSection, explicitIndex = 0) => {
    setActiveSection(sec);
    setCurrentIndex(explicitIndex);
    persistDraft(answers, sec, explicitIndex);
  };

  const handleGoToIndex = (nextIdx: number) => {
    setCurrentIndex(nextIdx);
    persistDraft(answers, activeSection, nextIdx);
  };

  const remainingUnansweredInSection = useMemo(
    () =>
      activeList
        .map((q, idx) => (!answers[String(q.id)] && idx !== currentIndex ? idx : -1))
        .filter((idx) => idx !== -1),
    [activeList, answers, currentIndex]
  );

  const unansweredKompetensiIndices = useMemo(
    () =>
      kompetensiQuestions
        .map((q, idx) => (!answers[String(q.id)] ? idx : -1))
        .filter((idx) => idx !== -1),
    [kompetensiQuestions, answers]
  );

  const unansweredPsychotestIndices = useMemo(
    () =>
      psychotestQuestions
        .map((q, idx) => (!answers[String(q.id)] ? idx : -1))
        .filter((idx) => idx !== -1),
    [psychotestQuestions, answers]
  );

  const isCurrentAnswered = Boolean(currentQuestion && answers[String(currentQuestion.id)]);

  const handleNextRandomStep = () => {
    if (!currentQuestion) return;
    if (!answers[String(currentQuestion.id)]) {
      showToast({
        variant: 'warning',
        title: 'Jawaban Belum Dipilih',
        message: 'Silakan pilih salah satu jawaban terlebih dahulu sebelum melanjutkan ke soal berikutnya.',
      });
      return;
    }

    if (remainingUnansweredInSection.length > 0) {
      handleGoToIndex(pickRandomIndex(remainingUnansweredInSection));
      return;
    }

    if (activeSection === 'Kompetensi' && psychotestQuestions.length > 0) {
      const nextPsyIdx =
        unansweredPsychotestIndices.length > 0 ? pickRandomIndex(unansweredPsychotestIndices) : 0;
      handleSwitchSection('Psychotest', nextPsyIdx);
      return;
    }

    if (activeSection === 'Psychotest' && unansweredKompetensiIndices.length > 0) {
      handleSwitchSection('Kompetensi', pickRandomIndex(unansweredKompetensiIndices));
    }
  };

  const handleSubmitExam = async () => {
    if (submitting) return;
    setSubmitting(true);
    setSubmitError('');

    const durationSeconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    try {
      const res = await fetch('/api/exam/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionIdRef.current || undefined,
          nama: nama.trim(),
          nipkwt: nipkwt.trim(),
          divisi,
          answers,
          durationSeconds,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        result?: SubmissionResultView;
        error?: string;
      };
      if (!res.ok || !data.result) {
        setSubmitError(data.error || 'Gagal mengirim jawaban ujian.');
        setSubmitting(false);
        return;
      }

      sessionIdRef.current = '';
      questionOrderRef.current = [];
      if (draftStorageKey) {
        try {
          localStorage.removeItem(draftStorageKey);
        } catch {
          // Ignore
        }
      }

      setResult(data.result);
      setShowConfirmModal(false);
      setStage('result');
      showToast({
        variant: 'success',
        title: 'Ujian Berhasil Dikirim',
        message: `Jawaban atas nama ${data.result.nama} telah tercatat dengan Nilai Akhir ${data.result.nilaiAkhir.toFixed(2)}% (${data.result.statusKelulusan}).`,
      });
    } catch {
      setSubmitError('Terjadi kesalahan jaringan saat mengirim jawaban.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForNext = () => {
    sessionIdRef.current = '';
    questionOrderRef.current = [];
    startedAtRef.current = Date.now();
    setNama('');
    setNipkwt('');
    setDivisi('');
    setIdentityError('');
    setSubmitError('');
    setShowConfirmModal(false);
    setElapsedSeconds(0);
    setAnswers({});
    setQuestions([]);
    setResult(null);
    setActiveSection('Kompetensi');
    setCurrentIndex(0);
    setStartingTrain(false);
    setStage(examStatus.isExamActive ? 'identity' : 'closed');
  };

  if (stage === 'loading' || stage === 'closed' || stage === 'identity') {
    const authTitle =
      stage === 'closed'
        ? 'Sesi Ujian Sedang Ditutup'
        : stage === 'loading'
        ? 'Menyiapkan Portal Ujian'
        : 'Login Peserta Ujian';
    const authSubtitle =
      stage === 'closed'
        ? 'Menunggu pengawas atau administrator membuka kembali sesi ujian.'
        : 'Post Test Employee Competency & Psychotest · KAI Services & KCIC';

    return (
      <KcicAuthLayout
        activeRole="participant"
        title={authTitle}
        subtitle={authSubtitle}
        onSelectParticipant={() => {}}
        onSelectAdmin={onOpenAdmin}
        onOpenMonitoring={onOpenMonitoring}
      >
        {stage === 'loading' && (
          <div className="space-y-4 py-2 animate-pulse">
            <div className="h-10 bg-zinc-200/80 dark:bg-[#22252C] rounded-xl" />
            <div className="h-10 bg-zinc-200/70 dark:bg-[#22252C] rounded-xl" />
            <div className="h-10 bg-zinc-200/70 dark:bg-[#22252C] rounded-xl" />
            <div className="h-11 bg-zinc-300/80 dark:bg-[#22252C] rounded-xl" />
          </div>
        )}

        {stage === 'closed' && (
          <div className="text-center py-2 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-50 dark:bg-[#E10600]/15 border border-[#E10600]/30 text-[#E10600] dark:text-rose-400 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <p className="text-xs sm:text-sm text-[var(--kcic-text-secondary)] leading-relaxed">
              Saat ini pelaksanaan Post Test Employee Competency &amp; Psychotest sedang ditutup oleh
              Administrator. Silakan menunggu instruksi pengawas untuk membuka akses ujian.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="neo-btn w-full py-2.5 px-4 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-[#E5E4DE] text-white dark:text-[#18181B] text-sm font-bold"
            >
              Periksa Status Ujian
            </button>
          </div>
        )}

        {stage === 'identity' && (
          <div className="space-y-4">
            {/* Passing Threshold Info Strip */}
            <div className="rounded-2xl border border-[var(--kcic-border)] bg-[var(--kcic-card-2)] px-4 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                <UserCheck className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" />
                <span>Ambang Batas Kelulusan</span>
              </div>
              <div className="text-sm font-extrabold text-[#EA580C] dark:text-[#FB923C] font-mono-nums">
                &gt; {examStatus.passingThreshold}%
              </div>
            </div>

            <form onSubmit={handleStartExam} className="space-y-3.5">
              <div>
                <label htmlFor="nama" className="block text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  id="nama"
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="neo-input w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm"
                />
              </div>

              <div>
                <label htmlFor="nipkwt" className="block text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1.5">
                  NIPKWT
                </label>
                <input
                  id="nipkwt"
                  type="text"
                  required
                  value={nipkwt}
                  onChange={(e) => setNipkwt(e.target.value)}
                  placeholder="Masukkan nomor NIPKWT Anda"
                  className="neo-input w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-mono-nums"
                />
              </div>

              <div>
                <label htmlFor="divisi" className="block text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1.5">
                  Divisi
                </label>
                <select
                  id="divisi"
                  required
                  value={divisi}
                  onChange={(e) => setDivisi(e.target.value as Division | '')}
                  className="neo-input w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium"
                >
                  <option value="">-- Pilih Divisi --</option>
                  <option value="Regular">Regular</option>
                  <option value="Salonisasi">Salonisasi</option>
                  <option value="Boggie">Boggie</option>
                </select>
              </div>

              {identityError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-[#E10600]/15 border border-[#E10600]/30 text-xs font-bold text-[#E10600] dark:text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{identityError}</span>
                </div>
              )}

              <motion.button
                type="submit"
                disabled={startingTrain}
                whileHover={startingTrain ? undefined : { y: -1 }}
                whileTap={startingTrain ? undefined : { scale: 0.99 }}
                transition={{ duration: 0.14 }}
                className={`relative overflow-hidden w-full min-h-[46px] mt-1 py-3 px-4 rounded-xl border border-[#E10600]/30 shadow-[0_10px_22px_-8px_rgba(225,6,0,0.55)] text-white font-extrabold text-sm transition-colors flex items-center justify-center gap-2 ${
                  startingTrain
                    ? 'bg-[#18181B] cursor-wait'
                    : 'bg-[#E10600] hover:bg-[#BD0500] active:bg-[#A30400]'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center gap-2 transition-opacity duration-150 ${
                    startingTrain ? 'opacity-0' : 'opacity-100'
                  }`}
                >
                  <span>Mulai Ujian Sekarang</span>
                  <ArrowRight className="w-4 h-4" />
                </span>

                <AnimatePresence>
                  {startingTrain && (
                    <motion.div
                      key="train-pass-overlay"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.14 }}
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none flex items-center overflow-hidden bg-[#111215]"
                    >
                      <motion.div
                        initial={{ scaleX: 0, opacity: 0.4 }}
                        animate={{ scaleX: 1, opacity: 1 }}
                        transition={{ duration: 0.45, ease: 'easeOut' }}
                        className="absolute bottom-1.5 inset-x-0 h-[2px] origin-left bg-gradient-to-r from-[#EA580C]/40 via-[#E10600] to-[#818CF8]"
                      />
                      <motion.div
                        initial={{ x: '-82%' }}
                        animate={{ x: '82%' }}
                        transition={{ duration: 0.68, ease: [0.22, 1, 0.36, 1] }}
                        className="relative flex items-center justify-center w-full h-full"
                      >
                        <div className="relative h-10 w-44 sm:w-52 flex items-center justify-center">
                          <div className="absolute inset-y-2 -left-14 right-6 bg-gradient-to-r from-transparent via-orange-400/20 to-red-500/25 blur-sm rounded-full" />
                          <video
                            ref={trainVideoRef}
                            src="/assets/aistudio/WhatsApp_Video_2026-11-28_at_09.11.43_419a2bc5.mp4"
                            autoPlay
                            muted
                            playsInline
                            preload="none"
                            className="h-9 w-full object-contain mix-blend-screen"
                          />
                        </div>
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.button>
            </form>
          </div>
        )}
      </KcicAuthLayout>
    );
  }

  return (
    <div className="min-h-screen flex flex-col neo-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[130] focus:px-4 focus:py-2 focus:rounded-full focus:bg-[#18181B] focus:text-white focus:text-xs focus:font-bold focus:shadow-lg"
      >
        Lewati ke konten utama
      </a>
      {/* Worktail Top Bar (3-Zone Contract) */}
      <header className="bg-[var(--kcic-header)] backdrop-blur-xl border-b border-[var(--kcic-border)] sticky top-0 z-30 transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4 sm:gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <div className="h-9 w-9 rounded-full bg-white border border-[var(--kcic-border)] shadow-2xs flex items-center justify-center p-1 overflow-hidden shrink-0">
              <img
                src="/assets/aistudio/WHOOSH_ff6432c1.png"
                alt="KCIC Whoosh"
                width={225}
                height={225}
                decoding="async"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="hidden sm:block leading-tight">
              <div className="text-sm font-extrabold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
                CUKER EMU
              </div>
              <div className="text-[11px] font-semibold text-[var(--kcic-text-secondary)]">
                KAI Services &amp; KCIC
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-3 kcic-pill-nav rounded-full px-4 py-1.5 text-xs font-semibold text-[var(--kcic-text-secondary)] whitespace-nowrap">
            <span
              className={
                stage === 'exam' && activeSection === 'Kompetensi'
                  ? 'text-[#C2410C] dark:text-[#FB923C] font-extrabold'
                  : ''
              }
            >
              1. Ujian Kompetensi
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={
                stage === 'exam' && activeSection === 'Psychotest'
                  ? 'text-[#6366F1] dark:text-[#A5B4FC] font-extrabold'
                  : ''
              }
            >
              2. Psychotest
            </span>
            <span aria-hidden="true">·</span>
            <span className={stage === 'result' ? 'text-[#16A34A] dark:text-emerald-400 font-extrabold' : ''}>
              3. Hasil Akhir
            </span>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {stage === 'exam' && (
              <div
                role="timer"
                aria-label="Total waktu pengerjaan ujian"
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-full bg-white dark:bg-[#1A1C21] border border-[var(--kcic-border)] text-[#18181B] dark:text-[#F4F4F5] whitespace-nowrap shrink-0 shadow-2xs"
              >
                <Clock className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" />
                <span className="hidden sm:inline text-xs font-bold text-[var(--kcic-text-secondary)]">
                  Waktu:
                </span>
                <span className="text-xs sm:text-sm font-extrabold font-mono-nums text-[#18181B] dark:text-[#F4F4F5]">
                  {formatExamClock(elapsedSeconds)}
                </span>
              </div>
            )}

            <ThemeSwitcher compact />

            {stage !== 'exam' && onOpenMonitoring && (
              <button
                type="button"
                onClick={onOpenMonitoring}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[var(--kcic-border)] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] bg-white dark:bg-[#1A1C21] hover:bg-[var(--kcic-card-2)] whitespace-nowrap shrink-0 transition-colors shadow-2xs"
              >
                <Activity className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" />
                <span className="hidden sm:inline">Monitoring</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[var(--kcic-border)] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] bg-white dark:bg-[#1A1C21] hover:bg-[var(--kcic-card-2)] whitespace-nowrap shrink-0 transition-colors shadow-2xs"
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Portal Admin</span>
              <span className="sm:hidden">Admin</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 focus:outline-none">

        {/* EXAM STAGE */}
        {stage === 'exam' && currentQuestion && (
          <div className="space-y-5">
            {/* Participant & Section Header */}
            <div className="worktail-card p-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[var(--kcic-text-secondary)] font-semibold">
                    Peserta:{' '}
                    <span className="text-[#18181B] dark:text-[#F4F4F5] font-extrabold">{nama}</span> · NIPKWT:{' '}
                    <span className="text-[#18181B] dark:text-[#F4F4F5] font-mono-nums font-bold">{nipkwt}</span> ·
                    Divisi: <span className="text-[#18181B] dark:text-[#F4F4F5] font-extrabold">{divisi}</span>
                  </div>
                  <h1 className="text-lg font-extrabold text-[#18181B] dark:text-[#F4F4F5] mt-1">
                    {activeSection === 'Kompetensi'
                      ? `Ujian Kompetensi (${kompetensiQuestions.length} Soal)`
                      : `Psychotest (${psychotestQuestions.length} Soal)`}
                  </h1>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono-nums">
                  <span className="px-3 py-1 rounded-full bg-[var(--kcic-card-2)] border border-[var(--kcic-border)] font-bold text-[#18181B] dark:text-[#F4F4F5]">
                    Terjawab: {totalAnswered} / {totalQuestions}
                  </span>
                </div>
              </div>
            </div>

            {/* Single-Column Question Card (No Question Number Navigation Buttons) */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentQuestion.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="max-w-4xl mx-auto worktail-card p-5 sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-[var(--kcic-border)]">
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                        answers[String(currentQuestion.id)]
                          ? 'bg-emerald-500/10 text-[#16A34A] dark:text-emerald-400'
                          : 'bg-[#EA580C]/10 text-[#EA580C] dark:text-[#FB923C]'
                      }`}
                    >
                      {answers[String(currentQuestion.id)]
                        ? `Sudah dijawab (${answers[String(currentQuestion.id)]})`
                        : 'Belum dijawab'}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[var(--kcic-text-secondary)]">
                    {currentQuestion.category} · {currentQuestion.subcategory}
                  </span>
                </div>

                <p className="text-base sm:text-lg font-bold text-[#18181B] dark:text-[#F4F4F5] leading-relaxed mb-6">
                  {currentQuestion.question}
                </p>

                <div role="group" aria-label="Pilihan jawaban" className="space-y-3">
                  {(['A', 'B', 'C', 'D'] as AnswerChoice[]).map((key) => {
                    const selected = answers[String(currentQuestion.id)] === key;
                    return (
                      <motion.button
                        key={key}
                        type="button"
                        aria-pressed={selected}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => handleSelectChoice(currentQuestion.id, key)}
                        className={`w-full text-left p-4 rounded-2xl border transition-all duration-150 flex items-start gap-3.5 min-h-[52px] ${
                          selected
                            ? 'bg-[#EA580C]/10 dark:bg-[#FB923C]/15 border-[#EA580C] dark:border-[#FB923C] shadow-sm'
                            : 'bg-white dark:bg-[#22252C]/70 border-[var(--kcic-border)] hover:bg-[var(--kcic-card-2)]'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-full border text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 ${
                            selected
                              ? 'bg-[#EA580C] dark:bg-[#FB923C] border-[#EA580C] dark:border-[#FB923C] text-white dark:text-[#18181B]'
                              : 'bg-[var(--kcic-card-2)] border-[var(--kcic-border)] text-[#18181B] dark:text-[#F4F4F5]'
                          }`}
                        >
                          {key}
                        </span>
                        <span className="text-sm sm:text-base font-medium text-[#18181B] dark:text-[#F4F4F5] leading-snug">
                          {currentQuestion.options[key]}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>

              {/* Random Unanswered Flow Controls */}
              <div
                className={`flex flex-wrap items-center gap-3 mt-7 pt-5 border-t border-[var(--kcic-border)] ${
                  totalQuestions > 0 && totalAnswered === totalQuestions
                    ? 'justify-between'
                    : 'justify-end'
                }`}
              >
                {totalQuestions > 0 && totalAnswered === totalQuestions && (
                  <span className="text-xs font-extrabold text-[#16A34A] dark:text-emerald-400 inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Seluruh pertanyaan telah terjawab. Silakan kirim hasil ujian.
                  </span>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  {remainingUnansweredInSection.length > 0 ? (
                    <button
                      type="button"
                      aria-disabled={!isCurrentAnswered}
                      onClick={handleNextRandomStep}
                      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-extrabold transition-colors ${
                        isCurrentAnswered
                          ? 'neo-btn bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-[#E5E4DE] text-white dark:text-[#18181B]'
                          : 'bg-[#18181B]/35 dark:bg-white/20 text-white/80 cursor-not-allowed'
                      }`}
                    >
                      Selanjutnya
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : activeSection === 'Kompetensi' &&
                    psychotestQuestions.length > 0 &&
                    unansweredPsychotestIndices.length > 0 ? (
                    <button
                      type="button"
                      aria-disabled={!isCurrentAnswered}
                      onClick={handleNextRandomStep}
                      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-extrabold transition-colors ${
                        isCurrentAnswered
                          ? 'neo-btn bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-[#E5E4DE] text-white dark:text-[#18181B]'
                          : 'bg-[#18181B]/35 dark:bg-white/20 text-white/80 cursor-not-allowed'
                      }`}
                    >
                      Lanjut ke Psychotest
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : activeSection === 'Psychotest' && unansweredKompetensiIndices.length > 0 ? (
                    <button
                      type="button"
                      aria-disabled={!isCurrentAnswered}
                      onClick={handleNextRandomStep}
                      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-extrabold transition-colors ${
                        isCurrentAnswered
                          ? 'neo-btn bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-[#E5E4DE] text-white dark:text-[#18181B]'
                          : 'bg-[#18181B]/35 dark:bg-white/20 text-white/80 cursor-not-allowed'
                      }`}
                    >
                      Lanjut ke Kompetensi
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => setShowConfirmModal(true)}
                    className="neo-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-sm font-extrabold"
                  >
                    Selesaikan Ujian
                  </button>
                </div>
              </div>
              </motion.div>
            </AnimatePresence>
          </div>
        )}

        {/* EMPTY SECTION / NO QUESTIONS FALLBACK */}
        {stage === 'exam' && !currentQuestion && (
          <div className="max-w-xl mx-auto worktail-card p-8 text-center space-y-4">
            <h1 className="text-lg font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
              Belum Ada Soal pada Bagian {activeSection}
            </h1>
            <p className="text-sm text-[var(--kcic-text-secondary)]">
              Bagian ini belum memiliki soal aktif. Anda dapat beralih ke bagian lain atau kembali ke halaman awal.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {questions.some((q) => q.section !== activeSection) && (
                <button
                  type="button"
                  onClick={() =>
                    handleSwitchSection(activeSection === 'Kompetensi' ? 'Psychotest' : 'Kompetensi')
                  }
                  className="neo-btn px-5 py-2.5 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-[#E5E4DE] text-white dark:text-[#18181B] text-sm font-bold"
                >
                  Beralih ke {activeSection === 'Kompetensi' ? 'Psychotest' : 'Kompetensi'}
                </button>
              )}
              <button
                type="button"
                onClick={handleResetForNext}
                className="neo-btn-sm px-5 py-2.5 rounded-full bg-white dark:bg-[#22252C] text-[#18181B] dark:text-[#F4F4F5] text-sm font-bold hover:bg-[var(--kcic-card-2)]"
              >
                Kembali ke Halaman Awal
              </button>
            </div>
          </div>
        )}

        {/* RESULT STAGE (NO ANSWER KEYS DISPLAYED) */}
        {stage === 'result' && result && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl mx-auto worktail-card p-6 sm:p-10"
          >
            <div className="text-center mb-8">
              <div
                className={`w-16 h-16 rounded-full border flex items-center justify-center mx-auto mb-4 ${
                  result.statusKelulusan === 'LULUS'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-[#16A34A] dark:text-emerald-400'
                    : 'bg-[#E10600]/10 border-[#E10600]/30 text-[#E10600] dark:text-rose-400'
                }`}
              >
                {result.statusKelulusan === 'LULUS' ? (
                  <CheckCircle2 className="w-9 h-9" />
                ) : (
                  <XCircle className="w-9 h-9" />
                )}
              </div>
              <h1 className="text-2xl font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                Hasil Akhir Post Test
              </h1>
              <p className="text-sm text-[var(--kcic-text-secondary)] font-medium mt-1">
                {result.nama} · NIPKWT <span className="font-mono-nums font-bold">{result.nipkwt}</span> · Divisi{' '}
                <span className="font-bold text-[#18181B] dark:text-[#F4F4F5]">{result.divisi}</span>
              </p>
              {typeof result.durationSeconds === 'number' && result.durationSeconds > 0 && (
                <p className="text-xs font-bold text-[var(--kcic-text-secondary)] mt-2 inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" />
                  <span>
                    Durasi Pengerjaan:{' '}
                    <span className="text-[#18181B] dark:text-[#F4F4F5] font-mono-nums">
                      {formatReadableDuration(result.durationSeconds)}
                    </span>
                  </span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div className="border border-[var(--kcic-border)] rounded-2xl p-4 text-center bg-[var(--kcic-card-2)]">
                <div className="text-xs font-bold text-[var(--kcic-text-secondary)] mb-1">
                  Nilai Kompetensi (Bobot ⅔)
                </div>
                <div className="text-2xl font-extrabold text-[#6366F1] dark:text-[#A5B4FC] font-mono-nums">
                  {result.nilaiKompetensi.toFixed(2)}%
                </div>
              </div>
              <div className="border border-[var(--kcic-border)] rounded-2xl p-4 text-center bg-[var(--kcic-card-2)]">
                <div className="text-xs font-bold text-[var(--kcic-text-secondary)] mb-1">
                  Nilai Psychotest (Bobot ⅓)
                </div>
                <div className="text-2xl font-extrabold text-[#EA580C] dark:text-[#FB923C] font-mono-nums">
                  {result.nilaiPsychotest.toFixed(2)}%
                </div>
              </div>
              <div className="border border-[#EA580C]/25 dark:border-[#FB923C]/35 rounded-2xl p-4 text-center bg-[#EA580C]/10 dark:bg-[#FB923C]/15">
                <div className="text-xs font-extrabold text-[#18181B] dark:text-[#F4F4F5] mb-1">
                  Nilai Akhir Gabungan
                </div>
                <div className="text-2xl font-extrabold text-[#EA580C] dark:text-[#FB923C] font-mono-nums">
                  {result.nilaiAkhir.toFixed(2)}%
                </div>
              </div>
            </div>

            <div
              className={`rounded-2xl p-5 text-center border mb-5 ${
                result.statusKelulusan === 'LULUS'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-[#16A34A] dark:text-emerald-400'
                  : 'bg-[#E10600]/10 border-[#E10600]/30 text-[#E10600] dark:text-rose-400'
              }`}
            >
              <div className="text-xs font-extrabold tracking-wider mb-1">
                Status Kelulusan (Ambang Batas &gt; 85%)
              </div>
              <div className="text-2xl font-extrabold">{result.statusKelulusan}</div>
            </div>

            <div className="bg-[var(--kcic-card-2)] border border-[var(--kcic-border)] rounded-2xl px-4 py-3 text-xs text-[var(--kcic-text-secondary)] text-center mb-5 font-mono-nums">
              Formula Nilai Akhir: ({result.nilaiKompetensi.toFixed(2)}% × ⅔) + (
              {result.nilaiPsychotest.toFixed(2)}% × ⅓) ={' '}
              <strong className="text-[#18181B] dark:text-[#F4F4F5]">{result.nilaiAkhir.toFixed(2)}%</strong>
            </div>

            <p className="text-xs text-[var(--kcic-text-secondary)] text-center mb-6">
              Data hasil ujian Anda telah tercatat secara otomatis ke sistem evaluasi. Kunci jawaban
              bersifat rahasia dan hanya dapat diakses oleh Administrator.
            </p>

            <div className="text-center">
              <button
                type="button"
                onClick={handleResetForNext}
                className="neo-btn px-6 py-2.5 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-[#E5E4DE] text-white dark:text-[#18181B] text-sm font-bold"
              >
                Selesai &amp; Kembali ke Halaman Awal
              </button>
            </div>
          </motion.div>
        )}
      </main>

      {/* Confirmation Modal */}
      <AnimatePresence>
        {showConfirmModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            data-lenis-prevent
            className="fixed inset-0 z-50 bg-black/55 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="confirm-submit-title"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="neo-card-lg rounded-[24px] max-w-md w-full p-6"
            >
            <h2 id="confirm-submit-title" className="text-lg font-extrabold text-[#18181B] dark:text-[#F4F4F5] mb-2">
              Konfirmasi Pengiriman Ujian
            </h2>
            <p className="text-sm text-[var(--kcic-text-secondary)] mb-4">
              Pastikan Anda telah memeriksa seluruh jawaban. Setelah ujian dikirim, jawaban tidak
              dapat diubah kembali.
            </p>

            <div className="bg-[var(--kcic-card-2)] border border-[var(--kcic-border)] rounded-2xl p-4 space-y-2 text-sm mb-4">
              <div className="flex justify-between">
                <span className="text-[var(--kcic-text-secondary)] font-medium">Ujian Kompetensi terjawab:</span>
                <span className="font-extrabold font-mono-nums text-[#18181B] dark:text-[#F4F4F5]">
                  {kompetensiAnsweredCount} / {kompetensiQuestions.length}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--kcic-text-secondary)] font-medium">Psychotest terjawab:</span>
                <span className="font-extrabold font-mono-nums text-[#18181B] dark:text-[#F4F4F5]">
                  {psychotestAnsweredCount} / {psychotestQuestions.length}
                </span>
              </div>
            </div>

            {totalAnswered < totalQuestions && (
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/30 text-xs font-semibold text-amber-800 dark:text-amber-300 mb-4">
                Masih terdapat{' '}
                <strong className="font-mono-nums">{totalQuestions - totalAnswered}</strong> soal yang
                belum dijawab. Anda tetap dapat mengirim atau kembali melengkapi jawaban.
              </div>
            )}

            {submitError && (
              <div className="p-3 rounded-2xl bg-red-50 dark:bg-[#E10600]/15 border border-[#E10600]/30 text-xs font-bold text-[#E10600] dark:text-rose-400 mb-4">
                {submitError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowConfirmModal(false)}
                className="neo-btn-sm px-4 py-2.5 rounded-full bg-white dark:bg-[#22252C] text-sm font-bold text-[#18181B] dark:text-[#F4F4F5] hover:bg-[var(--kcic-card-2)]"
              >
                Periksa Kembali
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitExam}
                className="neo-btn px-5 py-2.5 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white text-sm font-extrabold disabled:opacity-60"
              >
                {submitting ? 'Mengirim...' : 'Ya, Kirim Jawaban'}
              </button>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
