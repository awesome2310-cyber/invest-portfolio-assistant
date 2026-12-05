# Sathorn

A personal investing desk for someone based in Bangkok. You enter a timeline, an amount in baht or dollars, and a target return. Sathorn turns that into an asset mix, a list of funds and tickers you can actually reach from Thailand, and a watchlist that says when the mix has drifted.

It is an educational worksheet. It is not licensed investment advice.

## Run it locally

You need Node.js 22.

```bash
npm install
npm test
npm run dev
```

Open [http://127.0.0.1:43123](http://127.0.0.1:43123).

The demo desk is one click on the home page and is stored in this browser. It is tilted about 6 points overweight global equities so a rebalance alert is visible. The bundled price tape also includes a sharp move in CPNREIT and ADVANC, until the weekday job replaces it with market prices. Download the desk as JSON if you want a copy.

Create your own account from the home page. The plan screen works with only the three inputs. Monthly contribution, a Thai or global tilt, and ThaiESG / RMF / SSF are optional and collapsed.

## What the mix is doing

The method is `glide-path-plus-risk-parity-v1`, spelled out on `/method`.

1. The risk slider interpolates between five strategic books, from conservative to aggressive.
2. A glide path scales growth assets by the timeline and floors cash and bonds when the horizon is short.
3. Cash stays at that glide-path weight. Everything else is 65% strategic and 35% inverse-volatility.
4. A regional preference moves six points between Thai and global equities. There is no leverage.
5. Each sleeve is split into concrete lines: SET ETFs, REITs and blue chips, Thai mutual funds (including a ThaiESG passive fund when you ask), and US-listed ETFs. SET lines round to a board lot of 100. The projection is a monthly Monte Carlo with contributions.

Planning returns and volatilities are long-run priors in baht terms, not a fit to one sample. Every instrument has an expense ratio in `lib/allocation/expenses.ts`, with the document it came from. US ETF ratios that were not re-downloaded on 5 Dec 2026 are marked in that file. REIT figures are the trust-level manager, trustee and registrar fees over average net assets, not a mutual-fund TER.

News tone uses a small financial word list. If `OPENAI_API_KEY` is set, headline batches are also scored by that model and the lexicon is the fallback when the call fails.

Alerts suggest **hold**, **rebalance** (with an amount), or **swap** a satellite stock into the sleeve's core fund. In-app delivery is stored. Email (`SMTP_URL`) and LINE (`LINE_CHANNEL_ACCESS_TOKEN`) are adapter stubs that record `skipped` until a transport is added. See `lib/notify.ts`.

## Environment

Accounts are not stored on a server. A desk saved in the browser can be downloaded as JSON. The market file is `public/market/snapshot.json`.

Optional, only for the scheduled headline model:

| Variable | Role |
| --- | --- |
| `OPENAI_API_KEY` | Optional. GitHub Actions secret for headline scoring |
| `OPENAI_MODEL` | Optional repository variable. Defaults to `gpt-4o-mini` |
| `SMTP_URL` | Reserved for the email stub |
| `LINE_CHANNEL_ACCESS_TOKEN` | Reserved for the email/LINE stub shown on each alert. Nothing is sent. |

The interface strings are in `messages/en.json` and `messages/th.json`. The language switch falls back to English for any key Thai does not override. Benchmark notes and the tax source list stay in English.

## The transaction log

The Portfolio screen is a second book, stored in the same browser file as the plan (`localStorage`, mirrored to IndexedDB). It is not the allocation worksheet on the desk. The worksheet still replays a target mix. The log is the buys, sells, dividends and fees you type or import.

Cost is average cost, kept separately in each account. That is the convention Thai brokers and fund platforms usually print. A buy, including commission, updates the average. A sale realizes the gap between the proceeds and that average. A dividend is income and does not change the average. Unrealized profit in baht uses the exchange rate on the trade for the cost and today's rate for the market value.

Time-weighted return breaks the history on days cash moves, then compounds the daily gains after adding dividends back. Money-weighted return is XIRR on a 365-day count. The change in market value is split into net contributions and market gain. Dividends sit beside that split because they are not inside the market value.

Benchmarks are a Thai total-return line and ACWI. Yahoo Finance does not publish SET TRI, and on 5 Dec 2026 its chart API returned only the latest SET level, so the shipped line is the price of TDEX, which tracks the SET50 total return index. That is a large-cap proxy, labeled on the screen. If a longer SET index history is stored, the line instead compounds that history with a flat 3% a year for dividends. ACWI is the adjusted close of the iShares MSCI ACWI ETF, a proxy for the MSCI ACWI index, not the index. The weekday job refreshes both. See `lib/market/benchmarks.ts`.

CSV import accepts a generic template in `public/templates/sathorn-generic.csv`, a Settrade-style broker file, and a Thai fund-platform file. Any other header row can be mapped. The demo log is a made-up history across a Thai broker, a bank fund platform, and an offshore broker, with fees and a W-8BEN assumption filled in so the new screens are not empty.

Costs use the cited expense ratios, the loads on the factsheets, the commission tariff on each account, and an FX spread you can edit. The long-run drag compounds the planning return with and without those costs over the timeline on the plan. It is not a forecast.

Tax sketches on that page follow Revenue Department instructions Por. 161/2566 and Por. 162/2566 for foreign income brought into Thailand, 10% Thai dividend withholding, 15% US dividend withholding with a W-8BEN and 30% without, the ThaiESG / RMF / SSF caps, and the US estate-tax filing threshold of 60,000 dollars for a nonresident who is not a US citizen. Sources and the date checked (5 December 2026) are on the page. A 2025 draft that would exempt foreign income remitted within two tax years is not applied. None of this is a filing position.

## Risk and decisions

`/risk` shows the chance the Monte Carlo finishes below the slider target, a what-if for contributions, timeline and a one-month crash, the deepest fall of the transaction log and of the suggested book on the stored tape, and a replay of late 2007–2009 and of 2020 using proxy ETFs (SPY or ACWI, THD, EEM, AGG, GLD, VNQ, BIL). Proxies are named on the page. Fund look-through uses top holdings, with the coverage share, and flags a name above 5% or 10%, a sector above 25% or 35%, and the same name reached two ways. Fundamentals (P/E, yield, earnings growth, AUM) are in `public/market/fundamentals.json`, checked 5 Dec 2026, and the weekday job refreshes the listed names. Tracking error was not in those fields. Each suggested line has a short reason and a comparison with the other lines in its sleeve.

## Alerts that leave the browser

In-app cards still stay on this device. `.github/workflows/alerts.yml` runs on weekday evenings and calls `scripts/send-alerts.ts`. With no secrets it prints the messages and stops (a dry run). To send, add repository secrets:

| Secret | Role |
| --- | --- |
| `RESEND_API_KEY` | Resend API key |
| `ALERT_EMAIL` | Where the mail goes |
| `ALERT_FROM` | Optional. Defaults to `Sathorn <alerts@sathorn.desk>`, which must be a sender Resend allows |
| `LINE_CHANNEL_ACCESS_TOKEN` | LINE Messaging API channel token |
| `LINE_USER_ID` | The user to push to |

The messages cover price moves past 8%, estimated dividend months, quarterly earnings growth past 20%, yield changes of half a point, and a fundamentals file older than 14 days. They are an educational prompt, not a recommendation. `SMTP_URL` in the browser stub is still unused. The Action uses Resend rather than opening an SMTP socket.

## Backup

Download JSON as before, or encrypt it with a passphrase (AES-GCM, PBKDF2-SHA256, 100,000 rounds). The passphrase is not stored. You can also push that ciphertext to a **private** GitHub gist with a token you paste. The token is not saved. A private gist is still visible to the GitHub account and to anyone who obtains the token. This is not a regulated archive.

## Tests

```bash
npm test
```

Vitest covers the allocation constraints (weights, glide path, risk tilt, volatility math), the Monte Carlo ordering, instrument board lots and the ThaiESG cap, alert actions, the sentiment lexicon, average cost and profit, time-weighted and money-weighted returns, cost drag, and the tax sketches.

## Deploy on GitHub Pages

The site is a static export. Allocation, the projection, and alerts run in the browser. The saved plan lives in `localStorage` on that device. Download or import it as `sathorn-desk.json` from the desk.

Prices and headlines cannot be fetched from the browser. `.github/workflows/market-data.yml` runs at 22:30 UTC on weekdays (after the Bangkok and New York closes), writes `public/market/snapshot.json`, commits it, and deploys. If Yahoo is unreachable, the bundled tape stays. `.github/workflows/pages.yml` builds and deploys on every push to `main`.

The public URL is [https://awesome2310-cyber.github.io/invest-portfolio-assistant/](https://awesome2310-cyber.github.io/invest-portfolio-assistant/).

Local production build, matching Pages:

```bash
NEXT_PUBLIC_BASE_PATH=/invest-portfolio-assistant npm run build
npx serve out
```

`npm run dev` serves the app at the site root, without that prefix, at [http://127.0.0.1:43123](http://127.0.0.1:43123).

No API key is required. If the market-data workflow should score headlines with a model, add a repository secret named `OPENAI_API_KEY`. Without it, the built-in word list is used.

## Other ways to run it

Docker still builds the static app and is not required for GitHub Pages:

```bash
docker build -t sathorn .
```

Do not commit `.env.local`.
