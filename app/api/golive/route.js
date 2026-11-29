import { NextResponse } from 'next/server';
import { isAuthed } from '../../../lib/auth.js';
import { ACCOUNT_IDS } from '../../../lib/controls.js';
import { setManual } from '../../../lib/golive-store.js';
import { sameSite } from '../../../lib/security.js';

export async function POST(request) {
  if (!(await isAuthed())) return NextResponse.redirect(new URL('/login', request.url), 303);
  if (!sameSite(request)) return NextResponse.json({ error: 'Wrong origin.' }, { status: 403 });
  const form = await request.formData();
  const account = String(form.get('account') || '');
  if (!ACCOUNT_IDS.includes(account)) return NextResponse.json({ error: 'Unknown account.' }, { status: 400 });
  try { await setManual(account, String(form.get('id') || ''), form.get('done') === '1'); } catch (e) { return NextResponse.json({ error: e.message }, { status: 400 }); }
  return NextResponse.redirect(new URL(`/golive?account=${account}`, request.url), 303);
}
