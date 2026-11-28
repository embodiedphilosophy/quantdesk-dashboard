import { NextResponse } from 'next/server';
import { IngestError, parseIngest } from '../../../lib/ingest.js';
import { safeEqual } from '../../../lib/session.js';
import { saveText } from '../../../lib/store.js';

// The trading job posts here. Only a caller holding INGEST_TOKEN is accepted.
export async function POST(request) {
  const token = process.env.INGEST_TOKEN || '';
  const given = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (token.length < 16 || !safeEqual(given, token)) return NextResponse.json({ error: 'Not allowed.' }, { status: 401 });
  try {
    const r = parseIngest(await request.text());
    await saveText(r.path, r.text, r.contentType);
    return NextResponse.json({ ok: true, saved: r.path });
  } catch (e) {
    if (e instanceof IngestError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: 'Could not save.' }, { status: 500 });
  }
}
