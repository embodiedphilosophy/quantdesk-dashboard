import { buildScorecard } from '../lib/scorecard.js';
import { dayOnly } from '../lib/runs.js';

const ROLE = { benchmark: 'Benchmark', strategy: 'Strategy', highrisk: 'High risk' };
const SWATCH = { benchmark: 'var(--ink)', strategy: 'var(--accent)', highrisk: '#CC79A7' };
const MINUS = '−';
const f = (v, kind) => (v == null ? '–' : `${v < 0 && Math.abs(v) >= (kind === 'pct' ? 0.00005 : 0.005) ? MINUS : ''}${kind === 'pct' ? `${Math.abs(v * 100).toFixed(2)}%` : Math.abs(v).toFixed(2)}`);

export default function LiveScorecard({ series }) {
  const sc = buildScorecard(series);
  return (
    <section>
      <h2>Live scorecard</h2>
      <p className="muted">Real practice-account results against the S&amp;P 500, over the same days. {sc ? `${sc.days} days of data, ${dayOnly(sc.since)} to ${dayOnly(sc.until)}.` : ''}</p>
      {!sc ? <div className="note">The scorecard appears once both accounts and the S&amp;P 500 have been recorded on at least two days.</div> : (
        <>
          {sc.days < 30 ? <div className="note warn"><b>Only {sc.days} days of data.</b> Treat these numbers as a first glimpse, not a verdict. Volatility and Sharpe ratio appear after 20 and 60 days.</div> : null}
          <div className="scroll"><table className="sc">
            <thead><tr><th className="metric">Metric</th>{sc.columns.map((c) => (
              <th key={c.id}><span className={`rolepill role-${c.role}`}>{ROLE[c.role]}</span><div><span className="swatch" style={{ color: SWATCH[c.role] }} />{c.label}</div></th>))}</tr></thead>
            <tbody>{sc.rows.map((r) => (
              <tr key={r.key} className={r.key_ ? 'key' : ''}>
                <th className="metric" scope="row">{r.tip ? <span className="tip" tabIndex={0} data-tip={r.tip}>{r.label}</span> : r.label}</th>
                {r.vals.map((v, i) => (<td key={i} className="n">{i === r.best ? <span className="rk best" title="Best in row" /> : i === r.worst ? <span className="rk worst" title="Worst in row" /> : null}{f(v, r.fmt)}</td>))}
              </tr>))}</tbody>
          </table></div>
          <p className="muted">● best in row, ○ worst in row. Practice money: results say nothing certain about real money.</p>
        </>
      )}
    </section>
  );
}
