import test from 'node:test';
import assert from 'node:assert/strict';
import { chainedSeries, returnSince } from '../lib/performance.js';
import { parseIngest } from '../lib/ingest.js';

const r = (day, equity, index, since = '2026-11-01') => ({ kind: 'run', time: `2026-12-${String(day).padStart(2, '0')}T21:45:00Z`, equity, ...(index ? { performance: { index, net_flows: 0, since } } : {}) });

test('legacy records: change in account value is the return', () => {
  const s = chainedSeries([r(3, 110), r(1, 100), r(2, 105)]);
  assert.deepEqual(s.map((p) => Math.round(p.value * 100) / 100), [100, 105, 110]);
});

test('a deposit does not count as a gain once the index is recorded', () => {
  const s = chainedSeries([r(1, 100000, 1.0), r(2, 200000, 1.0), r(3, 202000, 1.01)]);      // 100k paid in on day 2
  assert.deepEqual(s.map((p) => Math.round(p.value * 100) / 100), [100, 100, 101]);
  assert.ok(Math.abs(returnSince([r(1, 100000, 1.0), r(2, 200000, 1.0), r(3, 202000, 1.01)]).pct - 0.01) < 1e-9);
});

test('a withdrawal does not count as a loss', () => {
  const s = chainedSeries([r(1, 100000, 1.0), r(2, 60000, 1.0)]);
  assert.equal(s[1].value, 100);
});

test('mixing old and new records chains correctly; a changed start falls back to values', () => {
  const mixed = chainedSeries([r(1, 100), r(2, 110), r(3, 220, 1.12), r(4, 224, 1.1424)]);     // days 3-4 have an index; day 2->3 uses values (2x: a deposit in legacy period can't be known)
  assert.ok(Math.abs(mixed[3].value / mixed[2].value - 1.02) < 1e-9);
  const reset = chainedSeries([r(1, 100, 1.0, '2026-11-01'), r(2, 150, 1.0, '2026-12-02')]);    // peak_since changed: different basis, so values
  assert.ok(Math.abs(reset[1].value - 150) < 1e-9);
});

test('edge cases', () => {
  assert.deepEqual(chainedSeries([]), []); assert.equal(returnSince([r(1, 100)]), null);
  assert.equal(chainedSeries([{ kind: 'stopped', time: 't' }, r(1, 0)]).length, 0);
  assert.equal(returnSince([r(1, 100), r(2, 100)]).usesIndex, false);
});

test('ingest keeps the performance record', () => {
  const run = { kind: 'run', time: '2026-12-02T21:45:00Z', summary: { equity: 1, performance: { index: 0.97, net_flows: 5000, since: '2026-11-28', evil: 1 } } };
  assert.deepEqual(JSON.parse(parseIngest(JSON.stringify(run)).text).performance, { index: 0.97, net_flows: 5000, since: '2026-11-28' });
  for (const bad of [{ index: 0 }, { index: 'x' }, {}]) assert.equal(JSON.parse(parseIngest(JSON.stringify({ ...run, summary: { equity: 1, performance: bad } })).text).performance, undefined);
});
