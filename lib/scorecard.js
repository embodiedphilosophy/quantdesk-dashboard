// A live scorecard from the real paper-account results, with the S&P 500 recorded on the same days.
const dayKey = (t) => new Date(t).toISOString().slice(0, 10);

export function toDaily(points) {                 // [{time, value}] -> Map(day -> last value that day)
  const m = new Map();
  for (const p of [...points].sort((a, b) => new Date(a.time) - new Date(b.time))) if (Number.isFinite(p.value) && p.value > 0) m.set(dayKey(p.time), p.value);
  return m;
}

// Put every series on the same days, starting when the LAST one began; fill a missing day with the previous value.
export function align(seriesMaps) {
  if (!seriesMaps.length || seriesMaps.some((m) => m.size === 0)) return null;
  const start = seriesMaps.map((m) => [...m.keys()].sort()[0]).sort().at(-1);
  const dates = [...new Set(seriesMaps.flatMap((m) => [...m.keys()]))].filter((d) => d >= start).sort();
  const values = seriesMaps.map((m) => {
    const keys = [...m.keys()].sort(); let last = null; let i = 0; const out = [];
    for (const d of dates) { while (i < keys.length && keys[i] <= d) { last = m.get(keys[i]); i++; } out.push(last); }
    return out;
  });
  return { dates, values };
}

export function metrics(values, rf = 0.02) {
  const n = values.length;
  const r = []; for (let i = 1; i < n; i++) r.push(values[i] / values[i - 1] - 1);
  let peak = values[0], dd = 0; for (const v of values) { peak = Math.max(peak, v); dd = Math.min(dd, v / peak - 1); }
  const mean = r.reduce((a, b) => a + b, 0) / (r.length || 1);
  const sd = r.length > 1 ? Math.sqrt(r.reduce((a, b) => a + (b - mean) ** 2, 0) / (r.length - 1)) : 0;
  return {
    total: values[n - 1] / values[0] - 1, maxdd: dd,
    best: r.length ? Math.max(...r) : null, worst: r.length ? Math.min(...r) : null,
    vol: r.length >= 20 && sd > 0 ? sd * Math.sqrt(252) : null,                                  // too few days to say
    sharpe: r.length >= 60 && sd > 0 ? ((mean - rf / 252) / sd) * Math.sqrt(252) : null,
  };
}

export const ROWS = [
  { key: 'total', label: 'Total return', fmt: 'pct', better: 'hi' },
  { key: 'maxdd', label: 'Worst fall (max drawdown)', fmt: 'pct', better: 'hi', key_: true, tip: 'The biggest drop from a high point to a low point so far.' },
  { key: 'best', label: 'Best day', fmt: 'pct', better: 'hi' },
  { key: 'worst', label: 'Worst day', fmt: 'pct', better: 'hi' },
  { key: 'vol', label: 'Volatility (yearly)', fmt: 'pct', better: null, tip: 'How bumpy the ride is. Shown after 20 days of data.' },
  { key: 'sharpe', label: 'Sharpe ratio', fmt: 'num', better: 'hi', key_: true, tip: 'Return above cash per unit of bumpiness. Shown after 60 days of data.' },
];

// series: [{id, label, role, points:[{time,value}]}]  ->  {days, since, columns:[{...}], rows:[...]} or null
export function buildScorecard(series) {
  const a = align(series.map((s) => toDaily(s.points)));
  if (!a || a.dates.length < 2) return null;
  const columns = series.map((s, i) => ({ id: s.id, label: s.label, role: s.role, m: metrics(a.values[i]) }));
  const rows = ROWS.map((row) => {
    const vals = columns.map((c) => c.m[row.key]);
    let best = null, worst = null;
    if (row.better) {
      const ok = vals.map((v, i) => [v, i]).filter(([v]) => v != null);
      if (ok.length > 2) { ok.sort((x, y) => (row.better === 'hi' ? y[0] - x[0] : x[0] - y[0])); if (ok[0][0] !== ok.at(-1)[0]) { best = ok[0][1]; worst = ok.at(-1)[1]; } }
    }
    return { ...row, vals, best, worst };
  });
  return { days: a.dates.length, since: a.dates[0], until: a.dates.at(-1), columns, rows };
}
