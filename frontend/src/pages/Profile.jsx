import { useState } from 'react';
import { getProfile } from '../api';
import { PageHeader } from '../components/PageHeader';
import { ErrorState, LoadingBlock, Skeleton, Spinner } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useResource } from '../hooks/useResource';
import { timeZoneName } from '../lib/format';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export default function Profile() {
  const res = useResource(() => getProfile(), []);
  const { logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [leaving, setLeaving] = useState(false);

  const onLogout = async () => {
    setLeaving(true);
    await logout();
  };

  return (
    <>
      <PageHeader eyebrow="Profile" title="Your account" />

      {res.status === 'loading' && <LoadingBlock label="Loading profile"><Skeleton className="h-44 max-w-2xl" /></LoadingBlock>}
      {res.status === 'error' && <ErrorState error={res.error} onRetry={res.reload} title="Could not load your profile" />}

      {res.status === 'success' && (
        <div className="max-w-2xl space-y-4">
          <section className="panel flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-fg font-mono text-lg font-semibold uppercase text-bg" aria-hidden="true">
                {res.data.email?.[0] ?? '?'}
              </div>
              <div className="min-w-0">
                <div className="eyebrow">Signed in as</div>
                <p className="mt-0.5 truncate font-mono text-base">{res.data.email}</p>
              </div>
            </div>
            <button type="button" className="btn btn-primary" onClick={onLogout} disabled={leaving}>
              {leaving ? (<><Spinner /> Signing out…</>) : 'Log out'}
            </button>
          </section>

          <section className="panel divide-y divide-line" aria-label="Preferences">
            <div className="flex items-center justify-between gap-4 p-5 sm:px-6">
              <div>
                <p className="font-medium">Appearance</p>
                <p className="text-sm text-muted">Currently {theme}. Saved on this device.</p>
              </div>
              <button type="button" className="btn btn-ghost" onClick={toggle}>Use {theme === 'dark' ? 'light' : 'dark'}</button>
            </div>
            <div className="flex items-center justify-between gap-4 p-5 sm:px-6">
              <div>
                <p className="font-medium">Time zone</p>
                <p className="text-sm text-muted">All times follow your device.</p>
              </div>
              <span className="font-mono text-sm">{timeZoneName()}</span>
            </div>
            <div className="flex items-center justify-between gap-4 p-5 sm:px-6">
              <div>
                <p className="font-medium">Command menu</p>
                <p className="text-sm text-muted">Jump to any page or provider from the keyboard.</p>
              </div>
              <kbd className="border border-line px-2 py-1 font-mono text-xs">{isMac ? '⌘ K' : 'Ctrl K'}</kbd>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
