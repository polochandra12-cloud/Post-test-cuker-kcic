import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  type User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from '../firebase.ts';
import type {
  AdminQuestion,
  Division,
  ExamConfigStatus,
  SubmissionSummary,
} from '../types.ts';

export interface CloudExamConfig {
  isExamActive: boolean;
  kompetensiCount: number;
  psychotestCount: number;
  totalCount: number;
  passingThreshold: number;
  updatedByUid: string;
}

export interface CloudSubmissionRecord {
  submissionId: number;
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
  durationSeconds: number;
  submittedAt: string;
  gasSynced: boolean;
  syncedByUid: string;
}

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  isAdminAuthorized: boolean;
  firestoreConnected: boolean | null;
  connectionError: string | null;
  authError: string | null;
  firestoreError: string | null;
  cloudExamConfig: CloudExamConfig | null;
  cloudSubmissions: CloudSubmissionRecord[];
  cloudQuestionCount: number;
  syncing: boolean;
  lastSyncedAt: string | null;
  signInWithGoogle: () => Promise<boolean>;
  signOutFirebase: () => Promise<void>;
  syncExamConfigToFirestore: (cfg: ExamConfigStatus) => Promise<void>;
  syncSubmissionsToFirestore: (
    submissions: SubmissionSummary[],
    options?: { pruneStale?: boolean }
  ) => Promise<number>;
  syncQuestionsToFirestore: (questions: AdminQuestion[]) => Promise<number>;
  syncAllToFirestore: (payload: {
    submissions: SubmissionSummary[];
    questions: AdminQuestion[];
    examConfig: ExamConfigStatus;
  }) => Promise<{ submissionsSynced: number; questionsSynced: number }>;
  deleteCloudSubmission: (submissionId: number) => Promise<void>;
  recheckConnection: () => Promise<boolean>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function clampString(value: string, minLen: number, maxLen: number, fallback: string): string {
  const trimmed = (value || '').trim();
  const safe = trimmed.length >= minLen ? trimmed : fallback;
  return safe.slice(0, maxLen);
}

function clampInt(value: number, min: number, max: number): number {
  const n = Math.round(Number(value) || 0);
  return Math.min(max, Math.max(min, n));
}

function clampNumber(value: number, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n * 100) / 100));
}

function normalizeDivision(divisi: string): Division {
  if (divisi === 'Salonisasi' || divisi === 'Boggie') return divisi;
  return 'Regular';
}

