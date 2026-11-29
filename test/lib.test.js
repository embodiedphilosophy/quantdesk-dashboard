import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import { makeToken, verifyToken, safeEqual } from '../lib/session.js';
import { parseIngest, IngestError } from '../lib/ingest.js';

const SECRET = 'x'.repeat(32);

test('login token: valid, tampered, expired, wrong secret', () => {
  const t = makeToken(SECRET, 1000, 1);
  assert.ok(verifyToken(t, SECRET, 2000));
  assert.ok(!verifyToken(t + '0', SECRET, 2000));
  assert.ok(!verifyToken(t, 'y'.repeat(32), 2000));
  assert.ok(!verifyToken(t, SECRET, 1000 + 2 * 86400000));
  assert.ok(!verifyToken(undefined, SECRET) && !verifyToken('abc', SECRET) && !verifyToken('1.2', SECRET));
  assert.ok(safeEqual('a', 'a') && !safeEqual('a', 'b'));
});

const run = { kind: 'run', time: '2026-01-02T21:45:00Z', summary: { equity: 100000, mode: 'paper', submitted: true, strategy: 'S',
  prices_as_of: '2026-01-02', target: { SPY: 0.3, 'bad key!': 1 }, current: {}, orders: [{ symbol: 'SPY', side: 'buy', dollars: 30000, why: 'x' }],
  results: [{ symbol: 'SPY', side: 'buy', status: 'accepted' }], notes: [], evil: '<script>' } };

test('ingest keeps only known fields and names the file by time', () => {
  const r = parseIngest(JSON.stringify(run));
  assert.equal(r.path, 'runs/2026-01-02T21-45-00-000Z-run.json');
  const rec = JSON.parse(r.text);
  assert.deepEqual(rec.target, { SPY: 0.3 });
  assert.ok(!('evil' in rec) && rec.orders[0].dollars === 30000);
});

test('ingest: stopped, report and bad input', () => {
  assert.equal(JSON.parse(parseIngest(JSON.stringify({ kind: 'stopped', message: 'no keys' })).text).message, 'no keys');
  assert.equal(parseIngest(JSON.stringify({ kind: 'report', html: '<!DOCTYPE html><p>' })).path, 'report/latest.html');
  for (const bad of ['nope', '{"kind":"x"}', '{"kind":"run","summary":{}}', '{"kind":"report","html":"<p>hi"}'])
    assert.throws(() => parseIngest(bad), IngestError);
  assert.throws(() => parseIngest('x'.repeat(4_000_001)), (e) => e.status === 413);
});

test('local store round trip, newest first', async () => {
  process.env.QD_DATA_DIR = await fs.mkdtemp(os.tmpdir() + '/qd-');
  delete process.env.BLOB_READ_WRITE_TOKEN; delete process.env.BLOB_STORE_ID; delete process.env.VERCEL;
  const { saveText, listPaths, loadText } = await import('../lib/store.js');
  await saveText('runs/2026-01-01-run.json', '{"a":1}');
  await saveText('runs/2026-01-03-run.json', '{"a":3}');
  assert.deepEqual(await listPaths('runs/'), ['runs/2026-01-03-run.json', 'runs/2026-01-01-run.json']);
  assert.equal(await loadText('runs/2026-01-03-run.json'), '{"a":3}');
  assert.equal(await loadText('runs/none.json'), null);
});

test('missing settings are named, values never shown', async () => {
  const { missingSettings } = await import('../lib/config.js');
  assert.equal(missingSettings({ SESSION_SECRET: 'a'.repeat(20), DASHBOARD_PASSWORD: 'password1', INGEST_TOKEN: 'b'.repeat(20) }).length, 0);
  const ok = { SESSION_SECRET: 'a'.repeat(20), DASHBOARD_PASSWORD: 'password1', INGEST_TOKEN: 'b'.repeat(20), VERCEL: '1' };
  assert.equal(missingSettings({ ...ok, BLOB_STORE_ID: 'store_x' }).length, 0);          // new-style private store
  assert.equal(missingSettings({ ...ok, BLOB_READ_WRITE_TOKEN: 'tok' }).length, 0);      // older token style
  assert.equal(missingSettings(ok).length, 1);
  const m = missingSettings({ VERCEL: '1', SESSION_SECRET: 'short' });
  assert.equal(m.length, 4);
  assert.ok(!JSON.stringify(m).includes('short'));
});

