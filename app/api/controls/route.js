import { NextResponse } from 'next/server';
import { isAuthed } from '../../../lib/auth.js';
import { ACCOUNT_IDS, getControls, setControls } from '../../../lib/controls.js';
import { sameSite } from '../../../lib/security.js';
import { safeEqual } from '../../../lib/session.js';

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
