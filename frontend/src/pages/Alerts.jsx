import { Link, useSearchParams } from 'react-router-dom';
import { getAlerts } from '../api';
import { SeverityBadge, SimulatedBadge } from '../components/Badges';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, LoadingBlock, Skeleton, Spinner } from '../components/States';
import { useNow } from '../hooks/useNow';
import { useResource } from '../hooks/useResource';
import { METRIC_META, PROVIDERS, PROVIDER_META, formatDateTime, formatPct, formatRelative } from '../lib/format';

const FILTERS = ['all', ...PROVIDERS];

function AlertRow({ alert, now }) {
  const p = PROVIDER_META[alert.cloudProvider];
  const over = alert.value - alert.threshold;
  const critical = alert.severity === 'critical';
  return (
    <li className={`grid gap-3 border-b border-line px-4 py-4 last:border-b-0 sm:grid-cols-[88px_1fr_auto] sm:items-center sm:gap-6 sm:px-5 ${critical ? 'border-l-2 border-l-crit' : 'border-l-2 border-l-transparent'}`}>
      <div><SeverityBadge severity={alert.severity} /></div>

      <div className="min-w-0">
        <p className="font-medium">{alert.message}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] uppercase tracking-wider text-muted">
          <Link to={`/history/${alert.cloudProvider}`} className="text-fg underline-offset-2 hover:underline">{p.name}</Link>
          {p.simulated && <SimulatedBadge />}
          <span aria-hidden="true">/</span>
          <span>{METRIC_META[alert.metric].label}</span>
          <span aria-hidden="true">/</span>
          <span>
            {formatPct(alert.value, alert.cloudProvider, alert.metric)}% vs {alert.threshold}%
            <span className={critical ? 'text-crit' : 'text-warn'}> (+{over.toFixed(1)})</span>
          </span>
        </p>
      </div>

      <div className="font-mono text-xs sm:text-right">
        <time dateTime={new Date(alert.timestamp * 1000).toISOString()}>{formatDateTime(alert.timestamp)}</time>
        <div className="text-muted">{formatRelative(alert.timestamp, now)}</div>
      </div>
    </li>
  );
}

export default function Alerts() {
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.includes(params.get('provider')) ? params.get('provider') : 'all';
  const now = useNow(30_000);
  const res = useResource(() => getAlerts(filter === 'all' ? undefined : filter, 20), [filter], { intervalMs: 60_000 });

  const critical = res.data?.filter((a) => a.severity === 'critical').length ?? 0;
  const warning = res.data ? res.data.length - critical : 0;

  return (
    <>
      <PageHeader
        eyebrow="Alerts"
        title="Recent alerts"
        actions={res.refreshing && <span className="flex items-center gap-2 font-mono text-xs text-muted"><Spinner className="h-3 w-3" /> Refreshing</span>}
      >
        The 20 most recent threshold breaches, newest first. Updates every minute.
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="group" aria-label="Filter by provider" className="flex border border-line">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setParams(f === 'all' ? {} : { provider: f }, { replace: true })}
              className={'flex-1 px-4 py-2 text-sm transition-colors sm:flex-none ' + (filter === f ? 'bg-fg text-bg' : 'text-muted hover:text-fg')}
            >
              {f === 'all' ? 'All' : PROVIDER_META[f].name}
            </button>
          ))}
        </div>
        {res.data?.length > 0 && (
          <p className="font-mono text-xs text-muted" aria-live="polite">
            <span className="text-crit">{critical} critical</span>
            <span className="mx-2 text-faint">/</span>
            <span className="text-warn">{warning} warning</span>
          </p>
        )}
      </div>

      {res.status === 'loading' && (
        <LoadingBlock label="Loading alerts">
          <div className="panel">{[0, 1, 2, 3].map((i) => <div key={i} className="border-b border-line p-4 last:border-0"><Skeleton className="h-10" /></div>)}</div>
        </LoadingBlock>
      )}

      {res.status === 'error' && <ErrorState error={res.error} onRetry={res.reload} title="Could not load alerts" />}

      {res.status === 'success' && res.data.length === 0 && (
        <EmptyState
          title="No alerts yet"
          body={filter === 'all' ? 'When a metric crosses its threshold, it shows up here.' : `${PROVIDER_META[filter].name} has not crossed any threshold recently.`}
        />
      )}

      {res.status === 'success' && res.data.length > 0 && (
        <ol className="panel animate-fade-in" aria-label="Alerts, newest first">
          {res.data.map((a) => <AlertRow key={a.alertId} alert={a} now={now} />)}
        </ol>
      )}
    </>
  );
}