function normalizeCategory(
  category: string
): 'K3' | 'Pengetahuan KAI Services & KCIC' | 'Basic Cleaning' | 'Psychotest' {
  if (
    category === 'K3' ||
    category === 'Pengetahuan KAI Services & KCIC' ||
    category === 'Basic Cleaning' ||
    category === 'Psychotest'
  ) {
    return category;
  }
  return 'Basic Cleaning';
}

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdminAuthorized, setIsAdminAuthorized] = useState(false);
  const [firestoreConnected, setFirestoreConnected] = useState<boolean | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  const [cloudExamConfig, setCloudExamConfig] = useState<CloudExamConfig | null>(null);
  const [cloudSubmissions, setCloudSubmissions] = useState<CloudSubmissionRecord[]>([]);
  const [cloudQuestionIds, setCloudQuestionIds] = useState<string[]>([]);
  const [cloudQuestionCount, setCloudQuestionCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const recheckConnection = useCallback(async () => {
    const result = await testConnection();
    setFirestoreConnected(result.connected);
    setConnectionError(result.error || null);
    return result.connected;
  }, []);

  useEffect(() => {
    void recheckConnection();
  }, [recheckConnection]);

  const ensureAdminDocument = useCallback(async (firebaseUser: User): Promise<boolean> => {
    const adminDocPath = `admins/${firebaseUser.uid}`;
    const adminRef = doc(db, 'admins', firebaseUser.uid);

    if (!firebaseUser.emailVerified) {
      setAuthError('Email Google Anda belum terverifikasi.');
      return false;
    }

    const email = clampString(firebaseUser.email || '', 3, 200, 'admin@kai.id');
    const displayName = clampString(firebaseUser.displayName || email, 0, 160, 'Administrator');

    try {
      const existingSnap = await getDoc(adminRef);
      const isBootstrapped = email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

      if (existingSnap.exists()) {
        const data = existingSnap.data();
        if (data?.email !== email || data?.displayName !== displayName) {
          await updateDoc(adminRef, {
            email,
            displayName,
            updatedAt: serverTimestamp(),
          });
        }
        setAuthError(null);
        return true;
      }

      if (isBootstrapped) {
        await setDoc(adminRef, {
          uid: firebaseUser.uid,
          email,
          displayName,
          role: 'admin',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setAuthError(null);
        return true;
      }

      setAuthError(
        `Akun Google (${email}) belum terdaftar sebagai Administrator Firestore.`
      );
      return false;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, adminDocPath);
      } catch (formatted) {
        setAuthError(
          formatted instanceof Error ? formatted.message : 'Gagal memverifikasi akun admin Firestore.'
        );
      }
      return false;
    }
  }, []);

  // Auth state listener
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      if (!nextUser) {
        setIsAdminAuthorized(false);
        setAuthError(null);
        setCloudSubmissions([]);
        setCloudQuestionIds([]);
        setCloudQuestionCount(0);
        setAuthReady(true);
        return;
      }

      const authorized = await ensureAdminDocument(nextUser);
      if (!active || auth.currentUser?.uid !== nextUser.uid) return;
      setIsAdminAuthorized(authorized);
      setAuthReady(true);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [ensureAdminDocument]);

  // Public examConfig listener (contains zero answer keys)
  useEffect(() => {
    const configRef = doc(db, 'examConfig', 'public');
    const unsub = onSnapshot(
      configRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setCloudExamConfig({
            isExamActive: Boolean(data.isExamActive),
            kompetensiCount: Number(data.kompetensiCount || 40),
            psychotestCount: Number(data.psychotestCount || 20),
            totalCount: Number(data.totalCount || 60),
            passingThreshold: Number(data.passingThreshold || 85),
            updatedByUid: String(data.updatedByUid || ''),
          });
        } else {
          setCloudExamConfig(null);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, 'examConfig/public');
        } catch (formatted) {
          setFirestoreError(formatted instanceof Error ? formatted.message : String(formatted));
        }
      }
    );
    return () => unsub();
  }, []);

  // Protected Admin real-time listeners: ONLY attached when authReady && user && isAdminAuthorized
  useEffect(() => {
    if (!authReady || !user || !isAdminAuthorized) {
      setCloudSubmissions([]);
      setCloudQuestionIds([]);
      setCloudQuestionCount(0);
      return;
    }

    const submissionsQuery = query(
      collection(db, 'submissions'),
      where('divisi', 'in', ['Regular', 'Salonisasi', 'Boggie'])
    );
    const questionsQuery = query(
      collection(db, 'adminQuestions'),
      where('section', 'in', ['Kompetensi', 'Psychotest'])
    );

    const unsubSubs = onSnapshot(
      submissionsQuery,
      (snap) => {
        const list: CloudSubmissionRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              submissionId: Number(data.submissionId || d.id),
              nama: String(data.nama || ''),
              nipkwt: String(data.nipkwt || ''),
              divisi: normalizeDivision(String(data.divisi || 'Regular')),
              benarKompetensi: Number(data.benarKompetensi || 0),
              totalKompetensi: Number(data.totalKompetensi || 40),
              nilaiKompetensi: Number(data.nilaiKompetensi || 0),
              benarPsychotest: Number(data.benarPsychotest || 0),
              totalPsychotest: Number(data.totalPsychotest || 20),
              nilaiPsychotest: Number(data.nilaiPsychotest || 0),
              nilaiAkhir: Number(data.nilaiAkhir || 0),
              statusKelulusan:
                data.statusKelulusan === 'LULUS' ? ('LULUS' as const) : ('TIDAK LULUS' as const),
              durationSeconds: Number(data.durationSeconds || 0),
              submittedAt: String(data.submittedAt || ''),
              gasSynced: Boolean(data.gasSynced),
              syncedByUid: String(data.syncedByUid || ''),
            };
          })
          .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

        setCloudSubmissions(list);
        setFirestoreError(null);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'submissions');
        } catch (formatted) {
          setFirestoreError(formatted instanceof Error ? formatted.message : String(formatted));
        }
      }
    );

    const unsubQuestions = onSnapshot(
      questionsQuery,
      (snap) => {
        setCloudQuestionIds(snap.docs.map((d) => d.id));
        setCloudQuestionCount(snap.size);
        setFirestoreError(null);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'adminQuestions');
        } catch (formatted) {
          setFirestoreError(formatted instanceof Error ? formatted.message : String(formatted));
        }
      }
    );

    return () => {
      unsubSubs();
      unsubQuestions();
    };
  }, [authReady, user, isAdminAuthorized]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const authorized = await ensureAdminDocument(cred.user);
      setIsAdminAuthorized(authorized);
      return authorized;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
      return false;
    }
  }, [ensureAdminDocument]);

  const signOutFirebase = useCallback(async () => {
    await signOut(auth);
    setIsAdminAuthorized(false);
    setAuthError(null);
  }, []);

  const syncExamConfigToFirestore = useCallback(
    async (cfg: ExamConfigStatus) => {
      if (!user || !isAdminAuthorized) return;
      const path = 'examConfig/public';
      try {
        await setDoc(doc(db, 'examConfig', 'public'), {
          isExamActive: Boolean(cfg.isExamActive),
          kompetensiCount: clampInt(cfg.kompetensiCount, 0, 500),
          psychotestCount: clampInt(cfg.psychotestCount, 0, 500),
          totalCount: clampInt(cfg.totalCount, 0, 1000),
          passingThreshold: clampNumber(cfg.passingThreshold, 0, 100),
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        setLastSyncedAt(new Date().toISOString());
        setFirestoreError(null);
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.WRITE, path);
        } catch (formatted) {
          const msg = formatted instanceof Error ? formatted.message : String(formatted);
          setFirestoreError(msg);
          throw formatted;
        }
      }
    },
    [user, isAdminAuthorized]
  );

  const syncSubmissionsToFirestore = useCallback(
    async (
      submissions: SubmissionSummary[],
      options?: { pruneStale?: boolean }
    ): Promise<number> => {
      if (!user || !isAdminAuthorized) return 0;

      const pruneStale = Boolean(options?.pruneStale);
      const activeIds = new Set(submissions.map((s) => String(clampInt(s.id, 1, 999999999))));
      const staleSubIds = pruneStale
        ? cloudSubmissions
            .map((c) => String(clampInt(c.submissionId, 1, 999999999)))
            .filter((id) => !activeIds.has(id))
        : [];

      const existingMap = new Map(cloudSubmissions.map((c) => [String(c.submissionId), c]));
      const toSync = submissions.filter((s) => {
        const docId = String(clampInt(s.id, 1, 999999999));
        const existing = existingMap.get(docId);
        if (!existing) return true;
        const submittedAt = clampString(s.submittedAt, 10, 64, existing.submittedAt);
        return (
          existing.submittedAt !== submittedAt ||
          existing.gasSynced !== Boolean(s.gasSynced) ||
          existing.benarKompetensi !== clampInt(s.benarKompetensi, 0, 500) ||
          existing.totalKompetensi !== clampInt(s.totalKompetensi, 1, 500) ||
          existing.nilaiKompetensi !== clampNumber(s.nilaiKompetensi, 0, 100) ||
          existing.benarPsychotest !== clampInt(s.benarPsychotest, 0, 500) ||
          existing.totalPsychotest !== clampInt(s.totalPsychotest, 1, 500) ||
          existing.nilaiPsychotest !== clampNumber(s.nilaiPsychotest, 0, 100) ||
          existing.nilaiAkhir !== clampNumber(s.nilaiAkhir, 0, 100) ||
          existing.statusKelulusan !== (s.statusKelulusan === 'LULUS' ? 'LULUS' : 'TIDAK LULUS') ||
          existing.durationSeconds !== clampInt(s.durationSeconds, 0, 86400) ||
          existing.nama !== clampString(s.nama, 2, 120, 'Peserta') ||
          existing.nipkwt !== clampString(s.nipkwt, 3, 40, '000') ||
          existing.divisi !== normalizeDivision(s.divisi)
        );
      });

      if (toSync.length === 0 && staleSubIds.length === 0) return 0;

      const chunkSize = 350;
      let synced = 0;

      for (let i = 0; i < toSync.length; i += chunkSize) {
        const chunk = toSync.slice(i, i + chunkSize);
        const batch = writeBatch(db);

        for (const s of chunk) {
          const docId = String(clampInt(s.id, 1, 999999999));
          const submittedAt = clampString(s.submittedAt, 10, 64, new Date().toISOString());
          const existing = existingMap.get(docId);

          if (existing && existing.submittedAt !== submittedAt) {
            try {
              await deleteDoc(doc(db, 'submissions', docId));
            } catch (error) {
              try {
                handleFirestoreError(error, OperationType.DELETE, `submissions/${docId}`);
              } catch (formatted) {
                setFirestoreError(
                  formatted instanceof Error ? formatted.message : String(formatted)
                );
                throw formatted;
              }
            }
          }

          batch.set(doc(db, 'submissions', docId), {
            submissionId: clampInt(s.id, 1, 999999999),
            nama: clampString(s.nama, 2, 120, 'Peserta'),
            nipkwt: clampString(s.nipkwt, 3, 40, '000'),
            divisi: normalizeDivision(s.divisi),
            benarKompetensi: clampInt(s.benarKompetensi, 0, 500),
            totalKompetensi: clampInt(s.totalKompetensi, 1, 500),
            nilaiKompetensi: clampNumber(s.nilaiKompetensi, 0, 100),
            benarPsychotest: clampInt(s.benarPsychotest, 0, 500),
            totalPsychotest: clampInt(s.totalPsychotest, 1, 500),
            nilaiPsychotest: clampNumber(s.nilaiPsychotest, 0, 100),
            nilaiAkhir: clampNumber(s.nilaiAkhir, 0, 100),
            statusKelulusan: s.statusKelulusan === 'LULUS' ? 'LULUS' : 'TIDAK LULUS',
            durationSeconds: clampInt(s.durationSeconds, 0, 86400),
            submittedAt,
            gasSynced: Boolean(s.gasSynced),
            syncedByUid: user.uid,
            updatedAt: serverTimestamp(),
          });
          synced += 1;
        }

        try {
          await batch.commit();
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.WRITE, 'submissions');
          } catch (formatted) {
            setFirestoreError(formatted instanceof Error ? formatted.message : String(formatted));
            throw formatted;
          }
        }
      }

      if (staleSubIds.length > 0) {
        for (let i = 0; i < staleSubIds.length; i += chunkSize) {
          const chunk = staleSubIds.slice(i, i + chunkSize);
          const delBatch = writeBatch(db);
          for (const staleId of chunk) {
            delBatch.delete(doc(db, 'submissions', staleId));
          }
          try {
            await delBatch.commit();
          } catch (error) {
            try {
              handleFirestoreError(error, OperationType.DELETE, 'submissions');
            } catch (formatted) {
              setFirestoreError(formatted instanceof Error ? formatted.message : String(formatted));
              throw formatted;
            }
          }
        }
      }

      setLastSyncedAt(new Date().toISOString());
      setFirestoreError(null);
      return synced;
    },
    [user, isAdminAuthorized, cloudSubmissions]
  );

  const syncQuestionsToFirestore = useCallback(
    async (questions: AdminQuestion[]): Promise<number> => {
      if (!user || !isAdminAuthorized) return 0;

      const activeIds = new Set(questions.map((q) => String(clampInt(q.id, 1, 999999999))));
      const staleIds = cloudQuestionIds.filter((id) => !activeIds.has(id));

      const chunkSize = 350;
      let synced = 0;

      for (let i = 0; i < questions.length; i += chunkSize) {
        const chunk = questions.slice(i, i + chunkSize);
        const batch = writeBatch(db);

        for (const q of chunk) {
          const docId = String(clampInt(q.id, 1, 999999999));
          batch.set(doc(db, 'adminQuestions', docId), {
            questionId: clampInt(q.id, 1, 999999999),
            orderIndex: clampInt(q.orderIndex, 1, 1000),
            section: q.section === 'Psychotest' ? 'Psychotest' : 'Kompetensi',
            category: normalizeCategory(q.category),
            subcategory: clampString(q.subcategory, 1, 120, 'Umum'),
            question: clampString(q.question, 3, 2000, 'Pertanyaan ujian'),
            optionA: clampString(q.options?.A || '', 1, 500, 'Pilihan A'),
            optionB: clampString(q.options?.B || '', 1, 500, 'Pilihan B'),
            optionC: clampString(q.options?.C || '', 1, 500, 'Pilihan C'),
            optionD: clampString(q.options?.D || '', 1, 500, 'Pilihan D'),
            correctAnswer:
              q.correctAnswer === 'A' ||
              q.correctAnswer === 'B' ||
              q.correctAnswer === 'C' ||
              q.correctAnswer === 'D'
                ? q.correctAnswer
                : 'A',
            updatedByUid: user.uid,
            updatedAt: serverTimestamp(),
          });
          synced += 1;
        }

        try {
          await batch.commit();
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.WRITE, 'adminQuestions');
          } catch (formatted) {
            setFirestoreError(formatted instanceof Error ? formatted.message : String(formatted));
            throw formatted;
          }
        }
      }

      if (staleIds.length > 0) {
        for (let i = 0; i < staleIds.length; i += chunkSize) {
          const chunk = staleIds.slice(i, i + chunkSize);
          const delBatch = writeBatch(db);
          for (const staleId of chunk) {
            delBatch.delete(doc(db, 'adminQuestions', staleId));
          }
          try {
            await delBatch.commit();
          } catch (error) {
            try {
              handleFirestoreError(error, OperationType.DELETE, 'adminQuestions');
            } catch (formatted) {
              setFirestoreError(formatted instanceof Error ? formatted.message : String(formatted));
              throw formatted;
            }
          }
        }
      }

      setLastSyncedAt(new Date().toISOString());
      setFirestoreError(null);
      return synced;
    },
    [user, isAdminAuthorized, cloudQuestionIds]
  );

  const syncAllToFirestore = useCallback(
    async (payload: {
      submissions: SubmissionSummary[];
      questions: AdminQuestion[];
      examConfig: ExamConfigStatus;
    }) => {
      if (!user || !isAdminAuthorized) {
        throw new Error('Silakan masuk dengan akun Google Administrator terlebih dahulu.');
      }
      setSyncing(true);
      try {
        await syncExamConfigToFirestore(payload.examConfig);
        const submissionsSynced = await syncSubmissionsToFirestore(payload.submissions, {
          pruneStale: true,
        });
        const questionsSynced = await syncQuestionsToFirestore(payload.questions);
        return { submissionsSynced, questionsSynced };
      } finally {
        setSyncing(false);
      }
    },
    [
      user,
      isAdminAuthorized,
      syncExamConfigToFirestore,
      syncSubmissionsToFirestore,
      syncQuestionsToFirestore,
    ]
  );

  const deleteCloudSubmission = useCallback(
    async (submissionId: number) => {
      if (!user || !isAdminAuthorized) return;
      const docId = String(clampInt(submissionId, 1, 999999999));
      const path = `submissions/${docId}`;
      try {
        await deleteDoc(doc(db, 'submissions', docId));
        setLastSyncedAt(new Date().toISOString());
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.DELETE, path);
        } catch (formatted) {
          setFirestoreError(formatted instanceof Error ? formatted.message : String(formatted));
          throw formatted;
        }
      }
    },
    [user, isAdminAuthorized]
  );

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        isAdminAuthorized,
        firestoreConnected,
        connectionError,
        authError,
        firestoreError,
        cloudExamConfig,
        cloudSubmissions,
        cloudQuestionCount,
        syncing,
        lastSyncedAt,
        signInWithGoogle,
        signOutFirebase,
        syncExamConfigToFirestore,
        syncSubmissionsToFirestore,
        syncQuestionsToFirestore,
        syncAllToFirestore,
        deleteCloudSubmission,
        recheckConnection,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase harus digunakan di dalam FirebaseProvider');
  }
  return ctx;
}
