// Performance with deposits and withdrawals taken out, so paying money in never looks like a gain.
// Each run records a performance index (1.0 at the start); older records only have the account value.
// Chain them: use the index's change between two runs when both have one (from the same start), else the value's change.

const sameBasis = (a, b) => a.performance && b.performance && a.performance.since === b.performance.since;

// records: run records, any order. Returns [{time, value}] oldest first, starting at 100.
export function chainedSeries(records) {
  const runs = records.filter((r) => r.kind === 'run' && Number.isFinite(r.equity) && r.equity > 0)
    .sort((a, b) => new Date(a.time) - new Date(b.time));
  if (!runs.length) return [];
  const out = [{ time: runs[0].time, value: 100 }];
  for (let i = 1; i < runs.length; i++) {
    const a = runs[i - 1], b = runs[i];
    const ratio = sameBasis(a, b) && a.performance.index > 0 ? b.performance.index / a.performance.index : b.equity / a.equity;
    out.push({ time: b.time, value: out[i - 1].value * ratio });
  }
  return out;
}

export function returnSince(records) {
  const s = chainedSeries(records);
  return s.length >= 2 ? { pct: s.at(-1).value / s[0].value - 1, since: s[0].time, usesIndex: records.some((r) => r.performance) } : null;
}
