const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'square', 'aria-hidden': true };

export const MenuIcon = (p) => (
  <svg viewBox="0 0 20 20" className="h-5 w-5" {...base} {...p}><path d="M3 6h14M3 10h14M3 14h14" /></svg>
);
export const CloseIcon = (p) => (
  <svg viewBox="0 0 20 20" className="h-5 w-5" {...base} {...p}><path d="M5 5l10 10M15 5L5 15" /></svg>
);
export const SunIcon = (p) => (
  <svg viewBox="0 0 20 20" className="h-4 w-4" {...base} {...p}>
    <circle cx="10" cy="10" r="3.5" />
    <path d="M10 1.5v2M10 16.5v2M1.5 10h2M16.5 10h2M4 4l1.4 1.4M14.6 14.6L16 16M4 16l1.4-1.4M14.6 5.4L16 4" />
  </svg>
);
export const MoonIcon = (p) => (
  <svg viewBox="0 0 20 20" className="h-4 w-4" {...base} {...p}><path d="M16.5 12.5A7 7 0 0 1 7.5 3.5a7 7 0 1 0 9 9z" /></svg>
);
export const ArrowIcon = (p) => (
  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" {...base} {...p}><path d="M3 8h10M9 4l4 4-4 4" /></svg>
);
export const RefreshIcon = (p) => (
  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" {...base} {...p}><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" /></svg>
);
