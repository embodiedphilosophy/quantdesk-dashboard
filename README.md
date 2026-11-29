# QuantDesk dashboard

A private page for your trading account: account value, what it holds versus what the strategy wants, the last
orders, recent runs, and the latest backtest report. Sign-in is a single password. Data lives in a **private**
Vercel Blob store. Nothing on the page is public.

## One-time setup

1. **New GitHub repo.** Create a *private* repo called `quantdesk-dashboard` and upload everything in this folder
   (not `node_modules` or `.next`, if you ever ran it locally).
2. **Vercel.** vercel.com → Add New → Project → pick that repo → Deploy. The first deploy may complain about
   missing settings; that's expected.
3. **Storage.** In the Vercel project: Storage → Create → **Blob** → choose **Private** → connect it to this project (it adds `BLOB_STORE_ID`; nothing else to copy).
4. **Three settings** (Project → Settings → Environment Variables). Make each one long and random. In Terminal,
   `openssl rand -hex 24` prints a good one:
   - `DASHBOARD_PASSWORD` : the password you'll type to sign in (keep it somewhere safe)
   - `SESSION_SECRET` : any long random text (never typed anywhere)
   - `INGEST_TOKEN` : any long random text (the trading job uses it to send data in)
5. **Redeploy** (Deployments → the latest → Redeploy) so the settings take effect.
6. **Tell the trading job where to send data.** In your *QuantDesk* GitHub repo → Settings → Secrets and variables →
   Actions → add secrets `DASHBOARD_URL` (your Vercel address, like `https://quantdesk-dashboard.vercel.app`) and
   `INGEST_TOKEN` (the exact same text as in step 4). Then update `.github/workflows/trade.yml` from
   `deploy/github-trade.yml` in the QuantDesk project.
7. Run the trading workflow once. Open your Vercel address and sign in.

## How it works
- `POST /api/ingest` accepts results only with the right `INGEST_TOKEN`, keeps only known fields, and stores them.
- Everything else needs the sign-in cookie (30 days, tamper-proof, can't be read by page scripts).
- Run locally with `npm install` then `npm run dev` (needs the three settings as environment variables; with no
  Blob store it keeps data in a `.data` folder).
- Tests: `npm test`.

## Controls, overview and your own address
- **Overview tab:** both accounts together, with their status, safety-stop progress and any problems.
- **Controls** (on each account's tab): *Pause trading* (no orders, holdings stay), *Sell everything and stop*, and a
  *position size* dial (100/75/50/25% of normal). They are read by the trading job at the start of each daily run, so they take
  effect at the next run. They can only make the agent more cautious: nothing here switches on real money or raises its limits.
  If the dashboard is connected but can't be reached, the job does not trade that day.
- **Own address:** in Vercel, Project → Settings → Domains → add e.g. `quantdesk.yourdomain.com`, then add the CNAME record
  Vercel shows at wherever your DNS is managed.
- **Live scorecard** (Overview tab): your real practice-account results against the S&P 500 over the same days. Each run records the
  S&P 500's price, so the comparison is on identical dates. Volatility appears after 20 days and the Sharpe ratio after 60.
- **Backtest reports:** one per account (`Main backtest`, `Sleeve backtest`), refreshed by the daily jobs.

## Operations
- **Account check:** each run compares yesterday's orders with what the broker says happened (rejected, cancelled, stuck, part-filled),
  and flags shorts or holdings the system doesn't manage. Results show on each account's tab and as a banner on the Overview.
- **Missed-run alert:** a daily check (`vercel.json`, 06:00 UTC) raises a phone alert if a weekday run never arrived. It needs two settings in
  Vercel → Settings → Environment Variables: `CRON_SECRET` (any long random text; Vercel sends it to the check) and `NTFY_TOPIC`
  (the same private topic you use for trading alerts). Without `CRON_SECRET` the check refuses to run.
- **Permanent record:** every run is stored forever in the private Blob store. Each account tab has *download CSV / JSON*: keep a copy somewhere
  of your own now and then, since this is your audit trail (GitHub's run logs expire after 90 days).
- **What trading really costs:** each fill's price against the price at decision time, averaged and compared with the backtest's assumed cost
  (needs the matching trading-job version). Judge the average over many fills, not one trade.
- **Go-live checklist** (`/golive`, linked from the top of the dashboard): automatic checks from the run records (90 days of practice, reliable
  runs, no account-check problems or stopped runs recently, real costs matching the backtest, stop-loss never close) plus items only you can
  confirm (read the stress tests, decided the amount you can afford to lose, spoke to your accountant, tested "sell everything", read the runbook),
  and a staged ramp (10%, 25%, 50%, 100%). It never switches real money on.
- **Deposits and withdrawals don't count as performance.** "Return since first record" and the live scorecard use a performance index
  recorded by the trading job (time-weighted, so money moved in or out is ignored). The account-value chart still shows real dollars.
  Records from before this feature are chained in using their account values.
- **Is it behaving like the backtest?** A panel (and a go-live check) from the trading job's drift check: how far the account's recent results sit
  from what the strategy's backtest would expect, in standard deviations. Overview shows a banner on *watch* or *alert*.
