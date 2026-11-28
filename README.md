# QuantDesk dashboard

A private page for your trading account: account value, what it holds versus what the strategy wants, the last
orders, recent runs, and the latest backtest report. Sign-in is a single password. Data lives in a **private**
Vercel Blob store. Nothing on the page is public.

## One-time setup

1. **New GitHub repo.** Create a *private* repo called `quantdesk-dashboard` and upload everything in this folder
   (not `node_modules` or `.next`, if you ever ran it locally).
2. **Vercel.** vercel.com → Add New → Project → pick that repo → Deploy. The first deploy may complain about
   missing settings; that's expected.
3. **Storage.** In the Vercel project: Storage → Create → **Blob** → choose **Private** → connect it to this project.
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
