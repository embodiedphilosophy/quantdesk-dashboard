import { listPaths, loadText } from './store.js';

export const ACCOUNTS = [{ id: 'main', label: 'Main account' }, { id: 'sleeve', label: 'Risk sleeve' }];
export const VIEWS = [{ id: 'all', label: 'Overview' }, ...ACCOUNTS];

export async function loadRuns(limit = 40, account = 'main') {
  const paths = (await listPaths('runs/')).slice(0, 120);          // newest first, across all accounts
  const rows = await Promise.all(paths.map(async (p) => {
    try { return JSON.parse(await loadText(p)); } catch { return null; }
  }));
  return rows.filter((r) => r && (r.account || 'main') === account).slice(0, limit);     // newest first
}

export async function loadAllRuns(account = 'main', cap = 3000) {      // everything ever recorded, newest first
  const paths = (await listPaths('runs/')).slice(0, cap);
  const rows = await Promise.all(paths.map(async (p) => { try { return JSON.parse(await loadText(p)); } catch { return null; } }));
  return rows.filter((r) => r && (r.account || 'main') === account);
}

export const money = (v) => (v == null ? '–' : v.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }));
export const pct = (v, d = 1) => (v == null ? '–' : `${(v * 100).toFixed(d)}%`);
export const when = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC';
export const dayOnly = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function summarise(run) {
  const failed = (run.results || []).filter((r) => r.status.startsWith('FAILED')).length;
  if (run.kind === 'stopped') return { tone: 'warn', text: 'Stopped without trading' };
  if (!run.orders.length) return { tone: 'ok', text: 'No trades needed' };
  if (!run.submitted) return { tone: 'muted', text: `Dry run: ${run.orders.length} order${run.orders.length === 1 ? '' : 's'} planned, none sent` };
  if (failed) return { tone: 'warn', text: `${run.orders.length - failed} of ${run.orders.length} orders sent, ${failed} failed` };
  return { tone: 'ok', text: `${run.orders.length} order${run.orders.length === 1 ? '' : 's'} placed` };
}
