import { useEffect, useMemo, useState } from 'react';
import { getMetrics, getSettings, updateSettings } from '../api';
import { PageHeader } from '../components/PageHeader';
import { ErrorState, LoadingBlock, Skeleton, Spinner } from '../components/States';
import { useResource } from '../hooks/useResource';
import { METRICS, METRIC_META, PROVIDERS, PROVIDER_META, formatPct, metricStatus } from '../lib/format';

const HINT = 'Alert when above this %';

function validate(raw) {
  if (String(raw).trim() === '') return 'Enter a number';
  const n = Number(raw);
  if (!Number.isFinite(n)) return 'Enter a number';
  if (n < 1 || n > 100) return 'Must be between 1 and 100';
  return null;
}

const DOT = { ok: 'bg-ok', near: 'bg-warn', over: 'bg-crit' };

function Preview({ metrics, draft }) {
  const providers = PROVIDERS.filter((p) => metrics[p]);
  let alerting = 0;
  const rows = providers.map((p) =>
    METRICS.map((k) => {
      const t = Number(draft[METRIC_META[k].settingKey]);
      const s = validate(draft[METRIC_META[k].settingKey]) ? 'ok' : metricStatus(metrics[p][k], t);
      if (s === 'over') alerting++;
      return { p, k, s, v: metrics[p][k] };
    }),
  );
  return (
    <aside className="panel p-5" aria-label="Preview against current readings">
      <div className="eyebrow">Preview</div>
      <p className="mt-2 text-sm">
        With these limits, <span className="font-mono font-semibold">{alerting}</span> of{' '}
        <span className="font-mono">{providers.length * METRICS.length}</span> current readings would raise an alert.
      </p>
      <table className="mt-4 w-full font-mono text-xs">
        <thead>
          <tr className="text-left text-[10px] uppercase tracking-wider text-muted">
            <th className="pb-2 font-normal">Provider</th>
            {METRICS.map((k) => <th key={k} className="pb-2 text-right font-normal">{METRIC_META[k].label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={providers[i]} className="border-t border-line">
              <td className="py-2">{PROVIDER_META[providers[i]].name}</td>
              {cells.map((c) => (
                <td key={c.k} className="py-2 text-right">
                  <span className="inline-flex items-center gap-1.5">
                    {formatPct(c.v, c.p, c.k)}
                    <span className={`h-1.5 w-1.5 ${DOT[c.s]}`} aria-label={c.s === 'over' ? 'would alert' : c.s === 'near' ? 'near' : 'ok'} />
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </aside>
  );
}

export default function Settings() {
  const res = useResource(async () => {
    const [settings, metrics] = await Promise.all([getSettings(), getMetrics()]);
    return { settings, metrics };
  }, []);

  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null); // { type: 'success' | 'error', text }

  useEffect(() => {
    if (res.data) {
      setSaved(res.data.settings);
      setDraft(Object.fromEntries(Object.entries(res.data.settings).map(([k, v]) => [k, String(v)])));
    }
  }, [res.data]);

  const errors = useMemo(
    () => (draft ? Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, validate(v)])) : {}),
    [draft],
  );
  const changes = useMemo(() => {
    if (!draft || !saved) return {};
    return Object.fromEntries(Object.entries(draft).filter(([k, v]) => !validate(v) && Number(v) !== saved[k]).map(([k, v]) => [k, Number(v)]));
  }, [draft, saved]);

  const dirty = draft && saved && Object.entries(draft).some(([k, v]) => String(saved[k]) !== String(v).trim());
  const invalid = Object.values(errors).some(Boolean);
  const canSave = dirty && !invalid && Object.keys(changes).length > 0 && !saving;

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    setResult(null);
    try {
      const next = await updateSettings(changes);
      setSaved(next);
      setDraft(Object.fromEntries(Object.entries(next).map(([k, v]) => [k, String(v)])));
      setResult({ type: 'success', text: `Saved. ${Object.keys(changes).length} threshold${Object.keys(changes).length > 1 ? 's' : ''} updated.` });
    } catch (err) {
      setResult({ type: 'error', text: err.message || 'Could not save thresholds.' });
    } finally {
      setSaving(false);
    }
  };

  const onReset = () => {
    setDraft(Object.fromEntries(Object.entries(saved).map(([k, v]) => [k, String(v)])));
    setResult(null);
  };

  return (
    <>
      <PageHeader eyebrow="Settings" title="Alert thresholds">
        A reading above its threshold raises an alert and turns its bar red. Within 10 points it turns amber.
      </PageHeader>

      {res.status === 'loading' && (
        <LoadingBlock label="Loading settings">
          <div className="grid gap-6 lg:grid-cols-[1fr_380px]"><Skeleton className="h-[360px]" /><Skeleton className="h-[260px]" /></div>
        </LoadingBlock>
      )}
      {res.status === 'error' && <ErrorState error={res.error} onRetry={res.reload} title="Could not load settings" />}

      {res.status === 'success' && draft && (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
          <form onSubmit={onSubmit} className="panel" noValidate>
            <div className="divide-y divide-line">
              {METRICS.map((m) => {
                const key = METRIC_META[m].settingKey;
                const err = errors[key];
                const changed = String(saved[key]) !== String(draft[key]).trim();
                return (
                  <div key={key} className="grid gap-3 p-5 sm:grid-cols-[1fr_180px] sm:items-center sm:p-6">
                    <div>
                      <label htmlFor={key} className="flex items-center gap-2 font-medium">
                        {METRIC_META[m].label} threshold
                        {changed && !err && <span className="font-mono text-[10px] uppercase tracking-wider text-muted">· edited (was {saved[key]})</span>}
                      </label>
                      <p id={`${key}-hint`} className="mt-1 text-sm text-muted">{HINT}</p>
                    </div>
                    <div>
                      <div className="relative">
                        <input
                          id={key}
                          name={key}
                          type="number"
                          inputMode="decimal"
                          min={1}
                          max={100}
                          step="any"
                          value={draft[key]}
                          onChange={(e) => { setDraft((d) => ({ ...d, [key]: e.target.value })); setResult(null); }}
                          className="field pr-8 text-right font-mono text-lg"
                          aria-invalid={err ? 'true' : undefined}
                          aria-describedby={`${key}-hint${err ? ` ${key}-err` : ''}`}
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted">%</span>
                      </div>
                      {err && <p id={`${key}-err`} className="mt-1.5 text-xs text-crit">{err}</p>}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-line p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div aria-live="polite" className="text-sm sm:min-h-5">
                {result && (
                  <p role={result.type === 'error' ? 'alert' : 'status'} className={`flex items-center gap-2 ${result.type === 'error' ? 'text-crit' : 'text-ok'}`}>
                    <span className={`h-1.5 w-1.5 ${result.type === 'error' ? 'bg-crit' : 'bg-ok'}`} aria-hidden="true" />
                    {result.text}
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn btn-ghost flex-1 sm:flex-none" onClick={onReset} disabled={!dirty || saving}>Reset</button>
                <button type="submit" className="btn btn-primary flex-1 sm:flex-none sm:min-w-28" disabled={!canSave}>
                  {saving ? (<><Spinner /> Saving…</>) : 'Save'}
                </button>
              </div>
            </div>
          </form>

          <Preview metrics={res.data.metrics} draft={draft} />
        </div>
      )}
    </>
  );
}
