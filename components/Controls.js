import { MODE_TEXT, SCALES } from '../lib/controls.js';
import { when } from '../lib/runs.js';
import ConfirmButton from './ConfirmButton.js';

export default function Controls({ account, controls }) {
  const act = (action, extra) => (
    <form method="post" action="/api/controls" className="inline">
      <input type="hidden" name="account" value={account} /><input type="hidden" name="action" value={action} />{extra}
    </form>
  );
  const hot = controls.mode !== 'active';
  return (
    <section>
      <h2>Controls</h2>
      <div className="panel">
        <p className="stoptext"><b className={hot ? 'bad' : ''}>{MODE_TEXT[controls.mode]}.</b>{' '}
          Position size: <b>{Math.round(controls.scale * 100)}%</b> of normal.</p>
        <div className="btnrow">
          {controls.mode === 'active' ? act('pause', <button type="submit" className="btn">Pause trading</button>)
            : act('resume', <button type="submit" className="btn primary">Resume trading</button>)}
          {controls.mode !== 'flatten'
            ? act('flatten', <ConfirmButton className="btn danger" message="Sell EVERYTHING in this account at the next run and stop buying until you resume? This cannot be undone once the orders are sent.">Sell everything and stop</ConfirmButton>)
            : null}
          <form method="post" action="/api/controls" className="inline">
            <input type="hidden" name="account" value={account} /><input type="hidden" name="action" value="scale" />
            <label htmlFor={`sz-${account}`} className="muted">Position size</label>{' '}
            <select id={`sz-${account}`} name="scale" defaultValue={String(controls.scale)}>
              {SCALES.map((s) => <option key={s} value={s}>{Math.round(s * 100)}% of normal</option>)}
            </select>{' '}
            <button type="submit" className="btn">Apply</button>
          </form>
        </div>
        <p className="muted">Changes take effect at the next daily run (weekdays, about 21:45 UTC). Nothing here can switch on real money or make the agent riskier than its settings allow.
          {controls.updated ? ` Last changed ${when(controls.updated)}.` : ''}</p>
      </div>
    </section>
  );
}
