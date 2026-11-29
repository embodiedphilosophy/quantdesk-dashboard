// Manual controls, one set per account. The trading job reads these at the start of every run.
import { loadText, saveText } from './store.js';

export const SCALES = [1, 0.75, 0.5, 0.25];
export const ACCOUNT_IDS = ['main', 'sleeve'];
const fresh = () => ({ mode: 'active', scale: 1, updated: null, history: [] });

export function applyAction(current, action, scaleValue, now = new Date()) {
  const c = { ...fresh(), ...current };
  const next = { mode: c.mode, scale: c.scale };
  if (action === 'pause') next.mode = 'paused';
  else if (action === 'resume') next.mode = 'active';
  else if (action === 'flatten') next.mode = 'flatten';
  else if (action === 'scale') {
    const s = Number(scaleValue);
    if (!SCALES.includes(s)) throw new Error('Pick one of the listed sizes.');
    next.scale = s;
  } else throw new Error('Unknown action.');
  const time = now.toISOString();
  const history = [{ time, action, mode: next.mode, scale: next.scale }, ...(c.history || [])].slice(0, 20);
  return { ...next, updated: time, history };
}

export async function getControls(account) {
  if (!ACCOUNT_IDS.includes(account)) return fresh();
  try { return { ...fresh(), ...JSON.parse(await loadText(`controls/${account}.json`)) }; } catch { return fresh(); }
}

export async function setControls(account, action, scaleValue) {
  if (!ACCOUNT_IDS.includes(account)) throw new Error('Unknown account.');
  const next = applyAction(await getControls(account), action, scaleValue);
  await saveText(`controls/${account}.json`, JSON.stringify(next));
  return next;
}

export const MODE_TEXT = {
  active: 'Trading normally',
  paused: 'Paused: no orders will be sent, holdings stay as they are',
  flatten: 'Selling everything: every position is sold and nothing new is bought',
};
