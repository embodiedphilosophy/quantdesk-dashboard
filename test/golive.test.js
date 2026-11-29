import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import { MANUAL, evaluate, summarise_ } from '../lib/golive.js';

const D = (n) => new Date(Date.UTC(2026, 8, 1) + n * 86400000);                    // 1 Sep 2026 + n days
const run = (n, extra = {}) => ({ kind: 'run', time: D(n).toISOString(), equity: 100000, orders: [], results: [], notes: [], ...extra });
const weekdays = (from, to, extra) => { const out = []; for (let n = from; n <= to; n++) { const d = D(n).getUTCDay(); if (d !== 0 && d !== 6) out.push(run(n, extra)); } return out; };
const by = (items, id) => items.find((i) => i.id === id);
const NOW = D(100);

test('nothing recorded yet', () => {
  const r = evaluate([], NOW); assert.equal(r.length, 1); assert.equal(r[0].status, 'pending');
});

test('90 days of practice trading', () => {
  assert.equal(by(evaluate(weekdays(0, 90), NOW), 'days').status, 'pass');        // 1 Sep to 30 Nov (a Monday) = exactly 90 days
  assert.equal(by(evaluate(weekdays(0, 89), NOW), 'days').status, 'pending');     // the 89th day is a Sunday, so the last run is day 88
});

test('days: pending until 90, with a countdown', () => {
  const d = by(evaluate(weekdays(0, 40), NOW), 'days');
  assert.equal(d.status, 'pending'); assert.match(d.detail, /38 days so far \(52 to go\)/);
});

test('reliability needs 95% of weekdays and enough history', () => {
  assert.equal(by(evaluate(weekdays(0, 5), NOW), 'reliable').status, 'pending');
  assert.equal(by(evaluate(weekdays(0, 60), NOW), 'reliable').status, 'pass');
  const gappy = weekdays(0, 60).filter((_, i) => i % 5 !== 0);                       // one run in five missing
  const g = by(evaluate(gappy, NOW), 'reliable'); assert.equal(g.status, 'fail'); assert.match(g.detail, /weekdays \(8\d%\)/);
});

test('problems and failed orders in the last 30 days fail the check; old ones do not', () => {
  const bad = run(95, { reconciliation: { issues: [{ level: 'problem', text: 'BUY SPY was rejected.' }], orders: [] } });
  assert.equal(by(evaluate([...weekdays(0, 94), bad], NOW), 'clean').status, 'fail');
  assert.match(by(evaluate([...weekdays(0, 94), bad], NOW), 'clean').detail, /rejected/);
  const old = run(10, { reconciliation: { issues: [{ level: 'problem', text: 'old' }], orders: [] } });
  assert.equal(by(evaluate([old, ...weekdays(11, 99)], NOW), 'clean').status, 'pass');
  assert.equal(by(evaluate([...weekdays(0, 94), run(96, { results: [{ symbol: 'A', side: 'buy', status: 'FAILED: x' }] })], NOW), 'clean').status, 'fail');
  assert.equal(by(evaluate([...weekdays(0, 94), run(96, { reconciliation: { issues: [{ level: 'note', text: 'n' }], orders: [] } })], NOW), 'clean').status, 'pass');
});

test('stopped runs in the last 14 days fail the check', () => {
  const stop = { kind: 'stopped', time: D(95).toISOString(), message: 'Not trading.' };
  assert.equal(by(evaluate([...weekdays(0, 94), stop], NOW), 'stops').status, 'fail');
  assert.equal(by(evaluate([{ ...stop, time: D(50).toISOString() }, ...weekdays(51, 99)], NOW), 'stops').status, 'pass');
});

test('costs: need 20 fills; then compare with the assumption', () => {
  const fills = (n, bps) => Array.from({ length: n }, (_, i) => ({ client_order_id: `o${i}`, symbol: 'SPY', side: 'buy', date: '2026-10-01', ref_price: 500, fill_price: 500, dollars: 1000, bps }));
  const mk = (n, bps) => [run(1), run(2, { execution: { n, avg_bps: bps, assumed_bps: 5, fills: fills(n, bps) } })];
  assert.equal(by(evaluate(mk(10, 5), NOW), 'costs').status, 'pending');
  assert.equal(by(evaluate(mk(25, 10), NOW), 'costs').status, 'pass');
  assert.equal(by(evaluate(mk(25, 60), NOW), 'costs').status, 'fail');
});

test('stop-loss proximity', () => {
  const g = (dd, halted = false) => run(5, { guard: { drawdown: dd, max_loss: 0.2, scale: 1, halted } });
  assert.equal(by(evaluate([run(1), g(0.04)], NOW), 'stop').status, 'pass');
  assert.equal(by(evaluate([run(1), g(0.11)], NOW), 'stop').status, 'fail');
  assert.equal(by(evaluate([run(1), g(0.0, true)], NOW), 'stop').status, 'fail');
  assert.equal(by(evaluate([run(1), run(2)], NOW), 'stop'), undefined);              // accounts without a stop-loss have no such check
});

test('summary counts automatic and manual items; ready only when everything is done', () => {
  const auto = [{ status: 'pass' }, { status: 'pending' }, { status: 'fail' }];
  const s = summarise_(auto, { stress: { done: true } });
  assert.equal(s.total, 3 + MANUAL.length); assert.equal(s.outstanding, 2 + (MANUAL.length - 1)); assert.equal(s.ready, false);
  const all = Object.fromEntries(MANUAL.map((m) => [m.id, { done: true }]));
  assert.equal(summarise_([{ status: 'pass' }], all).ready, true);
  assert.equal(summarise_([{ status: 'pass' }], { ...all, runbook: { done: false } }).ready, false);
});

test('manual ticks are stored per account and only for known items', async () => {
  process.env.QD_DATA_DIR = await fs.mkdtemp(os.tmpdir() + '/qd4-');
  delete process.env.BLOB_READ_WRITE_TOKEN; delete process.env.BLOB_STORE_ID; delete process.env.VERCEL;
  const { getManual, setManual } = await import('../lib/golive-store.js');
  assert.deepEqual(await getManual('sleeve'), {});
  await setManual('sleeve', 'runbook', true, new Date('2026-12-01T10:00:00Z'));
  assert.equal((await getManual('sleeve')).runbook.done, true); assert.deepEqual(await getManual('main'), {});
  await setManual('sleeve', 'runbook', false); assert.equal((await getManual('sleeve')).runbook.done, false);
  await assert.rejects(() => setManual('sleeve', 'made-up', true));
});

test('drift check: ok passes, alert fails, early and watch are pending, absent means no such check', () => {
  const d = (status, extra = {}) => run(5, { drift: { status, n: 60, z: -2.5, live_return: -0.1, expected_return: 0.02, ...extra } });
  assert.equal(by(evaluate([run(1), d('ok')], NOW), 'drift').status, 'pass');
  assert.equal(by(evaluate([run(1), d('alert')], NOW), 'drift').status, 'fail');
  assert.equal(by(evaluate([run(1), d('watch')], NOW), 'drift').status, 'pending');
  assert.match(by(evaluate([run(1), d('early', { n: 7 })], NOW), 'drift').detail, /Only 7 days/);
  assert.equal(by(evaluate([run(1), run(2)], NOW), 'drift'), undefined);
});
