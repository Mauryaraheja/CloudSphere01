import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { timeZoneName } from '../lib/format';
import { CommandPalette } from './CommandPalette';
import { CloseIcon, MenuIcon, MoonIcon, SunIcon } from './Icons';
import { Wordmark } from './Logo';

const LINKS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/history', label: 'History' },
  { to: '/alerts', label: 'Alerts' },
  { to: '/settings', label: 'Settings' },
  { to: '/profile', label: 'Profile' },
];

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export function Layout() {
  const { email } = useAuth();
  const { theme, toggle } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setMenuOpen(false), [location.pathname]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const linkClass = ({ isActive }) =>
    'relative px-1 py-5 text-sm transition-colors ' +
    (isActive
      ? 'text-fg after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-fg'
      : 'text-muted hover:text-fg');

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-fg focus:px-3 focus:py-2 focus:text-bg">
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <NavLink to="/" className="py-4" aria-label="CloudSphere home">
            <Wordmark />
          </NavLink>

          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex items-center gap-6">
              {LINKS.map((l) => (
                <li key={l.to}>
                  <NavLink to={l.to} end={l.end} className={linkClass}>
                    {l.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden h-8 items-center gap-3 border border-line px-2.5 text-xs text-muted transition-colors hover:border-fg hover:text-fg sm:flex"
              aria-label="Open command menu"
            >
              Jump to
              <kbd className="font-mono text-[10px]">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
            </button>
            <button
              type="button"
              onClick={toggle}
              className="flex h-8 w-8 items-center justify-center border border-line text-muted transition-colors hover:border-fg hover:text-fg"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </button>
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center border border-line md:hidden"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav id="mobile-nav" aria-label="Main" className="animate-fade-in border-t border-line md:hidden">
            <ul className="mx-auto max-w-6xl px-4 py-2 sm:px-6">
              {LINKS.map((l) => (
                <li key={l.to}>
                  <NavLink
                    to={l.to}
                    end={l.end}
                    className={({ isActive }) =>
                      'flex items-center justify-between border-b border-line py-3.5 text-base last:border-0 ' +
                      (isActive ? 'font-medium text-fg' : 'text-muted')
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {l.label}
                        {isActive && <span className="h-1.5 w-1.5 bg-fg" aria-hidden="true" />}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
            {email && <p className="mx-auto max-w-6xl truncate px-4 pb-4 font-mono text-xs text-muted sm:px-6">{email}</p>}
          </nav>
        )}
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-5 font-mono text-[11px] text-muted sm:flex-row sm:justify-between sm:px-6">
          <span>CloudSphere · AWS live · Azure and GCP simulated</span>
          <span>Times shown in {timeZoneName()}</span>
        </div>
      </footer>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
