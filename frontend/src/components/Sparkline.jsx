/** Tiny dependency-free line for card footers, scaled to its own range. */
export function Sparkline({ points, dataKey = 'cpu', threshold, height = 40, className = '' }) {
  if (!points?.length) return <div style={{ height }} className={className} />;
  const w = 200;
  const vals = points.map((p) => p[dataKey]);
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  const pad = Math.max(2, (hi - lo) * 0.15);
  lo = Math.max(0, lo - pad);
  hi = Math.min(100, hi + pad);
  const step = points.length > 1 ? w / (points.length - 1) : w;
  const y = (v) => height - 2 - ((v - lo) / (hi - lo || 1)) * (height - 4);
  const d = vals.map((v, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const showThreshold = threshold != null && threshold >= lo && threshold <= hi;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className={`w-full ${className}`} style={{ height }} aria-hidden="true">
      {showThreshold && (
        <line x1="0" x2={w} y1={y(threshold)} y2={y(threshold)} stroke="var(--crit)" strokeOpacity="0.6" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
      )}
      <path d={`${d}L${w},${height}L0,${height}Z`} fill="currentColor" fillOpacity="0.06" />
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
