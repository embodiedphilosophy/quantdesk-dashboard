import { redirect } from 'next/navigation';
import EquityChart from '../components/EquityChart.js';
import SetupNeeded from '../components/SetupNeeded.js';
import { isAuthed } from '../lib/auth.js';
import { missingSettings } from '../lib/config.js';
import { dayOnly, loadRuns, money, pct, summarise, when } from '../lib/runs.js';

export const dynamic = 'force-dynamic';
const STALE_DAYS = 4;

export default async function Home() {
  const missing = missingSettings();
  if (missing.length) return <SetupNeeded missing={missing} />;
  if (!(await isAuthed())) redirect('/login');
  const runs = await loadRuns(40);
  const trades = runs.filter((r) => r.kind === 'run');
  const latest = trades[0];
  const newest = runs[0];
  const first = trades.at(-1);
  const series = [...trades].reverse().map((r) => ({ time: r.time, equity: r.equity }));
  const change = latest && first && first !== latest ? latest.equity - first.equity : null;
  const ageDays = newest ? (Date.now() - new Date(newest.time).getTime()) / 86400000 : null;
  const symbols = latest ? [...new Set([...Object.keys(latest.target), ...Object.keys(latest.current)])].sort() : [];

  return (
    <main className="page">
      <header className="top">
        <div className="brand"><span className="mark" aria-hidden="true" />QuantDesk</div>
        <div className="right">
          {latest ? <span className={`chip ${latest.mode}`}>{latest.mode === 'paper' ? 'Practice money' : 'REAL MONEY'}</span> : null}
          <a className="btn" href="/report">Backtest report</a>
          <form method="post" action="/api/logout"><button className="btn" type="submit">Sign out</button></form>
        </div>
      </header>

      <h1>Your trading account</h1>

      {!newest ? (
        <div className="note">Nothing has been recorded yet. After the daily job runs with the dashboard connected, its results appear here.</div>
      ) : (
        <>
          {newest.kind === 'stopped' ? (
            <div className="note warn" role="alert"><b>The last run stopped without trading.</b> {newest.message} <span className="muted">({when(newest.time)})</span></div>
          ) : null}
          {ageDays > STALE_DAYS ? (
            <div className="note warn" role="alert"><b>No run has been recorded since {dayOnly(newest.time)}.</b> Check that the daily job is still switched on in GitHub.</div>
          ) : null}
        </>
      )}

      {latest ? (
        <>
          <section className="cards">
            <div className="card"><div className="lab">Account value</div><div className="big">{money(latest.equity)}</div>
              <div className="sub">as of {when(latest.time)}</div></div>
            <div className="card"><div className="lab">Change since first record</div>
              <div className={`big ${change > 0 ? 'up' : change < 0 ? 'down' : ''}`}>{change == null ? '–' : `${change > 0 ? '+' : change < 0 ? '−' : ''}${money(Math.abs(change))}`}</div>
              <div className="sub">{first && first !== latest ? `since ${dayOnly(first.time)}` : 'needs a second run'}</div></div>
            <div className="card"><div className="lab">Last run</div><div className="big small">{summarise(latest).text}</div>
              <div className="sub">prices as of {dayOnly(latest.prices_as_of)} · {latest.strategy}</div></div>
          </section>

          <section>
            <h2>Account value over time</h2>
            <div className="panel"><EquityChart points={series} /></div>
          </section>

          <section>
            <h2>What it holds versus what the strategy wants</h2>
            <p className="muted">Shares of the account, measured at the start of the last run (before that run’s orders).</p>
            <div className="scroll"><table>
              <thead><tr><th>Fund</th><th className="n">Held</th><th className="n">Strategy wants</th><th className="n">Gap</th></tr></thead>
              <tbody>{symbols.map((s) => { const c = latest.current[s] ?? 0, t = latest.target[s] ?? 0; return (
                <tr key={s}><td><b>{s}</b></td><td className="n">{pct(c)}</td><td className="n">{pct(t)}</td>
                  <td className="n">{c === t ? '–' : `${t - c > 0 ? '+' : '−'}${pct(Math.abs(t - c))}`}</td></tr>); })}
                <tr className="tot"><td>Cash and the rest</td><td className="n">{pct(Math.max(0, 1 - Object.values(latest.current).reduce((a, b) => a + b, 0)))}</td>
                  <td className="n">{pct(Math.max(0, 1 - Object.values(latest.target).reduce((a, b) => a + b, 0)))}</td><td /></tr></tbody></table></div>
          </section>

          <section>
            <h2>Orders in the last run</h2>
            {latest.orders.length === 0 ? <p className="muted">No trades were needed: the account already matched the strategy.</p> : (
              <div className="scroll"><table>
                <thead><tr><th>Fund</th><th>Action</th><th className="n">Amount</th><th>Why</th><th>Result</th></tr></thead>
                <tbody>{latest.orders.map((o) => { const res = latest.results.find((r) => r.symbol === o.symbol && r.side === o.side); return (
                  <tr key={o.symbol + o.side}><td><b>{o.symbol}</b></td><td>{o.side === 'buy' ? 'Buy' : 'Sell'}</td><td className="n">{money(o.dollars)}</td><td className="muted">{o.why}</td>
                    <td className={res?.status.startsWith('FAILED') ? 'bad' : ''}>{res ? res.status : latest.submitted ? '–' : 'Not sent (dry run)'}</td></tr>); })}</tbody></table></div>)}
            {latest.notes.map((n) => <p key={n} className="muted">Note: {n}</p>)}
          </section>
        </>
      ) : null}

      {runs.length ? (
        <section>
          <h2>Recent runs</h2>
          <div className="scroll"><table>
            <thead><tr><th>When</th><th>What happened</th><th className="n">Account value</th></tr></thead>
            <tbody>{runs.slice(0, 15).map((r) => { const s = summarise(r); return (
              <tr key={r.time + r.kind}><td>{when(r.time)}</td><td className={s.tone === 'warn' ? 'bad' : ''}>{s.text}{r.kind === 'stopped' ? <span className="muted"> — {r.message}</span> : null}</td>
                <td className="n">{r.kind === 'run' ? money(r.equity) : '–'}</td></tr>); })}</tbody></table></div>
        </section>
      ) : null}

      <footer className="foot">Past performance is not a prediction. Practice-money results say nothing certain about real money.</footer>
    </main>
  );
}
