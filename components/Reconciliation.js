import { money } from '../lib/runs.js';

export default function Reconciliation({ rec }) {
  if (!rec) return null;
  const problems = rec.issues.filter((i) => i.level === 'problem');
  const notes = rec.issues.filter((i) => i.level !== 'problem');
  return (
    <section>
      <h2>Account check</h2>
      <div className="panel">
        {problems.length === 0
          ? <p className="stoptext"><b className="up">All checks passed.</b> {rec.orders.length} recent order{rec.orders.length === 1 ? ' was' : 's were'} checked and none had a problem.</p>
          : <><p className="stoptext"><b className="bad">{problems.length} problem{problems.length === 1 ? '' : 's'} found.</b> The account may not match the plan.</p>
              <ul className="issues">{problems.map((i) => <li key={i.text} className="bad">{i.text}</li>)}</ul></>}
        {notes.length ? <ul className="issues muted">{notes.map((i) => <li key={i.text}>{i.text}</li>)}</ul> : null}
        {rec.orders.length ? (
          <div className="scroll"><table>
            <thead><tr><th>Order</th><th>Status</th><th className="n">Filled</th><th className="n">Average price</th></tr></thead>
            <tbody>{rec.orders.slice(-8).reverse().map((o) => (
              <tr key={o.client_order_id}><td><b>{o.symbol}</b> {o.side}</td><td>{o.status.replace(/_/g, ' ')}</td>
                <td className="n">{o.filled_qty ? o.filled_qty : '–'}</td><td className="n">{o.filled_avg_price ? money(o.filled_avg_price) : '–'}</td></tr>))}</tbody>
          </table></div>) : null}
      </div>
    </section>
  );
}
