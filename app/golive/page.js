import { redirect } from 'next/navigation';
import SetupNeeded from '../../components/SetupNeeded.js';
import { isAuthed } from '../../lib/auth.js';
import { missingSettings } from '../../lib/config.js';
import { ACCOUNT_IDS } from '../../lib/controls.js';
import { MANUAL, STAGES, evaluate, summarise_ } from '../../lib/golive.js';
import { getManual } from '../../lib/golive-store.js';
import { ACCOUNTS, loadAllRuns, when } from '../../lib/runs.js';

export const dynamic = 'force-dynamic';
const MARK = { pass: ['✓', 'up'], fail: ['✗', 'bad'], pending: ['…', 'muted'] };

export default async function GoLive({ searchParams }) {
  const missing = missingSettings();
  if (missing.length) return <SetupNeeded missing={missing} />;
  if (!(await isAuthed())) redirect('/login');
  const sp = (await searchParams) || {};
  const account = ACCOUNT_IDS.includes(sp.account) ? sp.account : 'sleeve';
  const label = ACCOUNTS.find((a) => a.id === account).label;
  const [records, manual] = await Promise.all([loadAllRuns(account), getManual(account)]);
  const auto = evaluate(records);
  const sum = summarise_(auto, manual);

  return (
    <main className="page">
      <header className="top">
        <div className="brand"><span className="mark" aria-hidden="true" />QuantDesk</div>
        <div className="right"><a className="btn" href="/">Back to the dashboard</a></div>
      </header>
      <nav className="tabs" aria-label="Accounts">{ACCOUNTS.map((a) => <a key={a.id} href={`/golive?account=${a.id}`} className={a.id === account ? 'tab on' : 'tab'}>{a.label}</a>)}</nav>
      <h1>Go-live checklist: {label}</h1>
      <div className={`note${sum.ready ? '' : ' warn'}`}>
        {sum.ready ? <><b>All checks are done.</b> You could consider Stage 1 below. Real money is still switched on only by you, outside this page.</>
          : <><b>Not ready: {sum.outstanding} of {sum.total} checks outstanding.</b> That is expected while the system is new. Practice money costs nothing.</>}
      </div>

      <section><h2>Checked automatically</h2>
        <div className="panel"><ul className="checks">{auto.map((a) => (
          <li key={a.id}><span className={`mk ${MARK[a.status][1]}`}>{MARK[a.status][0]}</span><div><b>{a.label}</b><div className="muted">{a.detail}</div></div></li>))}</ul></div></section>

      <section><h2>Only you can confirm these</h2>
        <div className="panel"><ul className="checks">{MANUAL.map((m) => { const d = manual[m.id]?.done; return (
          <li key={m.id}><span className={`mk ${d ? 'up' : 'muted'}`}>{d ? '✓' : '○'}</span>
            <div style={{ flex: 1 }}><b>{m.label}</b>{manual[m.id]?.at ? <div className="muted">{d ? 'Ticked' : 'Unticked'} {when(manual[m.id].at)}</div> : null}</div>
            <form method="post" action="/api/golive" className="inline"><input type="hidden" name="account" value={account} /><input type="hidden" name="id" value={m.id} />
              <input type="hidden" name="done" value={d ? '0' : '1'} /><button type="submit" className="btn">{d ? 'Untick' : 'Tick'}</button></form></li>); })}</ul></div></section>

      <section><h2>Going live in stages</h2>
        <div className="panel">
          <p className="stoptext">Never start with the full amount. Move up a stage only after the checks above still hold, the stop-loss has not triggered, and real costs still match the backtest.</p>
          <table><thead><tr><th>Stage</th><th className="n">Share of the intended amount</th><th className="n">Stay at least</th></tr></thead>
            <tbody>{STAGES.map((s) => <tr key={s.name}><td><b>{s.name}</b></td><td className="n">{Math.round(s.share * 100)}%</td><td className="n">{s.days ? `${s.days} days` : 'ongoing'}</td></tr>)}</tbody></table>
          <p className="muted">This page never switches real money on. That needs a deliberate change in the trading job's settings, and a funded account with its own keys. Ask Claude to walk you through it when you are ready, and read the runbook first.</p>
        </div></section>
      <p className="muted"><a href="https://github.com/embodiedphilosophy/quantdesk/blob/main/docs/RUNBOOK.md">Read the runbook</a></p>
    </main>
  );
}
