import { dayOnly, money } from '../lib/runs.js';

export default function EquityChart({ points }) {   // points: [{time, equity}] oldest first
  if (points.length < 2) {
    return <p className="muted">The chart appears after the second recorded run.</p>;
  }
  const W = 1000, H = 260, l = 70, r = 16, t = 14, b = 30;
  const vals = points.map((p) => p.equity);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = (hi - lo) * 0.15 || hi * 0.01 || 1;
  lo -= pad; hi += pad;
  const x = (i) => l + ((W - l - r) * i) / (points.length - 1);
  const y = (v) => t + ((H - t - b) * (hi - v)) / (hi - lo);
  const ticks = [0, 1, 2, 3].map((k) => lo + ((hi - lo) * k) / 3);
  const line = points.map((p, i) => `${x(i).toFixed(1)},${y(p.equity).toFixed(1)}`).join(' ');
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Account value over time, now ${money(vals.at(-1))}`}>
      {ticks.map((v) => (<g key={v}><line className="grid" x1={l} x2={W - r} y1={y(v)} y2={y(v)} />
        <text className="ax" x={l - 8} y={y(v) + 4} textAnchor="end">{Math.round(v).toLocaleString('en-US')}</text></g>))}
      <polyline className="ln" points={line} />
      <circle className="dot" cx={x(points.length - 1)} cy={y(vals.at(-1))} r="4" />
      <text className="ax" x={l} y={H - 8}>{dayOnly(points[0].time)}</text>
      <text className="ax" x={W - r} y={H - 8} textAnchor="end">{dayOnly(points.at(-1).time)}</text>
    </svg>
  );
}
