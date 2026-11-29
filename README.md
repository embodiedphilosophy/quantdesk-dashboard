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
