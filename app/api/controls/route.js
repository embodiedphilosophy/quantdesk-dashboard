import { NextResponse } from 'next/server';
import { isAuthed } from '../../../lib/auth.js';
import { ACCOUNT_IDS, getControls, setControls } from '../../../lib/controls.js';
import { safeEqual } from '../../../lib/session.js';

// Extra protection on top of the strict sign-in cookie. Browsers tell us where a request came from; the page's
// no-referrer setting makes Origin the literal text "null" for our own forms, which is fine (the cookie still decides).
export function sameSite(request) {
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && !['same-origin', 'none'].includes(fetchSite)) return false;
  const origin = request.headers.get('origin');
  if (origin && origin !== 'null') {
    try { if (new URL(origin).host !== new URL(request.url).host) return false; } catch { return false; }
  }
  return true;
}

// GET: the trading job asks what to do (needs INGEST_TOKEN).
export async function GET(request) {
  const token = process.env.INGEST_TOKEN || '';
  const given = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (token.length < 16 || !safeEqual(given, token)) return NextResponse.json({ error: 'Not allowed.' }, { status: 401 });
  const account = new URL(request.url).searchParams.get('account') || 'main';
  if (!ACCOUNT_IDS.includes(account)) return NextResponse.json({ error: 'Unknown account.' }, { status: 400 });
  const { mode, scale, updated } = await getControls(account);
  return NextResponse.json({ mode, scale, updated }, { headers: { 'Cache-Control': 'no-store' } });
}

// POST: the buttons on the dashboard (needs the sign-in cookie, and must come from this site).
export async function POST(request) {
  if (!(await isAuthed())) return NextResponse.redirect(new URL('/login', request.url), 303);
  if (!sameSite(request)) return NextResponse.json({ error: 'Wrong origin.' }, { status: 403 });
  const form = await request.formData();
  const account = String(form.get('account') || '');
  if (!ACCOUNT_IDS.includes(account)) return NextResponse.json({ error: 'Unknown account.' }, { status: 400 });
  try {
    await setControls(account, String(form.get('action') || ''), form.get('scale'));
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
  return NextResponse.redirect(new URL(`/?account=${account}`, request.url), 303);
}
