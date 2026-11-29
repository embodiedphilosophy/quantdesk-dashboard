// Download of every recorded run, as a permanent record that lives outside the dashboard.
export const COLUMNS = ['time', 'account', 'kind', 'mode', 'strategy', 'equity', 'orders', 'failed_orders', 'account_check_problems', 'notes', 'message'];

export function csvCell(v) {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;                 // stop a spreadsheet treating text as a formula
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toRow(r) {
  const failed = (r.results || []).filter((x) => String(x.status).startsWith('FAILED')).length;
  const probs = ((r.reconciliation || {}).issues || []).filter((i) => i.level === 'problem').length;
  return {
    time: r.time, account: r.account || 'main', kind: r.kind, mode: r.mode, strategy: r.strategy, equity: r.equity,
    orders: (r.orders || []).length, failed_orders: failed, account_check_problems: probs, notes: (r.notes || []).join(' | '), message: r.message,
  };
}

export function toCsv(records) {
  const rows = records.map(toRow);
  return [COLUMNS.join(','), ...rows.map((row) => COLUMNS.map((c) => csvCell(row[c])).join(','))].join('\n') + '\n';
}
