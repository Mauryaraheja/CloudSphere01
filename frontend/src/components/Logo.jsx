export function LogoMark({ className = 'h-6 w-6', stroke = 'var(--bg)' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" fill="currentColor" />
      <g fill="none" stroke={stroke} strokeWidth="1.6">
        <circle cx="16" cy="16" r="9" />
        <ellipse cx="16" cy="16" rx="4" ry="9" />
        <path d="M7 16h18" />
      </g>
    </svg>
  );
}

export function Wordmark({ inverted = false }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark stroke={inverted ? 'var(--fg)' : 'var(--bg)'} />
      <span className="text-[15px] font-semibold tracking-tight">CloudSphere</span>
    </span>
  );
}
