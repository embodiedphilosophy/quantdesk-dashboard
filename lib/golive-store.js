import { loadText, saveText } from './store.js';
import { MANUAL } from './golive.js';

export async function getManual(account) {
  try { return JSON.parse(await loadText(`golive/${account}.json`)) || {}; } catch { return {}; }
}

export async function setManual(account, id, done, now = new Date()) {
  if (!MANUAL.some((m) => m.id === id)) throw new Error('Unknown item.');
  const cur = await getManual(account);
  cur[id] = { done: !!done, at: now.toISOString() };
  await saveText(`golive/${account}.json`, JSON.stringify(cur));
  return cur;
}
