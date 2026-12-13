import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, AlertTriangle, Check, Edit3, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react';
import type { AdminQuestion, AnswerChoice, QuestionCategory, QuestionSection } from '../types.ts';
import { useToast } from './Toast.tsx';

interface AdminQuestionManagerProps {
  questions: AdminQuestion[];
  token: string;
  onRefresh: () => Promise<void>;
  onUnauthorized?: () => void;
}

const CATEGORIES: QuestionCategory[] = [
  'K3',
  'Pengetahuan KAI Services & KCIC',
  'Basic Cleaning',
  'Psychotest',
];

export const AdminQuestionManager: React.FC<AdminQuestionManagerProps> = ({
  questions,
  token,
  onRefresh,
  onUnauthorized,
}) => {
  const { showToast } = useToast();
  const [sectionFilter, setSectionFilter] = useState<string>('Semua');
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');
  const [search, setSearch] = useState('');

  const [editing, setEditing] = useState<AdminQuestion | null>(null);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [modalError, setModalError] = useState('');
  const [confirmAction, setConfirmAction] = useState<
    { type: 'delete'; id: number; orderIndex: number } | { type: 'reset' } | null
  >(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!saving) {
          setEditing(null);
          setCreating(false);
        }
        if (!confirming) {
          setConfirmAction(null);
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [saving, confirming]);

  const [formState, setFormState] = useState<{
    section: QuestionSection;
    category: QuestionCategory;
    subcategory: string;
    question: string;
    optionA: string;
    optionB: string;
    optionC: string;
    optionD: string;
    correctAnswer: AnswerChoice;
  }>({
    section: 'Kompetensi',
    category: 'K3',
    subcategory: 'Keselamatan & Kesehatan Kerja',
    question: '',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    correctAnswer: 'A',
  });

  const filteredQuestions = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    return questions.filter((q) => {
      if (sectionFilter !== 'Semua' && q.section !== sectionFilter) return false;
      if (categoryFilter !== 'Semua' && q.category !== categoryFilter) return false;
      if (
        qLower &&
        !q.question.toLowerCase().includes(qLower) &&
        !q.subcategory.toLowerCase().includes(qLower)
      ) {
        return false;
      }
      return true;
    });
  }, [questions, sectionFilter, categoryFilter, search]);

  const openEdit = (q: AdminQuestion) => {
    setModalError('');
    setCreating(false);
    setEditing(q);
    setFormState({
      section: q.section,
      category: q.category,
      subcategory: q.subcategory,
      question: q.question,
      optionA: q.options.A,
      optionB: q.options.B,
      optionC: q.options.C,
      optionD: q.options.D,
      correctAnswer: q.correctAnswer,
    });
  };

  const openCreate = () => {
    setModalError('');
    setEditing(null);
    setCreating(true);
    setFormState({
      section: 'Kompetensi',
      category: 'K3',
      subcategory: 'Keselamatan & Kesehatan Kerja',
      question: '',
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
      correctAnswer: 'A',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback('');
    setModalError('');
    try {
      const payload = {
        section: formState.section,
        category: formState.category,
        subcategory: formState.subcategory,
        question: formState.question,
        options: {
          A: formState.optionA,
          B: formState.optionB,
          C: formState.optionC,
          D: formState.optionD,
        },
        correctAnswer: formState.correctAnswer,
      };
      const url = editing ? `/api/admin/questions/${editing.id}` : '/api/admin/questions';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        setEditing(null);
        setCreating(false);
        onUnauthorized?.();
        return;
      }
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        const errText = err.error || 'Gagal menyimpan soal.';
        setModalError(errText);
        showToast({ variant: 'error', title: 'Gagal Menyimpan Soal', message: errText });
        return;
      }
      const wasEditing = Boolean(editing);
      setEditing(null);
      setCreating(false);
      await onRefresh();
      const msg = wasEditing ? 'Soal berhasil diperbarui.' : 'Soal baru berhasil ditambahkan.';
      setFeedback(msg);
      showToast({
        variant: 'success',
        title: wasEditing ? 'Soal Diperbarui' : 'Soal Ditambahkan',
        message: msg,
      });
    } catch {
      const msg = 'Terjadi kesalahan jaringan saat menyimpan soal.';
      setModalError(msg);
      showToast({ variant: 'error', title: 'Gagal Menyimpan Soal', message: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    setConfirming(true);
    try {
      const res = await fetch(`/api/admin/questions/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setConfirmAction(null);
        onUnauthorized?.();
        return;
      }
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        showToast({
          variant: 'error',
          title: 'Gagal Menghapus Soal',
          message: err.error || 'Tidak dapat menghapus soal dari server.',
        });
        return;
      }
      setConfirmAction(null);
      await onRefresh();
      setFeedback('Soal berhasil dihapus.');
      showToast({
        variant: 'info',
        title: 'Soal Dihapus',
        message: 'Soal telah dihapus dari database dan bank soal diperbarui.',
      });
    } catch {
      showToast({
        variant: 'error',
        title: 'Kesalahan Jaringan',
        message: 'Gagal menghubungi server saat menghapus soal.',
      });
    } finally {
      setConfirming(false);
    }
  };

  const handleResetDefault = async () => {
    setConfirming(true);
    try {
      const res = await fetch('/api/admin/questions/reset', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setConfirmAction(null);
        onUnauthorized?.();
        return;
      }
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        showToast({
          variant: 'error',
          title: 'Gagal Mereset Bank Soal',
          message: err.error || 'Tidak dapat mereset bank soal.',
        });
        return;
      }
      setConfirmAction(null);
      await onRefresh();
      const msg = 'Bank soal berhasil dikembalikan ke 60 soal standar KAI Services & KCIC.';
      setFeedback(msg);
      showToast({
        variant: 'success',
        title: 'Bank Soal Direset',
        message: msg,
      });
    } catch {
      showToast({
        variant: 'error',
        title: 'Kesalahan Jaringan',
        message: 'Gagal menghubungi server saat mereset bank soal.',
      });
    } finally {
      setConfirming(false);
    }
  };

  const categoryBreakdown = useMemo(() => {
    const counts = {
      K3: 0,
      'Pengetahuan KAI Services & KCIC': 0,
      'Basic Cleaning': 0,
      Psychotest: 0,
    };
    for (const q of questions) {
      if (q.category in counts) {
        counts[q.category as keyof typeof counts] += 1;
      }
    }
    return counts;
  }, [questions]);

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="worktail-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
            Bank Soal &amp; Pengaturan Kunci Jawaban
          </h2>
          <p className="text-xs text-[var(--kcic-text-secondary)] mt-0.5 font-mono-nums font-medium">
            Total {questions.length} soal aktif · K3 ({categoryBreakdown.K3}) · KAI &amp; KCIC (
            {categoryBreakdown['Pengetahuan KAI Services & KCIC']}) · Basic Cleaning (
            {categoryBreakdown['Basic Cleaning']}) · Psychotest ({categoryBreakdown.Psychotest}). Kunci
            jawaban hanya terlihat oleh Admin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openCreate}
            className="neo-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-[#E5E4DE] text-white dark:text-[#18181B] text-xs font-bold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Soal
          </button>
          <button
            type="button"
            onClick={() => setConfirmAction({ type: 'reset' })}
            className="neo-btn-sm inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white dark:bg-[#22252C] text-[#18181B] dark:text-[#F4F4F5] hover:bg-[var(--kcic-card-2)] text-xs font-bold whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset 60 Soal Standar
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/60 text-emerald-900 dark:text-emerald-300 rounded-2xl px-4 py-3 text-xs font-bold flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Check className="w-4 h-4 text-[#16A34A] dark:text-emerald-400" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback('')}
            aria-label="Tutup pemberitahuan"
            className="text-emerald-800 dark:text-emerald-300 hover:text-emerald-950 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="worktail-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[var(--kcic-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Cari teks pertanyaan atau subkategori"
            placeholder="Cari teks pertanyaan atau subkategori..."
            className="neo-input w-full pl-9 pr-4 py-2 rounded-full text-xs font-medium"
          />
        </div>

        <select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value)}
          aria-label="Filter bagian ujian"
          className="neo-input px-3.5 py-2 rounded-full text-xs font-bold"
        >
          <option value="Semua">Semua Bagian</option>
          <option value="Kompetensi">Ujian Kompetensi</option>
          <option value="Psychotest">Psychotest</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter kategori soal"
          className="neo-input px-3.5 py-2 rounded-full text-xs font-bold"
        >
          <option value="Semua">Semua Kategori</option>
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Question Table */}
      <div className="worktail-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[var(--kcic-card-2)] text-[var(--kcic-text-secondary)] text-[11px] uppercase tracking-wider border-b border-[var(--kcic-border)]">
                <th className="py-3 px-4 font-bold w-14">No</th>
                <th className="py-3 px-4 font-bold w-44">Kategori &amp; Sub</th>
                <th className="py-3 px-4 font-bold">Pertanyaan &amp; Pilihan</th>
                <th className="py-3 px-4 font-bold w-24 text-center">Kunci</th>
                <th className="py-3 px-4 font-bold w-28 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--kcic-border)] text-xs">
              {filteredQuestions.map((q, idx) => (
                <tr key={q.id} className="hover:bg-[var(--kcic-card-2)]/70 align-top transition-colors">
                  <td className="py-3.5 px-4 font-mono-nums font-extrabold text-[var(--kcic-text-secondary)]">
                    {idx + 1}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-extrabold text-[#18181B] dark:text-[#F4F4F5]">{q.section}</div>
                    <div className="text-[#18181B]/85 dark:text-[#F4F4F5]/85 font-semibold mt-0.5">
                      {q.category}
                    </div>
                    <div className="text-[11px] text-[var(--kcic-text-secondary)]">{q.subcategory}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-[#18181B] dark:text-[#F4F4F5] mb-2 leading-relaxed">
                      {q.question}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-[11px] text-[#18181B] dark:text-[#F4F4F5]">
                      {(['A', 'B', 'C', 'D'] as AnswerChoice[]).map((k) => (
                        <div
                          key={k}
                          className={`px-2.5 py-1.5 rounded-xl border ${
                            q.correctAnswer === k
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-[#16A34A] text-emerald-900 dark:text-emerald-300 font-bold'
                              : 'bg-[var(--kcic-card-2)] border-[var(--kcic-border)] text-[#18181B] dark:text-[#F4F4F5]'
                          }`}
                        >
                          <span className="font-extrabold">{k}.</span> {q.options[k]}
                        </div>
                      ))}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700/60 text-[#16A34A] dark:text-emerald-400 font-extrabold font-mono-nums">
                      {q.correctAnswer}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(q)}
                      className="neo-btn-sm p-1.5 rounded-full bg-white dark:bg-[#22252C] text-[#18181B] dark:text-[#F4F4F5] hover:bg-[var(--kcic-card-2)] mr-1.5"
                      title="Edit Soal & Kunci"
                      aria-label={`Edit Soal ${q.orderIndex}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({ type: 'delete', id: q.id, orderIndex: q.orderIndex })
                      }
                      className="neo-btn-sm p-1.5 rounded-full bg-white dark:bg-[#22252C] text-[#E10600] dark:text-rose-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                      title="Hapus Soal"
                      aria-label={`Hapus Soal ${q.orderIndex}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredQuestions.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[var(--kcic-text-secondary)]">
                    Tidak ada soal yang sesuai filter pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit / Create Modal */}
      <AnimatePresence>
        {(editing || creating) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            data-lenis-prevent
            className="fixed inset-0 z-50 bg-black/55 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="question-modal-title"
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="neo-card-lg rounded-[24px] max-w-2xl w-full p-6 my-8"
            >
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--kcic-border)]">
                <h3 id="question-modal-title" className="text-base font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                  {editing ? `Edit Soal #${editing.orderIndex}` : 'Tambah Soal Baru'}
                </h3>
                <button
                  type="button"
                  aria-label="Tutup modal soal"
                  onClick={() => {
                    if (!saving) {
                      setEditing(null);
                      setCreating(false);
                    }
                  }}
                  className="neo-btn-sm p-1.5 rounded-full bg-white dark:bg-[#22252C] text-[var(--kcic-text-secondary)] hover:text-[#18181B] dark:hover:text-[#F4F4F5]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="qm-section" className="block font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1">
                    Bagian Ujian
                  </label>
                  <select
                    id="qm-section"
                    value={formState.section}
                    onChange={(e) => {
                      const sec = e.target.value as QuestionSection;
                      setFormState((p) => ({
                        ...p,
                        section: sec,
                        category: sec === 'Psychotest' ? 'Psychotest' : p.category === 'Psychotest' ? 'K3' : p.category,
                      }));
                    }}
                    className="neo-input w-full px-3 py-2 rounded-xl font-medium"
                  >
                    <option value="Kompetensi">Kompetensi</option>
                    <option value="Psychotest">Psychotest</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="qm-category" className="block font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1">
                    Kategori
                  </label>
                  <select
                    id="qm-category"
                    value={formState.category}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, category: e.target.value as QuestionCategory }))
                    }
                    className="neo-input w-full px-3 py-2 rounded-xl font-medium"
                  >
                    {CATEGORIES.filter((c) =>
                      formState.section === 'Psychotest' ? c === 'Psychotest' : c !== 'Psychotest'
                    ).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="qm-subcategory" className="block font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1">
                    Subkategori
                  </label>
                  <input
                    id="qm-subcategory"
                    type="text"
                    required
                    minLength={1}
                    maxLength={120}
                    value={formState.subcategory}
                    onChange={(e) => setFormState((p) => ({ ...p, subcategory: e.target.value }))}
                    className="neo-input w-full px-3 py-2 rounded-xl font-medium"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="qm-question" className="block font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1">
                  Teks Pertanyaan
                </label>
                <textarea
                  id="qm-question"
                  required
                  minLength={3}
                  maxLength={2000}
                  rows={3}
                  value={formState.question}
                  onChange={(e) => setFormState((p) => ({ ...p, question: e.target.value }))}
                  className="neo-input w-full px-3 py-2 rounded-xl font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qm-opt-a" className="block font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1">
                    Pilihan A
                  </label>
                  <input
                    id="qm-opt-a"
                    type="text"
                    required
                    minLength={1}
                    maxLength={500}
                    value={formState.optionA}
                    onChange={(e) => setFormState((p) => ({ ...p, optionA: e.target.value }))}
                    className="neo-input w-full px-3 py-2 rounded-xl font-medium"
                  />
                </div>
                <div>
                  <label htmlFor="qm-opt-b" className="block font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1">
                    Pilihan B
                  </label>
                  <input
                    id="qm-opt-b"
                    type="text"
                    required
                    minLength={1}
                    maxLength={500}
                    value={formState.optionB}
                    onChange={(e) => setFormState((p) => ({ ...p, optionB: e.target.value }))}
                    className="neo-input w-full px-3 py-2 rounded-xl font-medium"
                  />
                </div>
                <div>
                  <label htmlFor="qm-opt-c" className="block font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1">
                    Pilihan C
                  </label>
                  <input
                    id="qm-opt-c"
                    type="text"
                    required
                    minLength={1}
                    maxLength={500}
                    value={formState.optionC}
                    onChange={(e) => setFormState((p) => ({ ...p, optionC: e.target.value }))}
                    className="neo-input w-full px-3 py-2 rounded-xl font-medium"
                  />
                </div>
                <div>
                  <label htmlFor="qm-opt-d" className="block font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1">
                    Pilihan D
                  </label>
                  <input
                    id="qm-opt-d"
                    type="text"
                    required
                    minLength={1}
                    maxLength={500}
                    value={formState.optionD}
                    onChange={(e) => setFormState((p) => ({ ...p, optionD: e.target.value }))}
                    className="neo-input w-full px-3 py-2 rounded-xl font-medium"
                  />
                </div>
              </div>

              <div role="group" aria-label="Kunci Jawaban (Rahasia Server)">
                <span className="block font-bold text-[#18181B] dark:text-[#F4F4F5] mb-1">
                  Kunci Jawaban (Rahasia Server)
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {(['A', 'B', 'C', 'D'] as AnswerChoice[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={formState.correctAnswer === c}
                      onClick={() => setFormState((p) => ({ ...p, correctAnswer: c }))}
                      className={`px-4 py-2 rounded-full font-extrabold border transition-all ${
                        formState.correctAnswer === c
                          ? 'bg-[#16A34A] text-white border-[#16A34A] shadow-sm'
                          : 'bg-[var(--kcic-card-2)] border-[var(--kcic-border)] text-[#18181B] dark:text-[#F4F4F5] hover:bg-white dark:hover:bg-[#2A2E37]'
                      }`}
                    >
                      Jawaban {c}
                    </button>
                  ))}
                </div>
              </div>

              {modalError && (
                <div className="p-3 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-[#E10600]/40 text-xs font-bold text-[#E10600] dark:text-rose-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--kcic-border)]">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setEditing(null);
                    setCreating(false);
                  }}
                  className="neo-btn-sm px-4 py-2 rounded-full bg-white dark:bg-[#22252C] font-bold text-[#18181B] dark:text-[#F4F4F5] hover:bg-[var(--kcic-card-2)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="neo-btn px-5 py-2 rounded-full bg-[#18181B] hover:bg-[#27272A] dark:bg-[#F4F3EE] dark:hover:bg-[#E5E4DE] text-white dark:text-[#18181B] font-bold disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Confirmation Modal for Delete / Reset */}
      <AnimatePresence>
        {confirmAction && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            data-lenis-prevent
            className="fixed inset-0 z-50 bg-black/55 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="question-confirm-title"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="neo-card-lg rounded-[24px] max-w-md w-full p-6"
            >
              <div className="flex items-start gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-700/60 text-[#E10600] dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="question-confirm-title" className="text-base font-extrabold text-[#18181B] dark:text-[#F4F4F5]">
                    {confirmAction.type === 'reset'
                      ? 'Reset ke 60 Soal Standar?'
                      : `Hapus Soal #${confirmAction.orderIndex}?`}
                  </h3>
                  <p className="text-xs text-[var(--kcic-text-secondary)] mt-1 leading-relaxed">
                    {confirmAction.type === 'reset'
                      ? 'Seluruh perubahan soal kustom akan diganti ulang ke 60 soal bawaan resmi KAI Services & KCIC.'
                      : 'Soal yang dihapus tidak akan muncul lagi pada sesi ujian peserta berikutnya.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={confirming}
                  onClick={() => setConfirmAction(null)}
                  className="neo-btn-sm px-4 py-2 rounded-full bg-white dark:bg-[#22252C] text-xs font-bold text-[#18181B] dark:text-[#F4F4F5] hover:bg-[var(--kcic-card-2)]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={confirming}
                  onClick={() =>
                    confirmAction.type === 'reset'
                      ? handleResetDefault()
                      : handleDelete(confirmAction.id)
                  }
                  className="neo-btn px-4 py-2 rounded-full bg-[#E10600] hover:bg-[#BD0500] text-white text-xs font-bold disabled:opacity-60"
                >
                  {confirming
                    ? 'Memproses...'
                    : confirmAction.type === 'reset'
                    ? 'Ya, Reset Bank Soal'
                    : 'Ya, Hapus Soal'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
