// Phone alerts through ntfy.sh. Does nothing unless NTFY_TOPIC is set. Never includes dollar amounts.
export async function sendNtfy(title, message, urgent = false, env = process.env, fetchImpl = fetch) {
  const topic = (env.NTFY_TOPIC || '').trim();
  if (!topic) return false;
  const base = (env.NTFY_SERVER || 'https://ntfy.sh').replace(/\/$/, '');
  try {
    const r = await fetchImpl(`${base}/${topic}`, { method: 'POST', body: message,
      headers: { Title: title.replace(/[^\x20-\x7e]/g, ''), Priority: urgent ? 'urgent' : 'default', Tags: urgent ? 'rotating_light' : 'warning' } });
    return r.ok;
  } catch { return false; }
}
