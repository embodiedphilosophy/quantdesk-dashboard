import { redirect } from 'next/navigation';
import EquityChart from '../components/EquityChart.js';
import SetupNeeded from '../components/SetupNeeded.js';
import { isAuthed } from '../lib/auth.js';
import { missingSettings } from '../lib/config.js';
import Controls from '../components/Controls.js';
import DriftCheck from '../components/DriftCheck.js';
import ExecutionQuality from '../components/ExecutionQuality.js';
import Reconciliation from '../components/Reconciliation.js';
import LiveScorecard from '../components/LiveScorecard.js';
import Overview from '../components/Overview.js';
import { returnSince } from '../lib/performance.js';
import { getControls } from '../lib/controls.js';
import { ACCOUNTS, VIEWS, dayOnly, loadRuns, money, pct, summarise, when } from '../lib/runs.js';

export const dynamic = 'force-dynamic';
const STALE_DAYS = 4;

export default async function Home({ searchParams }) {
  const missing = missingSettings();
  if (missing.length) return <SetupNeeded missing={missing} />;
  if (!(await isAuthed())) redirect('/login');
  const sp = (await searchParams) || {};
  const view = VIEWS.some((a) => a.id === sp.account) ? sp.account : 'all';
  const account = view === 'all' ? 'main' : view;
  const accountLabel = VIEWS.find((a) => a.id === view).label;
  const runs = await loadRuns(40, account);
  const controls = view === 'all' ? null : await getControls(account);
  const overview = view === 'all' ? await Promise.all(ACCOUNTS.map(async (a) => ({ ...a, runs: await loadRuns(40, a.id), controls: await getControls(a.id) }))) : null;
  const trades = runs.filter((r) => r.kind === 'run');
  const latest = trades[0];
  const newest = runs[0];
  const first = trades.at(-1);
  const series = [...trades].reverse().map((r) => ({ time: r.time, equity: r.equity }));      // real dollars: what the account holds
  const ret = returnSince(trades);
  const change = ret ? ret.pct : null;
  const ageDays = newest ? (Date.now() - new Date(newest.time).getTime()) / 86400000 : null;
  const symbols = latest ? [...new Set([...Object.keys(latest.target), ...Object.keys(latest.current)])].sort() : [];

  return (
    <main className="page">
      <header className="top">
        <div className="brand"><span className="mark" aria-hidden="true" />QuantDesk</div>
        <div className="right">
          {latest && view !== 'all' ? <span className={`chip ${latest.mode}`}>{latest.mode === 'paper' ? 'Practice money' : 'REAL MONEY'}</span> : null}
          {view === 'all' ? <><a className="btn" href="/report?account=main">Main backtest</a><a className="btn" href="/report?account=sleeve">Sleeve backtest</a></> : <a className="btn" href={`/report?account=${account}`}>Backtest report</a>}
          <a className="btn" href="/golive">Go-live checklist</a><form method="post" action="/api/logout"><button className="btn" type="submit">Sign out</button></form>
        </div>
      </header>

      <nav className="tabs" aria-label="Accounts">
        {VIEWS.map((a) => (<a key={a.id} href={a.id === 'all' ? '/' : `/?account=${a.id}`} className={a.id === view ? 'tab on' : 'tab'} aria-current={a.id === view ? 'page' : undefined}>{a.label}</a>))}
      </nav>
      <h1>{accountLabel}</h1>

      {view === 'all' ? <Overview accounts={overview} /> : <>
      {controls ? <Controls account={account} controls={controls} /> : null}

      {!newest ? (
        <div className="note">Nothing has been recorded for this account yet. After the daily job runs with the dashboard connected, its results appear here.</div>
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
            <div className="card"><div className="lab">Return since first record</div>
              <div className={`big ${change > 0 ? 'up' : change < 0 ? 'down' : ''}`}>{change == null ? '–' : `${change > 0 ? '+' : change < 0 ? '−' : ''}${(Math.abs(change) * 100).toFixed(2)}%`}</div>
              <div className="sub">{ret ? `since ${dayOnly(ret.since)}${ret.usesIndex ? ', deposits and withdrawals excluded' : ''}` : 'needs a second run'}</div></div>
            <div className="card"><div className="lab">Last run</div><div className="big small">{summarise(latest).text}</div>
              <div className="sub">prices as of {dayOnly(latest.prices_as_of)} · {latest.strategy}</div></div>
          </section>

          {latest.guard ? (
            <section>
              <h2>Safety stop</h2>
              <div className="panel">
                <p className="stoptext">{latest.guard.halted
                  ? <b className="bad">Stopped: the account fell {pct(latest.guard.drawdown)} from its peak. Everything was sold. It restarts only when you reset it.</b>
                  : <>The account is <b>{pct(latest.guard.drawdown)}</b> below its highest value. If it reaches <b>{pct(latest.guard.max_loss, 0)}</b>, everything is sold and trading stops.
                    {latest.guard.scale < 1 ? <> Positions are currently cut to <b>{pct(latest.guard.scale, 0)}</b> of normal.</> : null}</>}</p>
                <div className="meter" role="img" aria-label={`${pct(latest.guard.drawdown)} of a ${pct(latest.guard.max_loss, 0)} limit used`}>
                  <span className={`fill${latest.guard.drawdown >= latest.guard.max_loss * 0.5 ? ' hot' : ''}`} style={{ width: `${Math.min(100, (latest.guard.drawdown / latest.guard.max_loss) * 100)}%` }} />
                  <span className="mk" style={{ left: '50%' }} /><span className="mk" style={{ left: '75%' }} />
                </div>
                <div className="meterlab"><span>0%</span><span>half size at {pct(latest.guard.max_loss * 0.5, 0)}</span><span>stop at {pct(latest.guard.max_loss, 0)}</span></div>
              </div>
            </section>
          ) : null}

          <Reconciliation rec={latest.reconciliation} />

          <ExecutionQuality runs={trades} />

          <DriftCheck drift={latest.drift} />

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

      <p className="muted">Permanent record of every run: <a href={`/api/export?account=${account}&format=csv`}>download CSV</a> · <a href={`/api/export?account=${account}&format=json`}>download JSON</a></p>
      </>}

      <footer className="foot">Past performance is not a prediction. Practice-money results say nothing certain about real money.</footer>
    </main>
  );
}
