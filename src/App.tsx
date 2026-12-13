import { Suspense, lazy, useEffect, useState, type ComponentProps } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { KcicSplashScreen } from './components/KcicSplashScreen.tsx';
import { ParticipantPortal } from './components/ParticipantPortal.tsx';
import { ThemeProvider } from './components/ThemeContext.tsx';
import { ToastProvider } from './components/Toast.tsx';
import { getLenisInstance, useSmoothScroll } from './hooks/useSmoothScroll.ts';
import type { AdminPortal as AdminPortalType } from './components/AdminPortal.tsx';

type AppMode = 'participant' | 'admin' | 'monitoring';

const LazyAdminShell = lazy(async () => {
  const [{ AdminPortal }, { FirebaseProvider }] = await Promise.all([
    import('./components/AdminPortal.tsx'),
    import('./components/FirebaseContext.tsx'),
  ]);
  const WrappedAdminPortal = (props: ComponentProps<typeof AdminPortalType>) => (
    <FirebaseProvider>
      <AdminPortal {...props} />
    </FirebaseProvider>
  );
  return { default: WrappedAdminPortal };
});

const LazyMonitoringDashboard = lazy(async () => {
  const { MonitoringDashboard } = await import('./components/MonitoringDashboard.tsx');
  return { default: MonitoringDashboard };
});

const PortalRouteFallback = () => (
  <div
    role="status"
    aria-live="polite"
    className="min-h-screen neo-canvas flex items-center justify-center p-6"
  >
    <div className="neo-card rounded-2xl px-6 py-5 flex items-center gap-3 text-sm font-bold text-[#071B49] dark:text-[#F4F7FF]">
      <span className="w-4 h-4 rounded-full border-2 border-[#1455B8] border-t-transparent animate-spin" />
      <span>Memuat modul sistem...</span>
    </div>
  </div>
);

function resolveInitialMode(): AppMode {
  if (typeof window !== 'undefined') {
    const path = window.location.pathname.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    if (path.startsWith('/monitoring') || hash.includes('monitoring')) {
      return 'monitoring';
    }
    if (path.startsWith('/admin') || hash.includes('admin')) {
      return 'admin';
    }
  }
  return 'participant';
}

export default function App() {
  const [mode, setMode] = useState<AppMode>(resolveInitialMode);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  useSmoothScroll();

  useEffect(() => {
    const onPopState = () => {
      setMode(resolveInitialMode());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const switchMode = (next: AppMode) => {
    setMode(next);
    const lenis = getLenisInstance();
    if (lenis) {
      lenis.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo({ top: 0 });
    }
    try {
      const targetPath =
        next === 'admin' ? '/admin' : next === 'monitoring' ? '/monitoring' : '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    } catch {
      // Ignore history pushState restrictions
    }
  };

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <MotionConfig reducedMotion="user">
          <ToastProvider>
            <KcicSplashScreen />
            <Suspense fallback={<PortalRouteFallback />}>
              <AnimatePresence mode="wait">
                {mode === 'monitoring' ? (
                  <motion.div
                    key="monitoring-dashboard"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <LazyMonitoringDashboard
                      token={adminToken}
                      onTokenChange={setAdminToken}
                      onOpenAdmin={() => switchMode('admin')}
                      onBackToParticipant={() => switchMode('participant')}
                    />
                  </motion.div>
                ) : mode === 'admin' ? (
                  <motion.div
                    key="admin-portal"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <LazyAdminShell
                      token={adminToken}
                      onTokenChange={setAdminToken}
                      onOpenMonitoring={() => switchMode('monitoring')}
                      onBackToParticipant={() => switchMode('participant')}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key="participant-portal"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <ParticipantPortal
                      onOpenAdmin={() => switchMode('admin')}
                      onOpenMonitoring={() => switchMode('monitoring')}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </Suspense>
          </ToastProvider>
        </MotionConfig>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
