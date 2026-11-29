// Real trading costs, from the fills the trading job records. Cost in basis points (1 bp = 0.01%); positive = worse for us.
const MIN_FILLS = 5, MARGIN_BPS = 25;

// Every fill seen across the given run records (newest first), each order counted once.
export function collectFills(records) {
  const seen = new Set(), out = [];
  for (const r of records) {
    for (const f of (r.execution?.fills || [])) {
      if (!f.client_order_id || seen.has(f.client_order_id)) continue;
      seen.add(f.client_order_id); out.push(f);
    }
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function summarise(fills, assumedBps) {
  const n = fills.length;
  if (!n) return { n: 0, status: 'none', assumed: assumedBps };
  const total = fills.reduce((t, f) => t + f.dollars, 0);
  const avg = total > 0 ? fills.reduce((t, f) => t + f.bps * f.dollars, 0) / total : fills.reduce((t, f) => t + f.bps, 0) / n;
  const excess = avg - assumedBps;
  const status = n < MIN_FILLS ? 'early' : excess > MARGIN_BPS ? 'high' : 'ok';
  return { n, avg, excess, assumed: assumedBps, status };
}

export const assumedFrom = (records) => records.find((r) => r.execution?.assumed_bps != null)?.execution.assumed_bps ?? null;
