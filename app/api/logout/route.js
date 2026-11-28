import { NextResponse } from 'next/server';
import { COOKIE } from '../../../lib/auth.js';

export async function POST(request) {
  const res = NextResponse.redirect(new URL('/login', request.url), 303);
  res.cookies.set({ name: COOKIE, value: '', path: '/', maxAge: 0 });
  return res;
}
