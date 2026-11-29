// "Did the daily job run?" The job fires on weekday evenings; if no record has arrived since the last one was due, say so.
export const ACCOUNTS_TO_WATCH = ['main', 'sleeve'];

// The most recent weekday 21:30 UTC that is at least `graceHours` ago (the jobs run just after 21:45 UTC).
export function expectedLastRun(now = new Date(), graceHours = 2) {
  let t = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 21, 30));
  const limit = now.getTime() - graceHours * 3600e3;
  while (t.getTime() > limit || [0, 6].includes(t.getUTCDay())) t = new Date(t.getTime() - 86400e3);
  return t;
}

// records: newest first. An account with no records at all is "not started", not "missing".
export function checkAccount(id, records, now = new Date()) {
  const expected = expectedLastRun(now);
  const last = records[0] ? new Date(records[0].time) : null;
  const started = !!last;
  return { account: id, started, last: last && last.toISOString(), expected: expected.toISOString(), stale: started && last < expected };
}

export function staleMessage(c) {
  const hours = Math.round((Date.now() - new Date(c.last).getTime()) / 3600e3);
  return `${c.account === 'sleeve' ? 'Risk sleeve' : 'Main account'}: no run recorded for ${hours} hours (last one ${c.last.slice(0, 16).replace('T', ' ')} UTC). Check that the daily job is still switched on in GitHub.`;
}
