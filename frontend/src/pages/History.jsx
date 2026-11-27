import { useMemo, useState } from 'react';
import { Navigate, NavLink, useParams, useSearchParams } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getHistory, getSettings } from '../api';
import { SimulatedBadge } from '../components/Badges';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, LoadingBlock, Skeleton } from '../components/States';
import { useResource } from '../hooks/useResource';
import { useThemeColors } from '../hooks/useThemeColors';
import { METRICS, METRIC_META, PROVIDERS, PROVIDER_META, formatPct, formatTime, toDate } from '../lib/format';

const RANGES = [1, 6, 24];

// Monochrome series told apart by stroke pattern, not hue.
const SERIES = {
  cpu: { dash: undefined, width: 1.5, tone: 'fg' },
  memory: { dash: '6 4', width: 1.5, tone: 'fg' },
  storage: { dash: '0.5 3.5', width: 2.25, tone: 'fg', cap: 'round' },
};

function Swatch({ metric, color }) {
  const s = SERIES[metric];
  return (
    <svg width="22" height="8" aria-hidden="true">
      <line x1="0" y1="4" x2="22" y2="4" stroke={color} strokeWidth={s.width + 0.25} strokeDasharray={s.dash} strokeLinecap={s.cap} />
    </svg>
  );
}

function ChartTooltip({ active, payload, label, provider, colors }) {
  if (!active || !payload?.length) return null;
  const d = toDate(label);
  return (
    <div className="border border-fg bg-surface px-3 py-2 shadow-[4px_4px_0_0_var(--fg)]">
      <div className="font-mono text-[11px] text-muted">
        {d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · {formatTime(label)}
      </div>
      <table className="mt-1.5 font-mono text-xs">
        <tbody>
          {payload.map((p) => (
            <tr key={p.dataKey}>
              <td className="pr-2"><Swatch metric={p.dataKey} color={colors[SERIES[p.dataKey].tone]} /></td>
              <td className="pr-4 text-muted">{METRIC_META[p.dataKey].label}</td>
              <td className="text-right font-medium">{formatPct(p.value, provider, p.dataKey)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function stats(points, key) {
  if (!points.length) return null;
  let min = Infinity, max = -Infinity, sum = 0;
  for (const p of points) {
    min = Math.min(min, p[key]);
    max = Math.max(max, p[key]);
    sum += p[key];
  }
  return { min, max, avg: sum / points.length, last: points[points.length - 1][key] };
}

export default function History() {
  const { provider } = useParams();
  const [params, setParams] = useSearchParams();
  const hours = RANGES.includes(Number(params.get('range'))) ? Number(params.get('range')) : 6;
  const [hidden, setHidden] = useState(() => new Set());
  const colors = useThemeColors();

  const valid = PROVIDERS.includes(provider);
  const res = useResource(
    async () => {
      if (!valid) return null;
      const [points, settings] = await Promise.all([getHistory(provider, hours), getSettings()]);
      return { points, settings };
    },
    [provider, hours, valid],
  );

  const summary = useMemo(
    () => (res.data ? Object.fromEntries(METRICS.map((k) => [k, stats(res.data.points, k)])) : null),
    [res.data],
  );

  if (!valid) return <Navigate to="/history/aws" replace />;
  const meta = PROVIDER_META[provider];

  const toggle = (k) =>
    setHidden((h) => {
      const next = new Set(h);
      next.has(k) ? next.delete(k) : next.add(k);
      return next;
    });

  const xTicks = hours === 1 ? 6 : hours === 6 ? 6 : 8;

  return (
    <>
      <PageHeader
        eyebrow="History"
        title={
          <span className="flex flex-wrap items-center gap-3">
            {meta.name} <span className="text-muted">· last {hours}h</span>
            {meta.simulated && <SimulatedBadge />}
          </span>
        }
      >
        {meta.full}. One reading per minute, shown in your local time.
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Provider" className="flex border border-line">
          {PROVIDERS.map((p) => (
            <NavLink
              key={p}
              to={{ pathname: `/history/${p}`, search: `?range=${hours}` }}
              className={({ isActive }) =>
                'flex-1 px-4 py-2 text-center text-sm transition-colors sm:flex-none ' +
                (isActive ? 'bg-fg text-bg' : 'text-muted hover:text-fg')
              }
            >
              {PROVIDER_META[p].name}
            </NavLink>
          ))}
        </nav>
        <div role="group" aria-label="Time range" className="flex border border-line">
          {RANGES.map((h) => (
            <button
              key={h}
              type="button"
              aria-pressed={hours === h}
              onClick={() => setParams({ range: String(h) }, { replace: true })}
              className={
                'flex-1 px-4 py-2 font-mono text-sm transition-colors sm:flex-none ' +
                (hours === h ? 'bg-fg text-bg' : 'text-muted hover:text-fg')
              }
            >
              {h} h
            </button>
          ))}
        </div>
      </div>

      {res.status === 'loading' && (
        <LoadingBlock label="Loading history">
          <Skeleton className="h-[420px]" />
          <div className="mt-4 grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>
        </LoadingBlock>
      )}

      {res.status === 'error' && <ErrorState error={res.error} onRetry={res.reload} title="Could not load history" />}

      {res.status === 'success' && res.data.points.length === 0 && (
        <EmptyState title="No readings in this range" body={`${meta.name} has not reported any metrics in the last ${hours} hours. Try a longer range or check back shortly.`} />
      )}

      {res.status === 'success' && res.data.points.length > 0 && (
        <>
          <section className="panel p-4 sm:p-6" aria-label={`${meta.name} metrics chart`}>
            <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Show or hide lines">
              {METRICS.map((k) => {
                const on = !hidden.has(k);
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(k)}
                    className={
                      'flex items-center gap-2 border px-2.5 py-1.5 text-xs transition-colors ' +
                      (on ? 'border-fg' : 'border-line text-faint line-through')
                    }
                  >
                    <Swatch metric={k} color={on ? colors[SERIES[k].tone] : colors.faint} />
                    {METRIC_META[k].label}
                  </button>
                );
              })}
              <span className="ml-auto hidden font-mono text-[10px] uppercase tracking-wider text-muted sm:block">
                Grey dashed lines: your thresholds
              </span>
            </div>

            <div className="h-[300px] sm:h-[380px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.data.points} margin={{ top: 8, right: 20, bottom: 0, left: -12 }}>
                  <CartesianGrid vertical={false} stroke={colors.line} />
                  <XAxis
                    dataKey="timestamp"
                    type="number"
                    domain={['dataMin', 'dataMax']}
                    tickCount={xTicks}
                    tickFormatter={(t) => formatTime(t)}
                    stroke={colors.line}
                    tick={{ fill: colors.muted, fontSize: 11, fontFamily: 'var(--font-mono)' }}
                    tickLine={false}
                    minTickGap={32}
                    padding={{ left: 12, right: 4 }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    ticks={[0, 25, 50, 75, 100]}
                    tickFormatter={(v) => `${v}%`}
                    stroke="transparent"
                    tick={{ fill: colors.muted, fontSize: 11, fontFamily: 'var(--font-mono)' }}
                    tickLine={false}
                  />
                  <Tooltip
                    content={<ChartTooltip provider={provider} colors={colors} />}
                    cursor={{ stroke: colors.fg, strokeWidth: 1, strokeDasharray: '2 2' }}
                    isAnimationActive={false}
                  />
                  {METRICS.filter((k) => !hidden.has(k)).map((k) => (
                    <ReferenceLine
                      key={`ref-${k}`}
                      y={res.data.settings[METRIC_META[k].settingKey]}
                      stroke={colors.faint}
                      strokeDasharray="3 4"
                      ifOverflow="extendDomain"
                    />
                  ))}
                  {METRICS.map((k) => (
                    <Line
                      key={k}
                      dataKey={k}
                      name={METRIC_META[k].label}
                      hide={hidden.has(k)}
                      type="monotone"
                      dot={false}
                      activeDot={{ r: 3, fill: colors.surface, stroke: colors[SERIES[k].tone], strokeWidth: 1.5 }}
                      stroke={colors[SERIES[k].tone]}
                      strokeWidth={SERIES[k].width}
                      strokeDasharray={SERIES[k].dash}
                      strokeLinecap={SERIES[k].cap}
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section aria-label="Range summary" className="mt-4 grid gap-px border border-line bg-line sm:grid-cols-3">
            {METRICS.map((k) => {
              const s = summary[k];
              const threshold = res.data.settings[METRIC_META[k].settingKey];
              return (
                <div key={k} className="bg-surface p-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <Swatch metric={k} color={colors[SERIES[k].tone]} /> {METRIC_META[k].label}
                    </span>
                    <span className="font-mono text-[11px] text-muted">limit {threshold}%</span>
                  </div>
                  <dl className="mt-3 grid grid-cols-4 gap-2 font-mono">
                    {[['Now', s.last], ['Min', s.min], ['Avg', s.avg], ['Max', s.max]].map(([label, v]) => (
                      <div key={label}>
                        <dt className="text-[10px] uppercase tracking-wider text-muted">{label}</dt>
                        <dd className={`mt-0.5 text-sm ${v > threshold ? 'text-crit' : ''}`}>{formatPct(v, provider, k)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              );
            })}
          </section>
        </>
      )}
    </>
  );
}
