import { cookies } from 'next/headers';
import { makeToken, requireSecret, verifyToken } from './session.js';

export const COOKIE = 'qd_session';

export async function isAuthed() {
  const c = (await cookies()).get(COOKIE);
  return !!c && verifyToken(c.value, requireSecret());
}

export function sessionCookie() {
  return { name: COOKIE, value: makeToken(requireSecret()), httpOnly: true, secure: process.env.NODE_ENV === 'production',
           sameSite: 'strict', path: '/', maxAge: 30 * 24 * 60 * 60 };
}
