import { assumedFrom, collectFills, summarise } from '../lib/execution.js';
import { dayOnly, money } from '../lib/runs.js';

const bp = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)} bp`;

export default function ExecutionQuality({ runs }) {
  const fills = collectFills(runs);
  const assumed = assumedFrom(runs);
  if (!fills.length || assumed == null) return null;
  const s = summarise(fills, assumed);
  const text = { early: `Only ${s.n} fill${s.n === 1 ? '' : 's'} so far, which is too few to judge. A single trade mostly reflects the overnight price move.`,
    ok: 'Real costs are in line with what the backtest assumed.',
    high: 'Real costs look clearly higher than the backtest assumed, so real results will be worse than the backtest suggests.' }[s.status];
  return (
    <section>
      <h2>What trading really costs</h2>
      <div className="panel">
        <p className="stoptext"><b className={s.status === 'high' ? 'bad' : ''}>Average {bp(s.avg)} per fill</b> over {s.n} fill{s.n === 1 ? '' : 's'}, against <b>{s.assumed.toFixed(0)} bp</b> assumed in the backtest. {text}</p>
        <div className="scroll"><table>
          <thead><tr><th>Date</th><th>Order</th><th className="n">Decision price</th><th className="n">Filled at</th><th className="n">Cost</th></tr></thead>
          <tbody>{fills.slice(0, 8).map((f) => (
            <tr key={f.client_order_id}><td>{dayOnly(f.date)}</td><td><b>{f.symbol}</b> {f.side}</td><td className="n">{money(f.ref_price)}</td><td className="n">{money(f.fill_price)}</td>
              <td className={`n ${f.bps > 25 ? 'bad' : ''}`}>{bp(f.bps)}</td></tr>))}</tbody>
        </table></div>
        <p className="muted">Orders fill at the next market open, so each cost includes an overnight price move that can go either way. Judge the average, not one trade. 1 bp = 0.01%.</p>
      </div>
    </section>
  );
}
