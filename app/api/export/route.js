import { isAuthed } from '../../../lib/auth.js';
import { toCsv } from '../../../lib/export.js';
import { loadAllRuns } from '../../../lib/runs.js';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (!(await isAuthed())) return new Response(null, { status: 303, headers: { Location: '/login' } });
  const u = new URL(request.url);
  const account = ['main', 'sleeve'].includes(u.searchParams.get('account')) ? u.searchParams.get('account') : 'main';
  const records = await loadAllRuns(account);
  const json = u.searchParams.get('format') === 'json';
  return new Response(json ? JSON.stringify(records, null, 2) : toCsv(records), { headers: {
    'Content-Type': json ? 'application/json' : 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="quantdesk-${account}-records.${json ? 'json' : 'csv'}"`,
    'Cache-Control': 'private, no-store' } });
}
