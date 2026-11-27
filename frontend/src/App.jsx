import { Suspense, lazy } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { LogoMark } from './components/Logo';
import { ErrorState } from './components/States';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Alerts from './pages/Alerts';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
import Profile from './pages/Profile';
import Settings from './pages/Settings';

// Recharts is the heaviest dependency, so the History page loads on demand.
const History = lazy(() => import('./pages/History'));

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status">
      <LogoMark className="h-8 w-8 animate-pulse" />
      <span className="sr-only">Restoring your session…</span>
    </div>
  );
}

function Unreachable() {
  const { restoreError, retryRestore } = useAuth();
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
      <LogoMark className="mb-8 h-8 w-8" />
      <ErrorState error={restoreError} onRetry={retryRestore} title="Can't reach CloudSphere" />
    </div>
  );
}

function RequireAuth({ children }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'checking') return <Splash />;
  if (status === 'unreachable') return <Unreachable />;
  if (status !== 'in') return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              element={
                <RequireAuth>
                  <Layout />
                </RequireAuth>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="history" element={<Navigate to="/history/aws" replace />} />
              <Route
                path="history/:provider"
                element={
                  <Suspense fallback={<div className="skeleton h-[480px]" role="status" aria-label="Loading" />}>
                    <History />
                  </Suspense>
                }
              />
              <Route path="alerts" element={<Alerts />} />
              <Route path="settings" element={<Settings />} />
              <Route path="profile" element={<Profile />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </HashRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
