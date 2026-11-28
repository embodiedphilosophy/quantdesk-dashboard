// Which required settings are missing (names only, never values).
export function missingSettings(env = process.env) {
  const out = [];
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 16) out.push('SESSION_SECRET (at least 16 characters)');
  if (!env.DASHBOARD_PASSWORD || env.DASHBOARD_PASSWORD.length < 8) out.push('DASHBOARD_PASSWORD (at least 8 characters)');
  if (!env.INGEST_TOKEN || env.INGEST_TOKEN.length < 16) out.push('INGEST_TOKEN (at least 16 characters)');
  if (env.VERCEL && !env.BLOB_READ_WRITE_TOKEN && !env.BLOB_STORE_ID) out.push('a Blob store connected to this project (Storage tab)');
  return out;
}
