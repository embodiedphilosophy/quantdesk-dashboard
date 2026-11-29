import { dayOnly, money, summarise, when } from '../lib/runs.js';

const verb = (o) => `${o.side === 'buy' ? 'Bought' : 'Sold'} ${money(o.dollars)} of ${o.symbol}`;

// "What happened": every run in plain English, newest first, so nobody has to open GitHub's logs.
export default function ActivityFeed({ runs, limit = 12 }) {
  if (!runs.length) return null;
  return (
    <section>
      <h2>What happened, run by run</h2>
      <ul className="feed">
        {runs.slice(0, limit).map((r) => {
          const s = summarise(r);
          const items = [];
          if (r.kind === 'stopped') items.push(r.message);
          if (r.kind === 'run') {
            r.orders.forEach((o) => {
              const res = (r.results || []).find((x) => x.symbol === o.symbol && x.side === o.side);
              items.push(`${r.submitted ? verb(o) : `Would have ${verb(o).toLowerCase()}`}${res && res.status.startsWith('FAILED') ? ` (failed: ${res.status.slice(8)})` : ''}${o.why ? ` · ${o.why}` : ''}`);
            });
            (r.notes || []).slice(0, 4).forEach((n) => items.push(n));
            (r.reconciliation?.issues || []).filter((i) => i.level === 'problem').forEach((i) => items.push(`Account check: ${i.text}`));
            if (r.controls && r.controls.mode !== 'active') items.push(r.controls.mode === 'paused' ? 'Trading was paused.' : 'Sell everything was on.');
            if (r.controls && r.controls.mode === 'active' && r.controls.scale < 1) items.push(`Position size was set to ${Math.round(r.controls.scale * 100)}%.`);
          }
          return (
            <li key={r.time + r.kind}>
              {r.kind === 'run' ? <span className="val">{money(r.equity)}</span> : null}
              <div className="when">{when(r.time)}{r.kind === 'run' && r.prices_as_of ? ` · prices from ${dayOnly(r.prices_as_of)}` : ''}</div>
              <div className={`what ${s.tone === 'warn' ? 'warn' : ''}`}>{r.kind === 'run' && r.insight?.headline && !r.orders.length ? `${s.text}. ${r.insight.headline}` : s.text}</div>
              {items.length ? <ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul> : null}
            </li>);
        })}
      </ul>
    </section>
  );
}
