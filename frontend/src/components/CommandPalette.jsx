import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

/** Cmd/Ctrl+K quick switcher. Every command is reachable with the keyboard. */
export function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const returnFocus = useRef(null);

  const commands = useMemo(
    () => [
      { group: 'Go to', label: 'Dashboard', hint: 'Overview of all providers', run: () => navigate('/') },
      { group: 'Go to', label: 'History · AWS', hint: 'CPU, memory, storage over time', run: () => navigate('/history/aws') },
      { group: 'Go to', label: 'History · Azure', hint: 'Simulated', run: () => navigate('/history/azure') },
      { group: 'Go to', label: 'History · GCP', hint: 'Simulated', run: () => navigate('/history/gcp') },
      { group: 'Go to', label: 'Alerts', hint: 'Recent threshold breaches', run: () => navigate('/alerts') },
      { group: 'Go to', label: 'Settings', hint: 'Alert thresholds', run: () => navigate('/settings') },
      { group: 'Go to', label: 'Profile', hint: 'Account', run: () => navigate('/profile') },
      { group: 'Actions', label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme', run: toggle },
      { group: 'Actions', label: 'Sign out', run: logout },
    ],
    [navigate, theme, toggle, logout],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => `${c.label} ${c.hint ?? ''} ${c.group}`.toLowerCase().includes(q));
  }, [commands, query]);

  useEffect(() => {
    if (!open) return;
    returnFocus.current = document.activeElement;
    setQuery('');
    setActive(0);
    return () => returnFocus.current?.focus?.();
  }, [open]);

  useEffect(() => setActive(0), [query]);

  if (!open) return null;

  const run = (cmd) => {
    onClose();
    cmd.run();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(results.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Enter' && results[active]) { e.preventDefault(); run(results[active]); }
    else if (e.key === 'Tab') e.preventDefault(); // keep focus in the dialog
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]" onKeyDown={onKeyDown}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command menu"
        className="animate-fade-in relative w-full max-w-lg border border-fg bg-surface shadow-[8px_8px_0_0_var(--fg)]"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <span className="font-mono text-sm text-muted" aria-hidden="true">&gt;</span>
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page or run a command"
            aria-label="Search commands"
            role="combobox"
            aria-expanded="true"
            aria-controls="cmd-list"
            aria-activedescendant={results[active] ? `cmd-${active}` : undefined}
            className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-faint"
          />
          <kbd className="font-mono text-[10px] text-muted">ESC</kbd>
        </div>
        <ul id="cmd-list" role="listbox" className="max-h-80 overflow-y-auto py-1">
          {results.length === 0 && <li className="px-4 py-6 text-sm text-muted">No matches for "{query}"</li>}
          {results.map((c, i) => (
            <li
              key={c.label}
              id={`cmd-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => run(c)}
              className={
                'flex cursor-pointer items-center justify-between gap-4 px-4 py-2.5 text-sm ' +
                (i === active ? 'bg-fg text-bg' : '')
              }
            >
              <span>{c.label}</span>
              <span className={`truncate font-mono text-[11px] ${i === active ? 'opacity-70' : 'text-muted'}`}>
                {c.hint ?? c.group}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex gap-4 border-t border-line px-4 py-2 font-mono text-[10px] uppercase tracking-wider text-muted">
          <span>↑↓ move</span>
          <span>↵ open</span>
          <span>esc close</span>
        </div>
      </div>
    </div>
  );
}
