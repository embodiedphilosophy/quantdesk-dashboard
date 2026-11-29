import { dayOnly } from '../lib/runs.js';

const W = 1000, H = 280, L = 56, R = 16, T = 14, B = 30;
const NICE = [10, 20, 50, 80, 100, 150, 200, 300, 500, 800, 1000, 2000, 3000, 5000, 10000, 20000, 50000, 100000];

// History of $100 in the strategy and in the S&P 500, on a log scale so a doubling always looks the same size.
export function HistoryChart({ curve, benchLabel = 'S&P 500', label = 'The strategy' }) {
  if (!curve || curve.length < 2) return null;
  const vals = curve.flatMap((p) => [p[1], p[2]]).filter((v) => v > 0);
  const lo = Math.min(...vals) * 0.9, hi = Math.max(...vals) * 1.1;
  const x = (i) => L + ((W - L - R) * i) / (curve.length - 1);
  const y = (v) => T + ((H - T - B) * (Math.log(hi) - Math.log(v))) / (Math.log(hi) - Math.log(lo));
  const ticks = NICE.filter((v) => v >= lo && v <= hi);
  const line = (k) => curve.map((p, i) => (p[k] > 0 ? `${x(i).toFixed(1)},${y(p[k]).toFixed(1)}` : null)).filter(Boolean).join(' ');
  const hasBench = curve.some((p) => p[2] > 0);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`What $100 would have become: ${label} ${Math.round(curve.at(-1)[1])}${hasBench ? `, ${benchLabel} ${Math.round(curve.at(-1)[2])}` : ''}`}>
      {ticks.map((v) => (<g key={v}><line className="grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text className="ax" x={L - 8} y={y(v) + 4} textAnchor="end">{v.toLocaleString('en-US')}</text></g>))}
      {hasBench ? <polyline className="ln bench" points={line(2)} /> : null}
      <polyline className="ln" points={line(1)} />
      <text className="ax" x={L} y={H - 8}>{dayOnly(curve[0][0])}</text>
      <text className="ax" x={W - R} y={H - 8} textAnchor="end">{dayOnly(curve.at(-1)[0])}</text>
    </svg>
  );
}

// Where a year could plausibly end (shaded: 9 times out of 10), with the real account drawn on top.
// live: [{day, value}] where day is trading days since the first record and value starts at 100.
export function RangeChart({ cone, live }) {
  if (!cone || !cone.days || cone.days.length < 2) return null;
  const maxDay = cone.days.at(-1);
  const pts = (live || []).filter((p) => p.day >= 0 && p.day <= maxDay);
  const vals = [...cone.p5, ...cone.p95, ...pts.map((p) => p.value)].filter((v) => v > 0);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
  const x = (d) => L + ((W - L - R) * d) / maxDay;
  const y = (v) => T + ((H - T - B) * (hi - v)) / (hi - lo);
  const path = (arr) => cone.days.map((d, i) => `${x(d).toFixed(1)},${y(arr[i]).toFixed(1)}`);
  const band = [...path(cone.p95), ...path(cone.p5).reverse()].join(' ');
  const ticks = [0, 1, 2, 3, 4].map((k) => lo + ((hi - lo) * k) / 4);
  const livePts = pts.map((p) => `${x(p.day).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Expected range for a year: from about ${Math.round(cone.p5.at(-1))} to ${Math.round(cone.p95.at(-1))} starting from 100`}>
      {ticks.map((v) => (<g key={v}><line className="grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text className="ax" x={L - 8} y={y(v) + 4} textAnchor="end">{Math.round(v)}</text></g>))}
      <polygon className="band" points={band} />
      <polyline className="ln mid" points={path(cone.p50).join(' ')} />
      {pts.length > 1 ? <polyline className="ln" points={livePts} /> : null}
      {pts.length ? <circle className="dot" cx={x(pts.at(-1).day)} cy={y(pts.at(-1).value)} r="4" /> : null}
      <text className="ax" x={L} y={H - 8}>start</text>
      <text className="ax" x={W - R} y={H - 8} textAnchor="end">after one year</text>
    </svg>
  );
}
