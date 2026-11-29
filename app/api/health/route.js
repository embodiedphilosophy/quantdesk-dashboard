import { NextResponse } from 'next/server';
import { ACCOUNTS_TO_WATCH, checkAccount, staleMessage } from '../../../lib/health.js';
import { sendNtfy } from '../../../lib/notify.js';
import { loadRuns } from '../../../lib/runs.js';
import { safeEqual } from '../../../lib/session.js';

export const dynamic = 'force-dynamic';

// Vercel Cron calls this once a day (see vercel.json) and sends  Authorization: Bearer <CRON_SECRET>.
export async function GET(request) {
  const secret = process.env.CRON_SECRET || '';
  const given = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (secret.length < 16 || !safeEqual(given, secret)) return NextResponse.json({ error: 'Not allowed.' }, { status: 401 });
  const results = [];
  for (const id of ACCOUNTS_TO_WATCH) results.push(checkAccount(id, await loadRuns(3, id)));
  const stale = results.filter((r) => r.stale);
  let notified = false;
  if (stale.length) notified = await sendNtfy('QuantDesk: a daily run is missing', stale.map(staleMessage).join('\n'), true);
  return NextResponse.json({ ok: stale.length === 0, notified, accounts: results }, { headers: { 'Cache-Control': 'no-store' } });
}
