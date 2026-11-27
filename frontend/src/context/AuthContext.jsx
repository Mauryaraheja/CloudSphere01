import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as api from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // status: 'checking' while restoring a session, then 'in', 'out' or 'unreachable'
  const [status, setStatus] = useState('checking');
  const [email, setEmail] = useState(null);
  const [notice, setNotice] = useState(null);

  const [restoreError, setRestoreError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  // Restore the session. Only a 401 means "signed out"; a network failure
  // shouldn't throw the user back to Login, so it gets its own retry screen.
  useEffect(() => {
    let alive = true;
    setStatus('checking');
    setRestoreError(null);
    api
      .getProfile()
      .then((p) => {
        if (!alive) return;
        setEmail(p.email);
        setStatus('in');
      })
      .catch((err) => {
        if (!alive) return;
        if (err?.status === 401) setStatus('out');
        else {
          setRestoreError(err);
          setStatus('unreachable');
        }
      });
    return () => { alive = false; };
  }, [attempt]);

  // Any 401 from api.js signs the user out and explains why on the Login page.
  useEffect(
    () =>
      api.onUnauthorized((err) => {
        setEmail(null);
        setStatus((s) => {
          if (s === 'in') setNotice(err.message || 'Your session has expired. Sign in again.');
          return 'out';
        });
      }),
    [],
  );

  const login = useCallback(async (emailInput, password) => {
    await api.login(emailInput, password);
    const profile = await api.getProfile();
    setEmail(profile.email);
    setNotice(null);
    setStatus('in');
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setEmail(null);
      setStatus('out');
    }
  }, []);

  const value = useMemo(
    () => ({
      status,
      email,
      notice,
      restoreError,
      login,
      logout,
      retryRestore: () => setAttempt((n) => n + 1),
      clearNotice: () => setNotice(null),
    }),
    [status, email, notice, restoreError, login, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
