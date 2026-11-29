import test from 'node:test';
import assert from 'node:assert/strict';
import { align, buildScorecard, metrics, toDaily } from '../lib/scorecard.js';
import { parseIngest } from '../lib/ingest.js';

const day = (n) => `2026-12-${String(n).padStart(2, '0')}T21:45:00Z`;
const pts = (vals, start = 1) => vals.map((value, i) => ({ time: day(start + i), value }));

test('metrics: total, worst fall, best/worst day', () => {
  const m = metrics([100, 110, 99, 105]);
  assert.ok(Math.abs(m.total - 0.05) < 1e-9);
  assert.ok(Math.abs(m.maxdd - (99 / 110 - 1)) < 1e-9);
  assert.ok(Math.abs(m.best - 0.1) < 1e-9 && Math.abs(m.worst - (99 / 110 - 1)) < 1e-9);
  assert.equal(m.vol, null); assert.equal(m.sharpe, null);                 // far too few days to say
});

test('vol after 20 days, sharpe after 60', () => {
  const v = Array.from({ length: 70 }, (_, i) => 100 * (1 + 0.001 * i + (i % 2 ? 0.004 : -0.004)));
  const m = metrics(v); assert.ok(m.vol > 0 && Number.isFinite(m.sharpe));
  assert.equal(metrics(v.slice(0, 25)).sharpe, null); assert.ok(metrics(v.slice(0, 25)).vol > 0);
});

test('align: starts when the last series started, fills gaps', () => {
  const a = toDaily(pts([100, 101, 102, 103], 1)), b = toDaily(pts([50, 52], 3));      // b starts day 3
  const r = align([a, b]);
  assert.deepEqual(r.dates, ['2026-12-03', '2026-12-04']); assert.deepEqual(r.values[0], [102, 103]); assert.deepEqual(r.values[1], [50, 52]);
  const gap = align([toDaily([...pts([100], 1), ...pts([110], 3)]), toDaily(pts([1, 2, 3], 1))]);
  assert.deepEqual(gap.values[0], [100, 100, 110]);                                   // day 2 carried forward
  assert.equal(align([toDaily([]), a]), null);
});

test('scorecard: rows, best/worst marks, too-early cases', () => {
  const sc = buildScorecard([
    { id: 'a', label: 'A', role: 'strategy', points: pts([100, 102, 104]) },
    { id: 'b', label: 'B', role: 'highrisk', points: pts([100, 90, 95]) },
    { id: 's', label: 'S&P', role: 'benchmark', points: pts([100, 101, 101.5]) }]);
  const total = sc.rows.find((r) => r.key === 'total');
  assert.equal(total.best, 0); assert.equal(total.worst, 1); assert.equal(sc.days, 3);
  assert.equal(buildScorecard([{ id: 'a', label: 'A', role: 'strategy', points: pts([100]) }, { id: 's', label: 'S', role: 'benchmark', points: pts([1]) }]), null);
  assert.equal(buildScorecard([{ id: 'a', label: 'A', role: 'strategy', points: [] }]), null);
});

test('ingest: benchmark price kept, reports file per account', () => {
  const run = { kind: 'run', time: day(2), summary: { equity: 1000, benchmark: { symbol: 'SPY', price: 512.3, junk: 1 } } };
  assert.deepEqual(JSON.parse(parseIngest(JSON.stringify(run)).text).benchmark, { symbol: 'SPY', price: 512.3 });
  assert.equal(JSON.parse(parseIngest(JSON.stringify({ ...run, summary: { equity: 1, benchmark: { symbol: '<x>', price: 1 } } })).text).benchmark, undefined);
  const rep = (a) => parseIngest(JSON.stringify({ kind: 'report', account: a, html: '<!DOCTYPE html><p>' })).path;
  assert.equal(rep(undefined), 'report/latest.html'); assert.equal(rep('sleeve'), 'report/sleeve.html');
});
