-- Family budget schema. Idempotent: safe to run on every start.

CREATE TABLE IF NOT EXISTS categories (
  id             SERIAL PRIMARY KEY,
  name           TEXT NOT NULL UNIQUE,
  monthly_budget NUMERIC(12,2),          -- NULL = no budget (e.g. "אחר")
  sort_order     INT NOT NULL DEFAULT 0,
  is_fallback    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Only one fallback ("אחר") category.
CREATE UNIQUE INDEX IF NOT EXISTS categories_one_fallback
  ON categories (is_fallback) WHERE is_fallback;

CREATE TABLE IF NOT EXISTS transactions (
  id                  BIGSERIAL PRIMARY KEY,
  provider            TEXT NOT NULL,          -- hapoalim | max | visaCal
  account_number      TEXT NOT NULL,          -- bank account or card last 4
  dedupe_key          TEXT NOT NULL UNIQUE,
  identifier          TEXT,
  txn_type            TEXT,                   -- normal | installments
  status              TEXT NOT NULL,          -- pending | completed
  txn_date            TIMESTAMPTZ NOT NULL,
  processed_date      TIMESTAMPTZ,
  description         TEXT NOT NULL,
  memo                TEXT,
  original_amount     NUMERIC(12,2) NOT NULL,
  original_currency   TEXT,
  charged_amount      NUMERIC(12,2) NOT NULL, -- negative = money out
  charged_currency    TEXT,
  installment_number  INT,
  installment_total   INT,
  scraper_category    TEXT,                   -- category suggested by the card company, if any
  category_id         INT REFERENCES categories(id),
  category_source     TEXT,                   -- rule | merchant | user | guess (unknown shop) | fallback
  excluded            BOOLEAN NOT NULL DEFAULT FALSE,
  exclude_reason      TEXT,                   -- card_settlement | ...
  raw                 JSONB,
  first_seen_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  notified_at         TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS transactions_date_idx ON transactions (txn_date);
CREATE INDEX IF NOT EXISTS transactions_account_idx ON transactions (provider, account_number);

-- Classification rules (used from stage 2 on). Most specific wins (lowest priority number).
CREATE TABLE IF NOT EXISTS rules (
  id               SERIAL PRIMARY KEY,
  priority         INT NOT NULL DEFAULT 100,
  merchant_pattern TEXT NOT NULL,             -- case-insensitive substring of description
  memo_pattern     TEXT,                      -- optional substring of memo (e.g. PayBox receiver)
  account_number   TEXT,                      -- optional card last 4 / bank account
  category_id      INT NOT NULL REFERENCES categories(id),
  created_by       TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sync_runs (
  id            BIGSERIAL PRIMARY KEY,
  provider      TEXT NOT NULL,
  started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at   TIMESTAMPTZ,
  success       BOOLEAN,
  error_type    TEXT,
  error_message TEXT,
  accounts      INT,
  txn_count     INT,
  new_count     INT
);

CREATE TABLE IF NOT EXISTS app_meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Stage 2 additions -------------------------------------------------------
-- budget_amount: what this line costs the budget (positive = spent, negative = refund).
-- budget_date:   which month it belongs to (installments → the month they are charged).
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS budget_amount NUMERIC(12,2);
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS budget_date   TIMESTAMPTZ;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS is_estimate   BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS rule_id       INT REFERENCES rules(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS transactions_budget_date_idx ON transactions (budget_date);

-- A rule either assigns a category or excludes the line (e.g. transfer to own account).
ALTER TABLE rules ADD COLUMN IF NOT EXISTS exclude_reason TEXT;
ALTER TABLE rules ALTER COLUMN category_id DROP NOT NULL;
ALTER TABLE rules ADD COLUMN IF NOT EXISTS seed_key TEXT UNIQUE;  -- built-in rules, so they're added once

-- Stage 3: app users, sessions, push ---------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT PRIMARY KEY,               -- sha256 of the cookie value
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id          SERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint    TEXT NOT NULL UNIQUE,
  keys        JSONB NOT NULL,
  user_agent  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_ok_at  TIMESTAMPTZ
);

ALTER TABLE transactions ADD COLUMN IF NOT EXISTS categorized_by INT REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS transactions_notify_idx ON transactions (notified_at) WHERE notified_at IS NULL;

-- Sub-sections (e.g. inside "לקבועים") and emoji icons ----------------------
ALTER TABLE categories ADD COLUMN IF NOT EXISTS parent_id INT REFERENCES categories(id) ON DELETE CASCADE;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS icon TEXT;
-- a temporary category (a renovation, a wedding…): a budget for the whole project, shown only in months it was used,
-- and once it is over (closed_at) it leaves the pickers and the home screen – its history stays
ALTER TABLE categories ADD COLUMN IF NOT EXISTS project BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS project_budget NUMERIC(12,2);
ALTER TABLE categories ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ;
-- when a project started: shops taught to it send it only charges from that day on
ALTER TABLE categories ADD COLUMN IF NOT EXISTS starts_on DATE;
UPDATE categories SET starts_on = (created_at AT TIME ZONE 'Asia/Jerusalem')::date WHERE project AND starts_on IS NULL;

-- Income ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS income_sources (
  id              SERIAL PRIMARY KEY,
  name            TEXT NOT NULL UNIQUE,
  icon            TEXT,
  expected_amount NUMERIC(12,2),          -- planned monthly amount (optional)
  patterns        TEXT,                   -- words that identify it in the bank line, separated by |
  sort_order      INT NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS income_source_id INT REFERENCES income_sources(id) ON DELETE SET NULL;
ALTER TABLE income_sources ADD COLUMN IF NOT EXISTS expected_day INT;  -- set by the family; NULL = learn from history

-- Latest balance per account (from each sync) ---------------------------------
CREATE TABLE IF NOT EXISTS account_balances (
  provider       TEXT NOT NULL,
  account_number TEXT NOT NULL,
  balance        NUMERIC(14,2) NOT NULL,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, account_number)
);

-- Expected fixed payments (mortgage, loans, school, insurance, subscriptions…) -------
CREATE TABLE IF NOT EXISTS fixed_items (
  id              SERIAL PRIMARY KEY,
  name            TEXT NOT NULL,
  pattern         TEXT NOT NULL,           -- matched (case-insensitive) in the line's description or memo
  expected_amount NUMERIC(12,2),
  expected_day    INT,                     -- day of month it usually leaves
  category_id     INT REFERENCES categories(id) ON DELETE SET NULL,
  sort_order      INT NOT NULL DEFAULT 0,
  auto            BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS fixed_items_pattern ON fixed_items (lower(pattern));
ALTER TABLE fixed_items ADD COLUMN IF NOT EXISTS user_edited BOOLEAN NOT NULL DEFAULT FALSE;
-- Patterns the family removed from the list, so automatic detection doesn't bring them back
CREATE TABLE IF NOT EXISTS fixed_items_ignored (pattern TEXT PRIMARY KEY);
-- Fixed payments that can't be recognised by text (PayBox / Bit): no pattern, the family links each charge by hand
ALTER TABLE fixed_items ALTER COLUMN pattern DROP NOT NULL;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS fixed_item_id INT REFERENCES fixed_items(id) ON DELETE SET NULL;
-- the family's own note on a line ("מתנה ליום הולדת של נועה") – shown next to it, searchable
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS note TEXT;
-- last month (YYYY-MM) a fixed payment is expected, e.g. the 6th of 6 installments; NULL = no end
ALTER TABLE fixed_items ADD COLUMN IF NOT EXISTS ends_month TEXT;
-- how a fixed payment is paid: 'card' / 'bank'; NULL = learn it from its charges
ALTER TABLE fixed_items ADD COLUMN IF NOT EXISTS pay_via TEXT;
-- the family moved this very charge out of the fixed payment its name matches
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS fixed_override BOOLEAN NOT NULL DEFAULT FALSE;
-- a pending line the card company stopped listing (cancelled purchase): syncs in a row it was missing
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS missed_syncs INT NOT NULL DEFAULT 0;

-- Bank / card logins added from the app (encrypted with the key in data/credentials.key).
-- Logins in .env keep working as before.
CREATE TABLE IF NOT EXISTS accounts (
  id          TEXT PRIMARY KEY,           -- e.g. leumi, visaCal_2 (same ids as .env logins)
  company     TEXT NOT NULL,
  creds       TEXT NOT NULL,              -- AES-256-GCM: base64(iv | tag | ciphertext)
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Home-screen widget (Android app): read-only tokens, one per phone
CREATE TABLE IF NOT EXISTS widget_tokens (
  token_hash  TEXT PRIMARY KEY,
  user_id     INT REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used   TIMESTAMPTZ
);

-- "צפוי להישאר" history: the last breakdown per month, and every change to the bottom line with its reasons
CREATE TABLE IF NOT EXISTS forecast_snaps (
  month   TEXT PRIMARY KEY,                -- YYYY-MM
  at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  "left"  NUMERIC(12,2) NOT NULL,
  parts   JSONB NOT NULL
);
CREATE TABLE IF NOT EXISTS forecast_changes (
  id      SERIAL PRIMARY KEY,
  month   TEXT NOT NULL,
  at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  before  NUMERIC(12,2) NOT NULL,
  after   NUMERIC(12,2) NOT NULL,
  items   JSONB NOT NULL                   -- [{ icon, name, delta, why }]
);
CREATE INDEX IF NOT EXISTS forecast_changes_month ON forecast_changes (month, at DESC);
-- rebuilt afterwards from the lines' dates (src/cli/backfill-forecast-log.js), not recorded live
ALTER TABLE forecast_changes ADD COLUMN IF NOT EXISTS restored BOOLEAN NOT NULL DEFAULT FALSE;

-- One-time expenses the family knows are coming ("טיול בני עקיבא ₪420 בדצמבר"), counted in the
-- month's forecast until the charge arrives and is linked (by keyword, or confirmed by amount).
CREATE TABLE IF NOT EXISTS planned_items (
  id                   SERIAL PRIMARY KEY,
  name                 TEXT NOT NULL,
  amount               NUMERIC(12,2) NOT NULL,
  month                TEXT NOT NULL,                 -- YYYY-MM it is planned for
  expected_date        DATE,
  keyword              TEXT,                          -- given, or learned from the linked charge
  tx_id                BIGINT REFERENCES transactions(id) ON DELETE SET NULL,
  prev_category_id     INT,                           -- the linked charge's category before, to undo
  prev_category_source TEXT,
  rejected             BIGINT[] NOT NULL DEFAULT '{}', -- charges the family said are not it
  created_by           INT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS planned_items_month ON planned_items (month);
-- how it will be paid: 'card' (a card, Bit or PayBox – leaves the bank with the card bill) or 'bank' (cash, a transfer)
ALTER TABLE planned_items ADD COLUMN IF NOT EXISTS pay_via TEXT;
-- a note on the fixed payment itself ("the policy renews in March"), shown on its charges too
ALTER TABLE fixed_items ADD COLUMN IF NOT EXISTS note TEXT;

-- "the same purchase twice?" – a pending line next to a final one we couldn't match by name, or
-- two final charges alike (a double charge?). Asked once in לסיווג; the answer stays.
CREATE TABLE IF NOT EXISTS dup_checks (
  id         SERIAL PRIMARY KEY,
  kind       TEXT NOT NULL,                        -- 'pending' (a = the pending line) | 'double'
  a_id       BIGINT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  b_id       BIGINT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  status     TEXT NOT NULL DEFAULT 'open',         -- open | same | different | double
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (a_id, b_id)
);
-- 'double': every line of the group of alike charges the question is about (a = first, b = newest)
ALTER TABLE dup_checks ADD COLUMN IF NOT EXISTS member_ids BIGINT[];
ALTER TABLE sync_runs ADD COLUMN IF NOT EXISTS engine TEXT;  -- 'old' (browser) / 'new' (vendor/bank-scrapers)

-- Savings (pension, study fund…) at Clal: the logins (ID + mobile, encrypted) and every update as it came
CREATE TABLE IF NOT EXISTS savings_logins (
  id         SERIAL PRIMARY KEY,
  label      TEXT NOT NULL,
  creds      TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- year of birth: to leave out tracks for other ages (50–60, 60 and up, pension recipients)
ALTER TABLE savings_logins ADD COLUMN IF NOT EXISTS birth_year INT;
CREATE TABLE IF NOT EXISTS savings_snapshots (
  id         SERIAL PRIMARY KEY,
  login_id   INT NOT NULL REFERENCES savings_logins(id) ON DELETE CASCADE,
  taken_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  total      NUMERIC(14,2),
  raw        JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS savings_snapshots_login ON savings_snapshots (login_id, taken_at);

-- Bills that come by email (ועד, council, electricity): the PDF is kept in data/bills/<id>.pdf,
-- its lines are read from it, and each payment of the bill is linked to the charge that paid it.
CREATE TABLE IF NOT EXISTS bills (
  id          SERIAL PRIMARY KEY,
  message_id  TEXT NOT NULL UNIQUE,          -- Gmail's id of the mail
  format      TEXT NOT NULL,                 -- taktzivit | epr | amisragas
  source      TEXT NOT NULL,                 -- the sender's name ("ועד מקומי צופים")
  received_at TIMESTAMPTZ NOT NULL,
  subject     TEXT,
  filename    TEXT,
  pages       INT NOT NULL DEFAULT 0,        -- page images data/bills/<id>-p<n>.png
  period      TEXT,                          -- as written on the bill ("11-12/26")
  total       NUMERIC(12,2),
  items       JSONB NOT NULL DEFAULT '[]',   -- [{ label, amount, detail }]
  info        JSONB NOT NULL DEFAULT '{}',
  payments    JSONB NOT NULL DEFAULT '[]',   -- [{ date, amount, via, tx_id }]
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bills_payments ON bills USING gin (payments jsonb_path_ops);

-- The business book (Gabriela's business account): its own categories, events (each party) and what
-- each business line is. Kept apart from the household tables – the business is out of the budget.
CREATE TABLE IF NOT EXISTS biz_categories (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  icon        TEXT,
  kind        TEXT NOT NULL DEFAULT 'expense',   -- expense | income
  sort_order  INT NOT NULL DEFAULT 100
);
INSERT INTO biz_categories (name, icon, kind, sort_order)
SELECT * FROM (VALUES ('הכנסות מאירועים', '🎟️', 'income', 1), ('הכנסה אחרת', '💰', 'income', 2),
  ('דיג׳יי ומוזיקה', '🎧', 'expense', 10), ('אולם ומקום', '🏛️', 'expense', 11), ('צילום', '📸', 'expense', 12),
  ('עיצוב וקישוט', '🎈', 'expense', 13), ('אוכל ושתייה', '🍰', 'expense', 14), ('פרסום ושיווק', '📣', 'expense', 15),
  ('ציוד', '🎤', 'expense', 16), ('עמלות ותוכנות', '🧾', 'expense', 17), ('רואת חשבון ומסים', '📑', 'expense', 18),
  ('עמלות בנק', '🏦', 'expense', 17),
  ('הוצאה אחרת', '📦', 'expense', 30)) AS v(name, icon, kind, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM biz_categories);
-- bank fees: added once to a business book that already exists (not again if the family removed it)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM app_meta WHERE key = 'biz_cat_bank_fees') THEN
    INSERT INTO biz_categories (name, icon, kind, sort_order) VALUES ('עמלות בנק', '🏦', 'expense', 17) ON CONFLICT (name) DO NOTHING;
    INSERT INTO app_meta (key, value) VALUES ('biz_cat_bank_fees', '1') ON CONFLICT (key) DO NOTHING;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS biz_events (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  event_date  DATE NOT NULL,
  venue       TEXT,
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- what was agreed with each supplier for an event (DJ 3,000…) – what's left to pay is this minus what was paid
CREATE TABLE IF NOT EXISTS biz_event_lines (
  id          SERIAL PRIMARY KEY,
  event_id    INT NOT NULL REFERENCES biz_events(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  category_id INT REFERENCES biz_categories(id) ON DELETE SET NULL,
  amount      NUMERIC(12,2) NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS biz_tx (
  tx_id       BIGINT PRIMARY KEY REFERENCES transactions(id) ON DELETE CASCADE,
  category_id INT REFERENCES biz_categories(id) ON DELETE SET NULL,
  event_id    INT REFERENCES biz_events(id) ON DELETE SET NULL,
  line_id     INT REFERENCES biz_event_lines(id) ON DELETE SET NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- learned: a business line with this wording goes to this category (and was a payment to this supplier)
CREATE TABLE IF NOT EXISTS biz_rules (
  pattern     TEXT PRIMARY KEY,
  category_id INT REFERENCES biz_categories(id) ON DELETE CASCADE,
  line_name   TEXT
);
