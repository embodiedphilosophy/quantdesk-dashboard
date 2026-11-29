import { MODE_TEXT } from '../lib/controls.js';
import LiveScorecard from './LiveScorecard.js';
import { chainedSeries, returnSince } from '../lib/performance.js';
import { dayOnly, money, pct, summarise, when } from '../lib/runs.js';

const STALE_DAYS = 4;

export default function Overview({ accounts }) {
  const withData = accounts.map((a) => {
    const trades = a.runs.filter((r) => r.kind === 'run');
    const latest = trades[0], first = trades.at(-1), newest = a.runs[0];
    const ageDays = newest ? (Date.now() - new Date(newest.time).getTime()) / 86400000 : null;
    const ret = returnSince(trades);
    return { ...a, latest, newest, ret, change: latest && first && first !== latest ? latest.equity - first.equity : null, ageDays };
  });
  const total = withData.reduce((t, a) => t + (a.latest ? a.latest.equity : 0), 0);
  const anyData = withData.some((a) => a.latest);
  const chained = (a) => chainedSeries(a.runs).map((p) => ({ time: p.time, value: p.value }));
  const pointsOf = (a) => a.runs.filter((r) => r.kind === 'run').map((r) => ({ time: r.time, value: r.equity }));
  const benchPoints = withData.flatMap((a) => a.runs.filter((r) => r.kind === 'run' && r.benchmark).map((r) => ({ time: r.time, value: r.benchmark.price })));
  const series = [
    { id: 'main', label: 'Main account', role: 'strategy', points: chained(withData[0]) },
    { id: 'sleeve', label: 'Risk sleeve', role: 'highrisk', points: chained(withData[1]) },
    { id: 'spy', label: 'S&P 500', role: 'benchmark', points: benchPoints },
  ];
  return (
    <>
      <section className="cards">
        <div className="card"><div className="lab">Both accounts together</div><div className="big">{anyData ? money(total) : '–'}</div><div className="sub">practice money, latest recorded values</div></div>
      </section>

      {withData.map((a) => (a.latest?.reconciliation?.issues || []).filter((i) => i.level === 'problem').length ? (
        <div key={`rc-${a.id}`} className="note warn" role="alert"><b>{a.label}:</b> the account check found a problem. {a.latest.reconciliation.issues.find((i) => i.level === 'problem').text}</div>) : null)}

      {withData.map((a) => ['watch', 'alert'].includes(a.latest?.drift?.status) ? (
        <div key={`dr-${a.id}`} className="note warn" role="alert"><b>{a.label}:</b> {a.latest.drift.status === 'alert' ? 'results are well below what the backtest expected. Consider pausing and reviewing.' : 'results are a little worse than the backtest\'s normal. Keep an eye on it.'}</div>) : null)}

      {withData.map((a) => (a.newest?.kind === 'stopped' || (a.ageDays != null && a.ageDays > STALE_DAYS)) ? (
        <div key={a.id} className="note warn" role="alert">
          <b>{a.label}:</b> {a.newest.kind === 'stopped' ? `the last run stopped without trading. ${a.newest.message}` : `no run recorded since ${dayOnly(a.newest.time)}.`}
        </div>) : null)}

      <section>
        <h2>Accounts</h2>
        <div className="acct">
          {withData.map((a) => (
            <a key={a.id} className="acard" href={a.id === 'main' ? '/?account=main' : `/?account=${a.id}`}>
              <h3>{a.label}<span className={`pill${a.controls.mode !== 'active' ? ' hot' : ''}`}>{a.controls.mode === 'active' ? 'Active' : a.controls.mode === 'paused' ? 'Paused' : 'Selling all'}</span></h3>
              {a.latest ? (<>
                <div className="big">{money(a.latest.equity)}</div>
                <div className={`sub ${(a.ret?.pct ?? 0) > 0 ? 'up' : (a.ret?.pct ?? 0) < 0 ? 'down' : ''}`}>{a.ret == null ? 'needs a second run for a change figure' : `${a.ret.pct > 0 ? '+' : a.ret.pct < 0 ? '−' : ''}${(Math.abs(a.ret.pct) * 100).toFixed(2)}% since first record${a.ret.usesIndex ? ', deposits excluded' : ''}`}</div>
                <div className="sub">{summarise(a.latest).text} · {when(a.latest.time)}</div>
                {a.latest.guard ? <div className="sub">Safety stop: {pct(a.latest.guard.drawdown)} below peak, stops at {pct(a.latest.guard.max_loss, 0)}</div> : null}
              </>) : <p className="muted">Nothing recorded yet.</p>}
              {a.controls.mode !== 'active' ? <div className="sub bad">{MODE_TEXT[a.controls.mode]}</div> : null}
            </a>
          ))}
        </div>
      </section>

      <LiveScorecard series={series} />
    </>
  );
}
