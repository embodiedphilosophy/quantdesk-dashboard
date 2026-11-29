import { pct } from '../lib/runs.js';

const TEXT = {
  early: 'Too early to say. It needs about 20 days of results to compare with the backtest.',
  ok: 'Results are within the normal range of what the backtest led us to expect.',
  watch: 'Results are worse than the backtest\'s normal. That can be a bad patch, so keep an eye on it.',
  alert: 'Results are well below the backtest\'s normal. Either the strategy has stopped working or real costs are worse than assumed. Consider pausing and reviewing.',
};

export default function DriftCheck({ drift }) {
  if (!drift) return null;
  const bad = drift.status === 'alert' || drift.status === 'watch';
  return (
    <section>
      <h2>Is it behaving like the backtest?</h2>
      <div className="panel">
        <p className="stoptext"><b className={drift.status === 'alert' ? 'bad' : drift.status === 'ok' ? 'up' : ''}>{{ early: 'Too early', ok: 'Yes', watch: 'Watch', alert: 'Not lately' }[drift.status]}.</b> {TEXT[drift.status]}</p>
        {drift.status !== 'early' ? (
          <div className="scroll"><table><thead><tr><th>Days compared</th><th className="n">Actual return</th><th className="n">Backtest would expect</th><th className="n">Standard deviations from normal</th></tr></thead>
            <tbody><tr><td>{drift.n}</td><td className={`n ${drift.live_return < 0 ? 'bad' : ''}`}>{pct(drift.live_return)}</td><td className="n">{pct(drift.expected_return)}</td><td className={`n ${bad ? 'bad' : ''}`}>{drift.z > 0 ? '+' : ''}{drift.z}</td></tr></tbody></table></div>) : null}
        <p className="muted">Deposits and withdrawals are excluded. Markets differ from the backtest's years, so this can't tell a broken strategy from a bad patch: it tells you when to look.{drift.rough ? ' Position size is currently reduced, so the comparison is rough.' : ''}</p>
      </div>
    </section>
  );
}
