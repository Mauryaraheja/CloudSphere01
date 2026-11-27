import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Loads data through an api.js function and tracks loading / error / success.
 * With `intervalMs`, it refreshes quietly on that interval and stops when the
 * component unmounts (i.e. when the user leaves the page).
 */
export function useResource(loader, deps = [], { intervalMs } = {}) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null, updatedAt: null });
  const [refreshing, setRefreshing] = useState(false);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const requestId = useRef(0);

  const load = useCallback(async ({ silent = false } = {}) => {
    const id = ++requestId.current;
    if (silent) setRefreshing(true);
    else setState((s) => ({ ...s, status: 'loading', error: null }));
    try {
      const data = await loaderRef.current();
      if (id !== requestId.current) return;
      setState({ status: 'success', data, error: null, updatedAt: Date.now() });
    } catch (error) {
      if (id !== requestId.current || error?.status === 401) return; // 401 is handled by AuthContext
      setState((s) =>
        silent && s.data
          ? { ...s, error } // keep showing the last good data, flag the failed refresh
          : { status: 'error', data: null, error, updatedAt: s.updatedAt },
      );
    } finally {
      if (id === requestId.current) setRefreshing(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    load();
    if (!intervalMs) return () => { requestId.current++; };
    const timer = setInterval(() => load({ silent: true }), intervalMs);
    return () => {
      clearInterval(timer);
      requestId.current++; // ignore responses that land after leaving the page
    };
  }, [load, intervalMs]);

  return {
    ...state,
    refreshing,
    reload: () => load(),
    refresh: () => load({ silent: true }),
  };
}
