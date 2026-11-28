import { isAuthed } from '../../lib/auth.js';
import { loadText } from '../../lib/store.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isAuthed())) return new Response(null, { status: 303, headers: { Location: '/login' } });
  const html = await loadText('report/latest.html');
  if (!html) return new Response('No backtest report has been uploaded yet.', { status: 404 });
  return new Response(html, { headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:",
    'Cache-Control': 'private, no-store' } });
}
