// Where the trading records live. On Vercel: a PRIVATE Blob store. On a laptop (no token): the .data folder.
import fs from 'node:fs/promises';
import path from 'node:path';

// New private stores connect with BLOB_STORE_ID and sign in automatically; older ones use BLOB_READ_WRITE_TOKEN.
const useBlob = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const dir = () => process.env.QD_DATA_DIR || '.data';

function guard() {
  if (!useBlob() && process.env.VERCEL) {
    throw new Error('No Blob store is connected. In Vercel: Storage > Create > Blob (Private), and connect it to this project.');
  }
}

export async function saveText(pathname, text, contentType = 'application/json') {
  guard();
  if (useBlob()) {
    const { put } = await import('@vercel/blob');
    await put(pathname, text, { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType });
    return;
  }
  const f = path.join(dir(), pathname);
  await fs.mkdir(path.dirname(f), { recursive: true });
  await fs.writeFile(f, text, 'utf8');
}

export async function loadText(pathname) {
  guard();
  if (useBlob()) {
    const { get } = await import('@vercel/blob');
    const r = await get(pathname, { access: 'private' });
    if (!r || r.statusCode !== 200) return null;
    return await new Response(r.stream).text();
  }
  try { return await fs.readFile(path.join(dir(), pathname), 'utf8'); } catch { return null; }
}

export async function listPaths(prefix) {
  guard();
  let out = [];
  if (useBlob()) {
    const { list } = await import('@vercel/blob');
    let cursor;
    do {
      const r = await list({ prefix, cursor, limit: 1000 });
      out.push(...r.blobs.map((b) => b.pathname));
      cursor = r.hasMore ? r.cursor : undefined;
    } while (cursor);
  } else {
    try {
      const folder = prefix.endsWith('/') ? prefix.slice(0, -1) : path.posix.dirname(prefix);
      out = (await fs.readdir(path.join(dir(), folder))).map((n) => `${folder}/${n}`).filter((p) => p.startsWith(prefix));
    } catch { out = []; }
  }
  return out.sort().reverse();           // newest first (names start with an ISO time)
}
