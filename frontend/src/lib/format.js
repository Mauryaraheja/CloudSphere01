export const PROVIDERS = ['aws', 'azure', 'gcp'];

export const PROVIDER_META = {
  aws: { name: 'AWS', full: 'Amazon Web Services', simulated: false },
  azure: { name: 'Azure', full: 'Microsoft Azure', simulated: true },
  gcp: { name: 'GCP', full: 'Google Cloud Platform', simulated: true },
};

export const METRICS = ['cpu', 'memory', 'storage'];

export const METRIC_META = {
  cpu: { label: 'CPU', settingKey: 'cpuThreshold' },
  memory: { label: 'Memory', settingKey: 'memoryThreshold' },
  storage: { label: 'Storage', settingKey: 'storageThreshold' },
};

/** Within this many percentage points of the threshold counts as "near". */
export const NEAR_MARGIN = 10;

export function metricStatus(value, threshold) {
  if (value == null || threshold == null) return 'ok';
  if (value > threshold) return 'over';
  if (value >= threshold - NEAR_MARGIN) return 'near';
  return 'ok';
}

export const STATUS_TEXT = { ok: 'OK', near: 'Near', over: 'Over' };

/** One decimal everywhere, three for AWS storage (it sits around 0.001%). */
export function decimalsFor(provider, metric) {
  return provider === 'aws' && metric === 'storage' ? 3 : 1;
}

export function formatPct(value, provider, metric) {
  if (value == null || Number.isNaN(value)) return '—';
  return value.toFixed(decimalsFor(provider, metric));
}

export const toDate = (unixSeconds) => new Date(unixSeconds * 1000);

export function formatTime(unixSeconds, { seconds = false } = {}) {
  return toDate(unixSeconds).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    ...(seconds ? { second: '2-digit' } : {}),
  });
}

export function formatDateTime(unixSeconds) {
  return toDate(unixSeconds).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'short' });

export function formatRelative(unixSeconds, nowMs = Date.now()) {
  const diff = unixSeconds - Math.floor(nowMs / 1000);
  const abs = Math.abs(diff);
  if (abs < 45) return 'just now';
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  return rtf.format(Math.round(diff / 86400), 'day');
}

export const timeZoneName = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
