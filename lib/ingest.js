// Checks and cleans what the trading job sends in. Only known fields are kept.
const MAX_BYTES = 4_000_000;

export class IngestError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const account = (v) => (typeof v === 'string' && /^[a-z0-9-]{1,20}$/.test(v) ? v : 'main');
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v, n = 400) => (typeof v === 'string' ? v.slice(0, n) : '');
const weights = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {})
  .filter(([k, v]) => /^[A-Za-z0-9.\-^]{1,12}$/.test(k) && num(v) !== null).slice(0, 60));

export function stamp(time, now = new Date()) {
  const d = new Date(time);
  return (Number.isNaN(d.getTime()) ? now : d).toISOString();
}

export function parseIngest(bodyText, now = new Date()) {
  if (bodyText.length > MAX_BYTES) throw new IngestError(413, 'Too large.');
  let b;
  try { b = JSON.parse(bodyText); } catch { throw new IngestError(400, 'Not valid JSON.'); }
  if (!b || typeof b !== 'object') throw new IngestError(400, 'Expected an object.');
  const time = stamp(b.time, now);
  const key = time.replace(/[:.]/g, '-');
  const acct = account(b.account);
  const tag = acct === 'main' ? '' : `-${acct}`;          // main keeps the original file names
  if (b.kind === 'run') {
    const s = b.summary || {};
    if (num(s.equity) === null) throw new IngestError(400, 'summary.equity is required.');
    const record = {
      kind: 'run', account: acct, time, mode: str(s.mode, 10), submitted: !!s.submitted, strategy: str(s.strategy, 120),
      prices_as_of: str(s.prices_as_of, 10), equity: s.equity, target: weights(s.target), current: weights(s.current),
      orders: (Array.isArray(s.orders) ? s.orders : []).slice(0, 60).map((o) => ({
        symbol: str(o.symbol, 12), side: o.side === 'sell' ? 'sell' : 'buy', dollars: num(o.dollars) ?? 0, why: str(o.why, 200) })),
      results: (Array.isArray(s.results) ? s.results : []).slice(0, 60).map((r) => ({
        symbol: str(r.symbol, 12), side: str(r.side, 4), status: str(String(r.status ?? ''), 300) })),
      notes: (Array.isArray(s.notes) ? s.notes : []).slice(0, 10).map((n) => str(n, 300)),
    };
    const bm = s.benchmark;
    if (bm && typeof bm === 'object' && num(bm.price) !== null && /^[A-Za-z0-9.\-^]{1,12}$/.test(String(bm.symbol))) record.benchmark = { symbol: String(bm.symbol), price: bm.price };
    const rc = s.reconciliation;
    if (rc && typeof rc === 'object') {
      record.reconciliation = {
        issues: (Array.isArray(rc.issues) ? rc.issues : []).slice(0, 20).map((i) => ({ level: i.level === 'problem' ? 'problem' : 'note', text: str(i.text, 300) })),
        orders: (Array.isArray(rc.orders) ? rc.orders : []).slice(0, 50).map((o) => ({
          client_order_id: str(o.client_order_id, 60), symbol: str(o.symbol, 14), side: o.side === 'sell' ? 'sell' : 'buy', status: str(o.status, 24),
          filled_qty: num(o.filled_qty) ?? 0, filled_avg_price: num(o.filled_avg_price), submitted_at: str(o.submitted_at, 40) })),
      };
    }
    const ex = s.execution;
    if (ex && typeof ex === 'object' && num(ex.assumed_bps) !== null) {
      record.execution = { n: num(ex.n) ?? 0, avg_bps: num(ex.avg_bps), assumed_bps: ex.assumed_bps,
        fills: (Array.isArray(ex.fills) ? ex.fills : []).slice(0, 50).map((f) => ({
          client_order_id: str(f.client_order_id, 60), symbol: str(f.symbol, 14), side: f.side === 'sell' ? 'sell' : 'buy', date: str(f.date, 10),
          ref_price: num(f.ref_price) ?? 0, fill_price: num(f.fill_price) ?? 0, dollars: num(f.dollars) ?? 0, bps: num(f.bps) ?? 0 })).filter((f) => f.client_order_id) };
    }
    const pf = s.performance;
    if (pf && typeof pf === 'object' && num(pf.index) !== null && pf.index > 0) record.performance = { index: pf.index, net_flows: num(pf.net_flows) ?? 0, since: str(pf.since, 10) };
    const dr = s.drift;
    if (dr && typeof dr === 'object' && ['early', 'ok', 'watch', 'alert'].includes(dr.status)) {
      record.drift = { status: dr.status, n: num(dr.n) ?? 0, z: num(dr.z), live_return: num(dr.live_return), expected_return: num(dr.expected_return), rough: !!dr.rough };
    }
    const k = s.controls;
    if (k && typeof k === 'object') record.controls = { mode: ['active', 'paused', 'flatten'].includes(k.mode) ? k.mode : 'active', scale: num(k.scale) ?? 1 };
    const g = s.guard;
    if (g && typeof g === 'object' && num(g.drawdown) !== null && num(g.max_loss) !== null) {
      record.guard = { drawdown: g.drawdown, max_loss: g.max_loss, scale: num(g.scale) ?? 1, halted: !!g.halted };
    }
    return { path: `runs/${key}${tag}-run.json`, text: JSON.stringify(record), contentType: 'application/json' };
  }
  if (b.kind === 'stopped') {
    const record = { kind: 'stopped', account: acct, time, message: str(b.message, 600) };
    return { path: `runs/${key}${tag}-stopped.json`, text: JSON.stringify(record), contentType: 'application/json' };
  }
  if (b.kind === 'report') {
    if (typeof b.html !== 'string' || !b.html.startsWith('<!DOCTYPE html>')) throw new IngestError(400, 'html must be a full HTML page.');
    return { path: acct === 'main' ? 'report/latest.html' : `report/${acct}.html`, text: b.html, contentType: 'text/html; charset=utf-8' };
  }
  throw new IngestError(400, 'kind must be run, stopped or report.');
}
