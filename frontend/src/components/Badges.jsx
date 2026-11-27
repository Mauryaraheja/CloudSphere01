export function SimulatedBadge() {
  return (
    <span
      className="inline-flex h-5 items-center border border-dashed border-muted px-1.5 font-mono text-[10px] uppercase tracking-wider text-muted"
      title="Azure and GCP values are simulated, not read from a live account"
    >
      Simulated
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const critical = severity === 'critical';
  return (
    <span
      className={
        'inline-flex h-5 shrink-0 items-center px-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider ' +
        (critical ? 'bg-crit text-white dark:text-black' : 'border border-warn text-warn')
      }
    >
      {critical ? 'Critical' : 'Warning'}
    </span>
  );
}

const STATUS_STYLE = {
  ok: { dot: 'bg-ok', text: 'Nominal' },
  near: { dot: 'bg-warn', text: 'Near limit' },
  over: { dot: 'bg-crit', text: 'Over limit' },
};

export function StatusPill({ status }) {
  const s = STATUS_STYLE[status];
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted">
      <span className={`h-1.5 w-1.5 ${s.dot}`} aria-hidden="true" />
      {s.text}
    </span>
  );
}
