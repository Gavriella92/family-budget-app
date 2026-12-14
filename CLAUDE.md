# Family budget app – notes for Claude Code

A family budget app: pulls transactions from Israeli banks and credit cards (israeli-bank-scrapers), classifies them
into categories against a budget, sends push notifications, and also shows savings (pension / study funds),
loans, mortgage, a business book and a bank-balance forecast. Each family runs its own copy on its own server.

## Working on this repo
- The maintainer writes in Hebrew – reply in Hebrew.
- A question or a bug report is not a request to change code: explain, propose, and ask before building.
  A direct instruction ("build", "do it", "add …") is the go-ahead.
- The maintainer keeps a private mirror (`Gavriella92/family-budget`) with the same code plus a few private-only files.
  A change goes to both: make it in one, then `git diff` → `git apply` in the other – never copy whole files over blindly.
- **Never add to this public repo:** personal data (names, amounts, account numbers, domains), the Android signing key
  or its password, probe/diagnostic scripts written for one family's accounts.
- Before every push: `git pull --rebase`, then `npm test`.
- **A push to main is a live update within a minute or two:** every install runs `scripts/auto-update.sh` from cron
  every minute (fetch, build, restart). Don't push untested code.

## Security – not changed without explicit approval
- Bank / card / pension-site passwords are stored only on the family's own server, encrypted – never sent anywhere,
  never in git, never printed or logged.
- No CAPTCHA or bot-detection bypassing, and no credential-extracting tools shipped to installs.
- Destructive data operations: show what will change first, run only with `--apply`.
- Diagnostic CLIs never print ID numbers.

## Architecture
- Node 24 (ES modules), Postgres 16, a PWA (`public/app.js` – one big file, `public/styles.css`), an Android TWA in `android/`.
- Docker compose: `sync` (the sync daemon), `web` (app + API on 3100), `caddy` (HTTPS), `worker` (manual commands):
  `sudo docker compose exec -T sync node src/cli/<script>.js`.
- `db/schema.sql` runs on every start (CREATE / ALTER … IF NOT EXISTS) – every schema change must be idempotent.
  A one-time addition to existing data is marked in `app_meta` so it doesn't come back after a family removed it.
- `src/sync.js` sync, dedupe, pending↔completed matching · `src/classify.js` rules · `src/budget.js` month summary ·
  `src/fixed.js` fixed items and balance forecast · `src/notify.js` push · `src/clal.js` + `src/mof.js` savings ·
  `src/bizbook.js` business · `src/server/index.js` the API.
- Two scraper engines: the npm `israeli-bank-scrapers` (old) and a pinned copy in `vendor/bank-scrapers` (new),
  run in an isolated worker (`src/engine/`). Max runs on the new one; Hapoalim and Cal on the old one.
  **Known gap:** the new engine doesn't fetch Cal's pending transactions – fix that before moving Cal to it.

## Things learned the hard way
- **Months by card charge date** (`budget_date`): a December card purchase belongs to January's budget; cash or a transfer to the month it happened.
- **Bank Hapoalim reuses reference numbers** across months and lines (standing orders, loans, salaries). Dedupe key:
  `provider|acct|id:X|inst:N[|#n][|d:YYYY-MM-DD]`; match by reference + installment within 3 days, same amount first.
- Pending↔completed (`dropSettledPendings`) has no shared ID. For Max: merchant code (`raw.merchantData.merchant`) + card + exact amount, ±7 days.
  A pending line with no name never creates a classification rule.
- A classification rule with neither `merchant_pattern` nor `memo_pattern` is not allowed (it would catch everything).
- Planned expenses: `pay_via` = `card` (default – card, Bit, PayBox; leaves the bank with the card bill) or `bank` (cash / transfer, on its date).
- Ministry of Finance fund data: `STOCK_MARKET_EXPOSURE` / `FOREIGN_EXPOSURE` / `FOREIGN_CURRENCY_EXPOSURE` are in ₪ millions,
  not percent – divide by `TOTAL_ASSETS`.
- The client caches GET answers (a screen opened again shows at once and is re-checked in the background); any POST/PUT/DELETE clears it.

## Testing
- `npm test` (node --test). Some tests need a local Postgres and skip without it.
- For UI changes: run the app locally against a demo database and screenshot with puppeteer at phone width (390px) before pushing.
