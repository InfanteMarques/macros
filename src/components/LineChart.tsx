import { fmtShortDate } from '../lib/format';

export function LineChart({ raw, trend, height = 110, unit = 'kg' }: { raw: { date: string; v: number }[]; trend?: { date: string; v: number }[]; height?: number; unit?: string }) {
  const all = [...raw, ...(trend ?? [])];
  if (new Set(all.map((p) => p.date)).size < 2) return <div className="empty" style={{ padding: '26px 0' }}>Regista pelo menos 2 valores para ver o gráfico.</div>;
  const W = 320, H = height, pad = 8;
  const dates = [...new Set(all.map((p) => p.date))].sort();
  const t0 = Date.parse(dates[0]), t1 = Date.parse(dates[dates.length - 1]);
  const vs = all.map((p) => p.v);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  if (hi - lo < 1) { const mid = (hi + lo) / 2; lo = mid - 0.5; hi = mid + 0.5; }
  const x = (d: string) => pad + ((Date.parse(d) - t0) / Math.max(1, t1 - t0)) * (W - 2 * pad);
  const y = (v: number) => pad + (1 - (v - lo) / (hi - lo)) * (H - 2 * pad - 14);
  const line = trend && trend.length > 1 ? trend.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ') : '';
  const gid = `lg${unit}`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={`Gráfico ${unit}`}>
      <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b6f24a" stopOpacity=".3" /><stop offset="1" stopColor="#b6f24a" stopOpacity="0" /></linearGradient></defs>
      {line && <path d={`${line} L${x(trend![trend!.length - 1].date)} ${H - 14} L${x(trend![0].date)} ${H - 14}Z`} fill={`url(#${gid})`} />}
      {raw.map((p) => <circle key={p.date} cx={x(p.date)} cy={y(p.v)} r={2.4} fill={trend ? '#55555d' : '#b6f24a'} />)}
      {line && <path d={line} fill="none" stroke="#b6f24a" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />}
      {!trend && raw.length > 1 && <path d={raw.map((p, i) => `${i ? 'L' : 'M'}${x(p.date)} ${y(p.v)}`).join(' ')} fill="none" stroke="#b6f24a" strokeWidth={2} />}
      <text x={pad} y={H - 2} fill="#55555d" fontSize="10">{fmtShortDate(dates[0])}</text>
      <text x={W - pad} y={H - 2} fill="#55555d" fontSize="10" textAnchor="end">{fmtShortDate(dates[dates.length - 1])}</text>
    </svg>
  );
}
