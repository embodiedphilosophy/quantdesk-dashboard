// The go-live checklist: automatic checks from the real run records, plus things only you can confirm.
// It never switches real money on. That stays a deliberate decision made outside the dashboard.
import { collectFills, summarise, assumedFrom } from './execution.js';

export const TARGET_DAYS = 90, RELIABILITY = 0.95, MIN_FILLS = 20, PROBLEM_WINDOW_DAYS = 30, STOP_WINDOW_DAYS = 14, DRAWDOWN_SHARE = 0.5;
export const STAGES = [
  { name: 'Stage 1', share: 0.10, days: 30 }, { name: 'Stage 2', share: 0.25, days: 30 },
  { name: 'Stage 3', share: 0.50, days: 30 }, { name: 'Stage 4', share: 1.00, days: 0 },
];
export const MANUAL = [
  { id: 'stress', label: 'I have read the "Stress-testing the result" section of the latest backtest report and I understand how deep a fall could be.' },
  { id: 'amount', label: 'I have decided the most I can afford to lose entirely, and the account will hold no more than that.' },
  { id: 'accountant', label: 'I have spoken to my accountant about tax and structure for investing company money.' },
  { id: 'selltest', label: 'I have tested "sell everything": the dashboard button on practice money, and closing positions directly at Alpaca.' },
  { id: 'runbook', label: 'I have read the runbook (what to do if something breaks).' },
];

const DAY = 86400000;
const weekdaysBetween = (a, b) => {
  let n = 0;
  for (let t = Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate()); t <= Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate()); t += DAY) {
    const d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) n++;
  }
  return n;
};

// records: all run records for one account, any order. Returns the automatic checks.
export function evaluate(records, now = new Date()) {
  const rs = [...records].sort((x, y) => new Date(x.time) - new Date(y.time));
  const runs = rs.filter((r) => r.kind === 'run');
  const items = [];
  const add = (id, label, status, detail) => items.push({ id, label, status, detail });

  if (!rs.length) {
    add('days', `At least ${TARGET_DAYS} days of practice trading`, 'pending', 'Nothing recorded yet.');
    return items;
  }
  const first = new Date(rs[0].time), last = new Date(rs.at(-1).time);
  const days = Math.floor((last - first) / DAY);
  add('days', `At least ${TARGET_DAYS} days of practice trading`, days >= TARGET_DAYS ? 'pass' : 'pending', `${days} day${days === 1 ? '' : 's'} so far (${Math.max(TARGET_DAYS - days, 0)} to go).`);

  const expected = weekdaysBetween(first, last);
  const have = new Set(rs.map((r) => r.time.slice(0, 10)).filter((d) => ![0, 6].includes(new Date(d).getUTCDay()))).size;
  add('reliable', `Runs arrive on at least ${Math.round(RELIABILITY * 100)}% of weekdays`, expected < 10 ? 'pending' : have / expected >= RELIABILITY ? 'pass' : 'fail',
    expected < 10 ? 'Too early to judge (needs about two weeks).' : `${have} of ${expected} weekdays (${Math.round((have / expected) * 100)}%).`);

  const recent = (days_) => rs.filter((r) => now - new Date(r.time) <= days_ * DAY);
  const problems = recent(PROBLEM_WINDOW_DAYS).flatMap((r) => [
    ...((r.reconciliation?.issues || []).filter((i) => i.level === 'problem').map((i) => i.text)),
    ...((r.results || []).filter((x) => String(x.status).startsWith('FAILED')).map((x) => `${x.side} ${x.symbol} failed`))]);
  add('clean', `No account-check problems or failed orders in the last ${PROBLEM_WINDOW_DAYS} days`, problems.length ? 'fail' : 'pass',
    problems.length ? `${problems.length} found. Latest: ${problems.at(-1)}` : 'None found.');

  const stops = recent(STOP_WINDOW_DAYS).filter((r) => r.kind === 'stopped');
  add('stops', `No runs that stopped in the last ${STOP_WINDOW_DAYS} days`, stops.length ? 'fail' : 'pass', stops.length ? `${stops.length} stopped. Latest: ${stops.at(-1).message}` : 'None.');

  const fills = collectFills([...runs].reverse());
  const assumed = assumedFrom([...runs].reverse());
  if (assumed == null || fills.length < MIN_FILLS) {
    add('costs', 'Real trading costs match the backtest (at least 20 fills)', 'pending', `${fills.length} of ${MIN_FILLS} fills so far.`);
  } else {
    const s = summarise(fills, assumed);
    add('costs', 'Real trading costs match the backtest (at least 20 fills)', s.status === 'high' ? 'fail' : 'pass', `${s.avg.toFixed(1)} bp average against ${assumed.toFixed(0)} bp assumed.`);
  }

  const lastDrift = [...runs].reverse().find((r) => r.drift);
  if (lastDrift) {
    const d = lastDrift.drift;
    const detail = d.status === 'early' ? `Only ${d.n} days of data so far (needs 20).` : `${(d.live_return * 100).toFixed(1)}% over ${d.n} days against about ${(d.expected_return * 100).toFixed(1)}% expected (z = ${d.z}).`;
    add('drift', 'Results still look like the backtest', d.status === 'ok' ? 'pass' : d.status === 'alert' ? 'fail' : 'pending', detail + (d.status === 'watch' ? ' Worse than usual: keep watching.' : ''));
  }

  const guards = runs.filter((r) => r.guard);
  if (guards.length) {
    const worst = Math.max(...guards.map((r) => r.guard.drawdown)), limit = guards.at(-1).guard.max_loss;
    const halted = guards.some((r) => r.guard.halted);
    add('stop', `The stop-loss was never close: worst fall under ${Math.round(DRAWDOWN_SHARE * 100)}% of its limit`, halted || worst >= DRAWDOWN_SHARE * limit ? 'fail' : 'pass',
      `Worst fall ${(worst * 100).toFixed(1)}% against a ${(limit * 100).toFixed(0)}% limit${halted ? '; the stop-loss has triggered' : ''}.`);
  }
  return items;
}

export function summarise_(auto, manual) {
  const manualDone = MANUAL.filter((m) => manual?.[m.id]?.done).length;
  const failed = auto.filter((a) => a.status === 'fail').length;
  const pending = auto.filter((a) => a.status === 'pending').length;
  const outstanding = failed + pending + (MANUAL.length - manualDone);
  const total = auto.length + MANUAL.length;
  return { outstanding, total, ready: outstanding === 0, failed, pending, manualDone };
}
