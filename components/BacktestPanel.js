import { HistoryChart, RangeChart } from './charts.js';
import { chainedSeries } from '../lib/performance.js';
import { dayOnly, pct } from '../lib/runs.js';

const minus = (v, d = 1) => (v == null ? '–' : `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v * 100).toFixed(d)}%`);

// The backtest, inside the account's own page: how the strategy did in the past, what to expect, and where the real account sits.
export default function BacktestPanel({ backtest, runs, account }) {
  if (!backtest) return null;
  const s = backtest.strategy, b = backtest.benchmark, c = backtest.cone;
  const chained = chainedSeries(runs);
  const t0 = chained.length ? new Date(chained[0].time).getTime() : 0;
  const live = chained.map((p) => ({ day: ((new Date(p.time).getTime() - t0) / 86400000) * (252 / 365), value: p.value }));
  return (
    <section>
      <h2>How this strategy did in the past</h2>
      <p className="muted">History, not live results: the same rules run over {backtest.from ? `${dayOnly(backtest.from)} to ${dayOnly(backtest.to)}` : 'past years'} ({s.years} years), after trading costs. The live numbers above are what counts; this is what they are measured against.</p>
      <div className="scroll"><table>
        <thead><tr><th /><th className="n">Per year</th><th className="n">Worst fall</th><th className="n">Sharpe ratio</th></tr></thead>
        <tbody>
          <tr><td><b>This strategy</b></td><td className="n">{minus(s.cagr)}</td><td className="n">{minus(s.max_drawdown)}</td><td className="n">{s.sharpe?.toFixed(2) ?? '–'}</td></tr>
          {b ? <tr><td>S&amp;P 500, just held</td><td className="n">{minus(b.cagr)}</td><td className="n">{minus(b.max_drawdown)}</td><td className="n">{b.sharpe?.toFixed(2) ?? '–'}</td></tr> : null}
        </tbody></table></div>
      <div className="panel" style={{ marginTop: 12 }}>
        <div className="lab">What $100 would have become (log scale)</div>
        <HistoryChart curve={backtest.curve} label={backtest.name} />
        <p className="muted"><span className="swatch" style={{ color: 'var(--accent)' }} />This strategy {b ? <><span className="swatch" style={{ color: 'var(--ink3)', marginLeft: 14 }} />S&amp;P 500</> : null}</p>
      </div>

      {c ? (
        <>
          <h2>What to expect from here</h2>
          <div className="panel">
            <p className="stoptext">Shuffling its own history thousands of ways, a year of this strategy ends somewhere between <b>{minus(c.year_p5, 0)}</b> and <b>{minus(c.year_p95, 0)}</b> nine times out of ten, with a middle case of <b>{minus(c.year_p50, 0)}</b>. It lost money over a year about <b>{Math.round((c.loss_chance ?? 0) * 100)}%</b> of the time.</p>
            <RangeChart cone={c} live={live} />
            <p className="muted">The shaded band is that nine-in-ten range, starting from 100. The dark line is your real account, so you can see whether it is wandering inside the band. Early on it will barely move: that is normal.</p>
          </div>
          <div className="cards two">
            {backtest.bad_luck ? <div className="card"><div className="lab">Chance of a bad fall</div>
              <div className="big small">{Math.round((backtest.bad_luck.p_20 ?? 0) * 100)}% for a 20% fall, {Math.round((backtest.bad_luck.p_30 ?? 0) * 100)}% for 30%</div>
              <div className="sub">at some point, reshuffling its own history. The typical worst fall comes out at {minus(backtest.bad_luck.median, 0)}; with bad luck, {minus(backtest.bad_luck.bad_luck, 0)}.</div></div> : null}
            {backtest.worst ? <div className="card"><div className="lab">Worst stretches in the past</div>
              <div className="big small">{['week', 'month', 'quarter'].filter((k) => backtest.worst[k]).map((k) => `${minus(backtest.worst[k].return, 0)} a ${k}`).join(', ')}</div>
              <div className="sub">the worst single week, month and quarter it ever had</div></div> : null}
          </div>
        </>
      ) : null}

      {backtest.stress?.length ? (
        <>
          <h2>If markets crashed tomorrow</h2>
          <div className="scroll"><table>
            <thead><tr><th>Imagine</th><th className="n">Account change</th></tr></thead>
            <tbody>{backtest.stress.map((x) => (<tr key={x.scenario}><td>{x.scenario}</td><td className={`n ${x.impact < 0 ? 'bad' : ''}`}>{minus(x.impact)}</td></tr>))}</tbody></table></div>
          <p className="muted">What today’s holdings would lose as a share of the whole account. Cash does not fall. Not a prediction, a size check.</p>
        </>
      ) : null}
      <p className="muted"><a href={`/report?account=${account}`}>Open the full backtest report</a> for every strategy that was tested.</p>
    </section>
  );
}
