import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAccount, expectedLastRun, staleMessage } from '../lib/health.js';
import { csvCell, toCsv } from '../lib/export.js';
import { sendNtfy } from '../lib/notify.js';
import { parseIngest } from '../lib/ingest.js';

const at = (s) => new Date(s);

test('expected last run: weekday 21:30 UTC, at least 2h ago, never a weekend', () => {
  assert.equal(expectedLastRun(at('2026-12-01T06:00:00Z')).toISOString(), '2026-11-30T21:30:00.000Z');   // Tue morning -> Mon evening
  assert.equal(expectedLastRun(at('2026-12-01T22:00:00Z')).toISOString(), '2026-11-30T21:30:00.000Z');   // Tue 22:00: only 1.5h after due -> still waiting
  assert.equal(expectedLastRun(at('2026-12-01T23:45:00Z')).toISOString(), '2026-12-01T21:30:00.000Z');   // Tue 23:45 -> Tue evening
  assert.equal(expectedLastRun(at('2026-12-05T10:00:00Z')).toISOString(), '2026-12-04T21:30:00.000Z');   // Saturday -> Friday
  assert.equal(expectedLastRun(at('2026-12-07T06:00:00Z')).toISOString(), '2026-12-04T21:30:00.000Z');   // Monday morning -> Friday
});

test('stale means the run was due and nothing arrived; never-started is not stale', () => {
  const now = at('2026-12-02T06:00:00Z');                                    // Wed morning: Tue 21:30 was due
  assert.equal(checkAccount('main', [{ time: '2026-12-01T21:46:00Z' }], now).stale, false);
  assert.equal(checkAccount('main', [{ time: '2026-11-30T21:46:00Z' }], now).stale, true);                   // missed Tuesday
  assert.equal(checkAccount('sleeve', [], now).stale, false);
  assert.equal(checkAccount('sleeve', [], now).started, false);
  assert.equal(checkAccount('main', [{ time: '2026-12-04T21:50:00Z' }], at('2026-12-06T12:00:00Z')).stale, false);   // weekend is fine
  assert.match(staleMessage({ account: 'sleeve', last: '2026-11-30T21:46:00.000Z' }), /Risk sleeve: no run recorded/);
});

test('csv export escapes quotes and blocks spreadsheet formulas', () => {
  assert.equal(csvCell('a,b'), '"a,b"'); assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"'); assert.equal(csvCell('+1'), "'+1"); assert.equal(csvCell(null), '');
  const csv = toCsv([{ kind: 'run', time: 't', account: 'sleeve', equity: 1000, orders: [{}, {}], results: [{ status: 'FAILED: x' }], notes: ['a', 'b'],
    reconciliation: { issues: [{ level: 'problem', text: 'p' }, { level: 'note', text: 'n' }] } }]);
  const [head, row] = csv.trim().split('\n');
  assert.match(head, /^time,account,kind/); assert.equal(row.split(',').slice(0, 3).join(','), 't,sleeve,run'); assert.match(row, /,2,1,1,a \| b,/);
});

test('ntfy: silent without a topic, posts with one, never throws', async () => {
  assert.equal(await sendNtfy('t', 'm', false, {}), false);
  const seen = [];
  const ok = await sendNtfy('Title é', 'body', true, { NTFY_TOPIC: 'abc' }, async (url, init) => { seen.push([url, init]); return { ok: true }; });
  assert.equal(ok, true); assert.equal(seen[0][0], 'https://ntfy.sh/abc'); assert.equal(seen[0][1].headers.Priority, 'urgent'); assert.equal(seen[0][1].headers.Title, 'Title ');
  assert.equal(await sendNtfy('t', 'm', false, { NTFY_TOPIC: 'abc' }, async () => { throw new Error('down'); }), false);
});

test('ingest keeps the account check and trims it', () => {
  const run = { kind: 'run', time: '2026-12-02T21:45:00Z', summary: { equity: 1, reconciliation: {
    issues: [{ level: 'problem', text: 'BUY SPY was rejected.', junk: 1 }, { level: 'weird', text: 'x' }],
    orders: [{ client_order_id: 'qd-1', symbol: 'SPY', side: 'buy', status: 'filled', filled_qty: 3, filled_avg_price: 500.5, evil: '<x>' }] } } };
  const rec = JSON.parse(parseIngest(JSON.stringify(run)).text).reconciliation;
  assert.deepEqual(rec.issues.map((i) => i.level), ['problem', 'note']); assert.equal(rec.orders[0].filled_avg_price, 500.5); assert.ok(!('evil' in rec.orders[0]));
});

test('ingest keeps a valid drift record only', () => {
  const run = { kind: 'run', time: '2026-12-02T21:45:00Z', summary: { equity: 1, drift: { status: 'alert', n: 60, z: -3.1, live_return: -0.16, expected_return: 0.02, rough: false, evil: 1 } } };
  const dr = JSON.parse(parseIngest(JSON.stringify(run)).text).drift;
  assert.deepEqual(dr, { status: 'alert', n: 60, z: -3.1, live_return: -0.16, expected_return: 0.02, rough: false });
  assert.equal(JSON.parse(parseIngest(JSON.stringify({ ...run, summary: { equity: 1, drift: { status: 'dangerous' } } })).text).drift, undefined);
});
