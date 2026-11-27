import { Link } from 'react-router-dom';
import { getHistory, getMetrics, getSettings } from '../api';
import { SimulatedBadge, StatusPill } from '../components/Badges';
import { ArrowIcon, RefreshIcon } from '../components/Icons';
import { MetricBar } from '../components/MetricBar';
import { PageHeader } from '../components/PageHeader';
import { Sparkline } from '../components/Sparkline';
import { EmptyState, ErrorState, LoadingBlock, Skeleton, Spinner } from '../components/States';
import { useNow } from '../hooks/useNow';
import { useResource } from '../hooks/useResource';
import { METRICS, METRIC_META, PROVIDERS, PROVIDER_META, formatTime, metricStatus } from '../lib/format';

const REFRESH_MS = 60_000;
const RANK = { ok: 0, near: 1, over: 2 };

function providerStatus(m, settings) {
  return METRICS.reduce((worst, k) => {
    const s = metricStatus(m[k], settings[METRIC_META[k].settingKey]);
    return RANK[s] > RANK[worst] ? s : worst;
  }, 'ok');
}

function ProviderCard({ provider, metrics, settings, index }) {
  const meta = PROVIDER_META[provider];
  const status = providerStatus(metrics, settings);
  const spark = useResource(() => getHistory(provider, 1), [provider], { intervalMs: REFRESH_MS });

  return (
    <Link
      to={`/history/${provider}`}
      className={
        'group animate-fade-in panel flex flex-col p-5 transition-colors sm:p-6 ' +
        (status === 'over' ? 'border-crit ring-1 ring-crit' : 'hover:border-fg')
      }
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-semibold tracking-tight">{meta.name}</h2>
            {meta.simulated && <SimulatedBadge />}
          </div>
          <p className="mt-0.5 text-xs text-muted">{meta.full}</p>
        </div>
        <StatusPill status={status} />
      </div>

      <div className="mt-6 space-y-5">
        {METRICS.map((k) => (
          <MetricBar key={k} provider={provider} metric={k} value={metrics[k]} threshold={settings[METRIC_META[k].settingKey]} />
        ))}
      </div>

      <div className="mt-6 border-t border-line pt-4">
        <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted">
          <span>CPU · last hour</span>
          <span className="flex items-center gap-1 transition-colors group-hover:text-fg">
            History <ArrowIcon className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
        {spark.data ? (
          <Sparkline points={spark.data} threshold={settings.cpuThreshold} className="text-fg" />
        ) : (
          <div className={spark.status === 'loading' ? 'skeleton h-10' : 'h-10'} />
        )}
      </div>
    </Link>
  );
}

function Countdown({ updatedAt, refreshing }) {
  const now = useNow(1000);
  if (refreshing) return <span className="inline-flex items-center gap-1.5"><Spinner className="h-3 w-3" /> refreshing</span>;
  if (!updatedAt) return null;
  const left = Math.max(0, Math.ceil((updatedAt + REFRESH_MS - now) / 1000));
  return <span>next in {left}s</span>;
}

function Summary({ metrics, settings }) {
  let over = 0;
  let near = 0;
  for (const p of Object.values(metrics)) {
    for (const k of METRICS) {
      const s = metricStatus(p[k], settings[METRIC_META[k].settingKey]);
      if (s === 'over') over++;
      if (s === 'near') near++;
    }
  }
  const total = Object.keys(metrics).length * METRICS.length;
  const cells = [
    ['Providers reporting', `${Object.keys(metrics).length}/3`, ''],
    ['Over threshold', over, over ? 'text-crit' : ''],
    ['Near threshold', near, near ? 'text-warn' : ''],
    ['Within limits', total - over - near, ''],
  ];
  return (
    <dl className="mb-6 grid grid-cols-2 border-l border-t border-line sm:grid-cols-4">
      {cells.map(([k, v, cls]) => (
        <div key={k} className="border-b border-r border-line px-4 py-3">
          <dt className="eyebrow">{k}</dt>
          <dd className={`mt-1 font-mono text-2xl font-medium ${cls}`}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function Dashboard() {
  const res = useResource(
    async () => {
      const [metrics, settings] = await Promise.all([getMetrics(), getSettings()]);
      return { metrics, settings };
    },
    [],
    { intervalMs: REFRESH_MS },
  );

  const providers = res.data ? PROVIDERS.filter((p) => res.data.metrics[p]) : [];

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="Fleet health"
        actions={
          <button type="button" className="btn btn-ghost" onClick={res.refresh} disabled={res.status === 'loading' || res.refreshing}>
            <RefreshIcon className={`h-3.5 w-3.5 ${res.refreshing ? 'animate-spin' : ''}`} /> Refresh now
          </button>
        }
      >
        <span className="font-mono text-xs" aria-live="polite">
          {res.updatedAt ? (
            <>
              Last updated {formatTime(Math.floor(res.updatedAt / 1000), { seconds: true })}
              <span className="mx-2 text-faint">/</span>
              <Countdown updatedAt={res.updatedAt} refreshing={res.refreshing} />
            </>
          ) : (
            'Loading latest readings…'
          )}
        </span>
        {res.error && res.data && (
          <span className="ml-3 font-mono text-xs text-crit">Last refresh failed. Showing previous readings.</span>
        )}
      </PageHeader>

      {res.status === 'loading' && !res.data && (
        <LoadingBlock label="Loading provider metrics">
          <Skeleton className="mb-6 h-[74px]" />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[380px]" />)}
          </div>
        </LoadingBlock>
      )}

      {res.status === 'error' && <ErrorState error={res.error} onRetry={res.reload} title="Could not load provider metrics" />}

      {res.status === 'success' && providers.length === 0 && (
        <EmptyState
          title="No providers reporting yet"
          body="Once AWS, Azure or GCP send their first reading, each one gets a card here. This page checks again every minute."
        />
      )}

      {res.data && providers.length > 0 && (
        <>
          <Summary metrics={res.data.metrics} settings={res.data.settings} />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {providers.map((p, i) => (
              <ProviderCard key={p} index={i} provider={p} metrics={res.data.metrics[p]} settings={res.data.settings} />
            ))}
          </div>
          <p className="mt-4 font-mono text-[11px] text-muted">
            Bar colour: green below, amber within 10 points of, red above the threshold (marked by the tick). Change
            thresholds in <Link to="/settings" className="underline underline-offset-2 hover:text-fg">Settings</Link>.
          </p>
        </>
      )}
    </>
  );
}
