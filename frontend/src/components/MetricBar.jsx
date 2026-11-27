import { METRIC_META, STATUS_TEXT, formatPct, metricStatus } from '../lib/format';

const FILL = { ok: 'bg-ok', near: 'bg-warn', over: 'bg-crit' };
const TEXT = { ok: 'text-fg', near: 'text-warn', over: 'text-crit' };

/** Label, value and a bar coloured by distance to the threshold (marked with a tick). */
export function MetricBar({ provider, metric, value, threshold }) {
  const status = metricStatus(value, threshold);
  const pct = Math.max(0, Math.min(100, value ?? 0));
  const label = METRIC_META[metric].label;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-muted">{label}</span>
        <span className="flex items-baseline gap-2">
          {status !== 'ok' && (
            <span className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${TEXT[status]}`}>
              {STATUS_TEXT[status]}
            </span>
          )}
          <span className={`font-mono text-xl font-medium ${TEXT[status]}`}>
            {formatPct(value, provider, metric)}
            <span className="ml-0.5 text-sm text-muted">%</span>
          </span>
        </span>
      </div>
      <div
        className="relative mt-2 h-1.5 bg-line"
        role="meter"
        aria-label={`${label} usage`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-valuetext={`${formatPct(value, provider, metric)}%, threshold ${threshold}%, ${STATUS_TEXT[status]}`}
      >
        <div className={`h-full ${FILL[status]} transition-[width] duration-500`} style={{ width: `${pct}%` }} />
        {threshold != null && (
          <div
            className="absolute -top-1 h-3.5 w-px bg-fg"
            style={{ left: `${threshold}%` }}
            title={`Threshold ${threshold}%`}
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );
}
