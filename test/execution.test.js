import test from 'node:test';
import assert from 'node:assert/strict';
import { assumedFrom, collectFills, summarise } from '../lib/execution.js';
import { parseIngest } from '../lib/ingest.js';

const fill = (id, date, bps, dollars = 1000) => ({ client_order_id: id, symbol: 'SPY', side: 'buy', date, ref_price: 500, fill_price: 501, dollars, bps });

test('fills are collected once each, newest first', () => {
  const recs = [{ execution: { fills: [fill('a', '2026-12-02', 5), fill('b', '2026-12-01', 7)] } },
                { execution: { fills: [fill('b', '2026-12-01', 99), fill('c', '2026-11-30', 3)] } }, { kind: 'run' }];
  const f = collectFills(recs);
  assert.deepEqual(f.map((x) => x.client_order_id), ['a', 'b', 'c']);
  assert.equal(f.find((x) => x.client_order_id === 'b').bps, 7);              // the newest record's copy wins
});

test('summary: dollar-weighted average, and when to say "too early" or "high"', () => {
  assert.equal(summarise([], 5).status, 'none');
  const few = summarise([fill('a', 'd', 10), fill('b', 'd', 20)], 5);
  assert.equal(few.status, 'early'); assert.equal(few.n, 2);
  const w = summarise([fill('a', 'd', 10, 3000), fill('b', 'd', 30, 1000), ...[1, 2, 3].map((i) => fill('x' + i, 'd', 10, 0.0001))], 5);
  assert.ok(Math.abs(w.avg - 15) < 0.01);                                     // 3000 at 10 bp and 1000 at 30 bp
  assert.equal(summarise([1, 2, 3, 4, 5].map((i) => fill('k' + i, 'd', 40)), 5).status, 'high');
  assert.equal(summarise([1, 2, 3, 4, 5].map((i) => fill('k' + i, 'd', 20)), 5).status, 'ok');   // 15 bp over assumed is within the margin
  assert.equal(assumedFrom([{}, { execution: { assumed_bps: 14 } }]), 14); assert.equal(assumedFrom([{}]), null);
});

test('ingest keeps the execution record and drops junk', () => {
  const run = { kind: 'run', time: '2026-12-02T21:45:00Z', summary: { equity: 1, execution: { n: 2, avg_bps: 8, assumed_bps: 5, evil: 1,
    fills: [fill('a', '2026-12-01', 8), { symbol: 'no id', bps: 1 }] } } };
  const ex = JSON.parse(parseIngest(JSON.stringify(run)).text).execution;
  assert.equal(ex.fills.length, 1); assert.equal(ex.assumed_bps, 5); assert.ok(!('evil' in ex));
  assert.equal(JSON.parse(parseIngest(JSON.stringify({ ...run, summary: { equity: 1, execution: { n: 1 } } })).text).execution, undefined);
});