test('accounts: sleeve records get their own file names and guard info', () => {
  const sleeve = { ...run, account: 'sleeve', summary: { ...run.summary, guard: { drawdown: 0.12, max_loss: 0.2, scale: 0.5, halted: false, junk: 1 } } };
  const r = parseIngest(JSON.stringify(sleeve));
  assert.equal(r.path, 'runs/2026-01-02T21-45-00-000Z-sleeve-run.json');
  const rec = JSON.parse(r.text);
  assert.equal(rec.account, 'sleeve');
  assert.deepEqual(rec.guard, { drawdown: 0.12, max_loss: 0.2, scale: 0.5, halted: false });
  assert.equal(parseIngest(JSON.stringify({ ...run, account: '../evil' })).path, 'runs/2026-01-02T21-45-00-000Z-run.json');   // bad names fall back to main
  assert.equal(JSON.parse(parseIngest(JSON.stringify({ kind: 'stopped', account: 'sleeve', message: 'x' })).text).account, 'sleeve');
});

test('loadRuns keeps accounts apart', async () => {
  process.env.QD_DATA_DIR = await fs.mkdtemp(os.tmpdir() + '/qd2-');
  delete process.env.BLOB_READ_WRITE_TOKEN; delete process.env.BLOB_STORE_ID; delete process.env.VERCEL;
  const { saveText } = await import('../lib/store.js');
  const { loadRuns } = await import('../lib/runs.js');
  await saveText('runs/2026-01-01-run.json', JSON.stringify({ kind: 'run', time: 'a' }));                       // old record, no account = main
  await saveText('runs/2026-01-02-sleeve-run.json', JSON.stringify({ kind: 'run', account: 'sleeve', time: 'b' }));
  assert.deepEqual((await loadRuns(10, 'main')).map((r) => r.time), ['a']);
  assert.deepEqual((await loadRuns(10, 'sleeve')).map((r) => r.time), ['b']);
});

test('controls: actions, history, bad input', async () => {
  const { applyAction } = await import('../lib/controls.js');
  const now = new Date('2026-12-01T10:00:00Z');
  let c = applyAction(undefined, 'pause', null, now);
  assert.equal(c.mode, 'paused'); assert.equal(c.scale, 1);
  c = applyAction(c, 'scale', '0.5', now); assert.equal(c.scale, 0.5); assert.equal(c.mode, 'paused');
  c = applyAction(c, 'flatten', null, now); assert.equal(c.mode, 'flatten');
  c = applyAction(c, 'resume', null, now); assert.equal(c.mode, 'active'); assert.equal(c.scale, 0.5);
  assert.equal(c.history.length, 4); assert.equal(c.history[0].action, 'resume');
  assert.throws(() => applyAction(c, 'scale', '5', now)); assert.throws(() => applyAction(c, 'explode', null, now));
  assert.throws(() => applyAction(c, 'scale', '1.5', now));            // can never be MORE than normal
});

test('controls survive a round trip through the store', async () => {
  process.env.QD_DATA_DIR = await fs.mkdtemp(os.tmpdir() + '/qd3-');
  delete process.env.BLOB_READ_WRITE_TOKEN; delete process.env.BLOB_STORE_ID; delete process.env.VERCEL;
  const { getControls, setControls } = await import('../lib/controls.js');
  assert.equal((await getControls('sleeve')).mode, 'active');
  await setControls('sleeve', 'pause'); await setControls('sleeve', 'scale', 0.25);
  const c = await getControls('sleeve'); assert.deepEqual([c.mode, c.scale], ['paused', 0.25]);
  assert.equal((await getControls('main')).mode, 'active');            // accounts are independent
  assert.equal((await getControls('../x')).mode, 'active');            // unknown names never touch the store
  await assert.rejects(() => setControls('../x', 'pause'));
});

test('ingest remembers the controls in force', () => {
  const r = parseIngest(JSON.stringify({ ...run, summary: { ...run.summary, controls: { mode: 'paused', scale: 0.5 } } }));
  assert.deepEqual(JSON.parse(r.text).controls, { mode: 'paused', scale: 0.5 });
  assert.deepEqual(JSON.parse(parseIngest(JSON.stringify({ ...run, summary: { ...run.summary, controls: { mode: 'hack' } } })).text).controls, { mode: 'active', scale: 1 });
});
