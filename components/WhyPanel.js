import { pct } from '../lib/runs.js';

// "What it holds, and why": one row per fund, in plain English, from what the last run recorded.
export default function WhyPanel({ insight }) {
  if (!insight) return null;
  const shown = insight.rows.filter((r) => r.final > 0 || r.strategy > 0 || r.signal !== null);
  return (
    <section>
      <h2>What it holds, and why</h2>
      <div className="panel">
        <p className="stoptext"><b>{insight.headline}</b></p>
        {insight.rule ? <p className="muted">The strategy’s rule: {insight.rule}</p> : null}
        {insight.risk_text ? <p className="muted">{insight.risk_text}</p> : null}
        {insight.breaker ? <p className="bad">A safety rule kicked in on {insight.breaker.date}: {insight.breaker.detail}</p> : null}
      </div>
      <div className="scroll why"><table>
        <thead><tr><th>Fund</th><th>What the strategy saw</th><th className="n">Today’s pick</th><th className="n">Held after safety rules</th></tr></thead>
        <tbody>{shown.map((r) => (
          <tr key={r.symbol} className={r.final > 0 ? 'held' : ''}>
            <td><b>{r.symbol}</b>{r.name ? <div className="muted">{r.name}</div> : null}</td>
            <td className="wrap">{r.reason}</td>
            <td className="n">{r.strategy > 0 ? pct(r.strategy) : '–'}</td>
            <td className="n">{r.final > 0 ? <b>{pct(r.final)}</b> : '–'}</td>
          </tr>))}</tbody></table></div>
      <p className="muted">“Today’s pick” is what the strategy’s ranking chooses today. Weekly and monthly strategies only change their holdings on their rebalance day, and the safety rules (position sizing, the stop-loss, limits) can shrink positions. Whatever is not held stays in cash.</p>
    </section>
  );
}
