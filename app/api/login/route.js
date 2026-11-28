import { NextResponse } from 'next/server';
import { sessionCookie } from '../../../lib/auth.js';
import { safeEqual } from '../../../lib/session.js';

export async function POST(request) {
  const form = await request.formData();
  const pw = String(form.get('password') || '');
  const expected = process.env.DASHBOARD_PASSWORD || '';
  const ok = expected.length >= 8 && safeEqual(pw, expected);
  if (!ok) {
    await new Promise((r) => setTimeout(r, 800));        // slows down password guessing
    return NextResponse.redirect(new URL('/login?e=1', request.url), 303);
  }
  const res = NextResponse.redirect(new URL('/', request.url), 303);
  res.cookies.set(sessionCookie());
  return res;
}
