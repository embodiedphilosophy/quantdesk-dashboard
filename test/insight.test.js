import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIngest } from '../lib/ingest.js';

const run = (extra) => ({ kind: 'run', account: 'sleeve', time: '2026-11-27T21:50:00Z', summary: { equity: 100000, mode: 'paper', ...extra } });
const parsed = (extra) => JSON.parse(parseIngest(JSON.stringify(run(extra))).text);

const insight = { headline: 'Holding SPY.', rule: 'Buys the top 2.', risk_text: null, breaker: null,
  rows: [{ symbol: 'SPY', name: 'US large companies', signal: 0.12, rank: 1, strategy: 0.5, after_risk: 0.4, final: 0.4, reason: 'Held: +12% over the past 252 days.' },
    { symbol: '<script>', signal: 1, final: 1, reason: 'x' }] };
const backtest = { name: 'Aggressive', from: '2016-01-01', to: '2026-11-27', strategy: { years: 10.9, cagr: 0.21, sharpe: 0.9, max_drawdown: -0.33 },
  benchmark: { years: 10.9, cagr: 0.13, sharpe: 0.8, max_drawdown: -0.34 }, curve: [['2016-01-31', 100, 100], ['2016-02-29', 104, 99], ['bad', 'x', 1]],
  cone: { days: [1, 126, 252], p5: [99, 85, 70], p50: [100, 110, 122], p95: [101, 140, 190], year_p5: -0.3, year_p50: 0.22, year_p95: 0.9, loss_chance: 0.27 },
  bad_luck: { median: -0.3, bad_luck: -0.5, p_20: 0.8, p_30: 0.5 }, worst: { week: { return: -0.2, ended: '2020-03-13' }, junk: { return: 1 } },
  stress: [{ scenario: 'Everything falls 20%', impact: -0.2 }, { scenario: 5, impact: 'x' }] };

test('insight is kept, with unsafe symbols dropped', () => {
  const r = parsed({ insight });
  assert.equal(r.insight.headline, 'Holding SPY.');
  assert.deepEqual(r.insight.rows.map((x) => x.symbol), ['SPY']);
  assert.equal(r.insight.rows[0].final, 0.4);
});

test('backtest is kept and cleaned', () => {
  const b = parsed({ backtest }).backtest;
  assert.equal(b.strategy.cagr, 0.21);
  assert.equal(b.curve.length, 2);
  assert.deepEqual(b.cone.p95, [101, 140, 190]);
  assert.deepEqual(Object.keys(b.worst), ['week']);
  assert.equal(b.stress.length, 1);
});

test('missing or malformed insight and backtest are ignored, not errors', () => {
  const r = parsed({ insight: 'nope', backtest: { strategy: {} } });
  assert.equal(r.insight, undefined);
  assert.equal(r.backtest, undefined);
  assert.equal(parsed({}).insight, undefined);
});
