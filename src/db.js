import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { SEED_CATEGORIES, CATEGORY_MIGRATIONS } from './config.js';
import { RULE_SEEDS } from './rules-seed.js';

// Keep NUMERIC as JS numbers (amounts are small enough).
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));

const here = path.dirname(fileURLToPath(import.meta.url));

export function createPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing. Run scripts/setup-db.sh first (see README).');
  }
  return new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
}

export async function migrate(pool) {
  const sql = await fs.readFile(path.join(here, '..', 'db', 'schema.sql'), 'utf8');
  await pool.query(sql);
  // Seed categories only once (an empty table means a fresh install).
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM categories');
  if (rows[0].n === 0) {
    let order = 1;
    for (const c of SEED_CATEGORIES) {
      await pool.query(
        'INSERT INTO categories (name, monthly_budget, sort_order, is_fallback) VALUES ($1, $2, $3, $4)',
        [c.name, c.budget, order++, Boolean(c.fallback)],
      );
    }
  }
  // Later category additions, applied once each (so a category the family
  // deletes or renames in the app is not re-created on the next start).
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('categories_version', '1') ON CONFLICT (key) DO NOTHING`);
  const cur = Number((await pool.query(`SELECT value FROM app_meta WHERE key='categories_version'`)).rows[0].value);
  for (const m of CATEGORY_MIGRATIONS.filter((x) => x.version > cur).sort((a, b) => a.version - b.version)) {
    for (const [name, icon] of Object.entries(m.icons || {})) {
      await pool.query('UPDATE categories SET icon=$2 WHERE name=$1 AND icon IS NULL', [name, icon]);
    }
    for (const group of m.subs || []) {
      const parent = (await pool.query('SELECT id FROM categories WHERE name=$1 AND parent_id IS NULL', [group.parent])).rows[0];
      if (!parent) continue; // the family removed/renamed it
      let order = 1;
      for (const sub of group.items) {
        await pool.query(
          `INSERT INTO categories (name, icon, parent_id, sort_order) VALUES ($1, $2, $3, $4) ON CONFLICT (name) DO NOTHING`,
          [sub.name, sub.icon, parent.id, order++],
        );
      }
    }
    for (const c of m.add || []) {
      // Put new categories just before the fallback ("אחר").
      await pool.query(
        `INSERT INTO categories (name, monthly_budget, sort_order)
         VALUES ($1, $2, COALESCE((SELECT sort_order FROM categories WHERE is_fallback), 100))
         ON CONFLICT (name) DO NOTHING`,
        [c.name, c.budget],
      );
      await pool.query('UPDATE categories SET sort_order = sort_order + 1 WHERE is_fallback');
    }
    // (icons for categories added in this same version)
    for (const [name, icon] of Object.entries(m.icons || {})) {
      await pool.query('UPDATE categories SET icon=$2 WHERE name=$1 AND icon IS NULL', [name, icon]);
    }
    await pool.query(`UPDATE app_meta SET value=$1 WHERE key='categories_version'`, [String(m.version)]);
  }
  await seedRules(pool);
  await seedIncome(pool);
  // First time: build the fixed-payments list from what's already known.
  const once = await pool.query(`INSERT INTO app_meta (key, value) VALUES ('fixed_detected', '1') ON CONFLICT (key) DO NOTHING`);
  if (once.rowCount) {
    const { detectFixedItems } = await import('./fixed.js');
    await detectFixedItems(pool);
  }
  const repair = await pool.query(`INSERT INTO app_meta (key, value) VALUES ('fixed_repair_v2', '1') ON CONFLICT (key) DO NOTHING`);
  if (repair.rowCount) {
    const { repairAutoItems, detectFixedItems } = await import('./fixed.js');
    await repairAutoItems(pool);
    await detectFixedItems(pool);
  }
  // Family rules that only repeat the default (בזבוזים משתנים) are noise – remove them once
  if ((await pool.query(`INSERT INTO app_meta (key, value) VALUES ('rules_default_cleanup_v1', '1') ON CONFLICT (key) DO NOTHING`)).rowCount) {
    const { unknownCategoryId, ruleIsRedundant } = await import('./classify.js');
    const def = await unknownCategoryId(pool);
    const all = (await pool.query('SELECT * FROM rules')).rows;
    const drop = all.filter((r) => r.created_by && r.created_by !== 'seed' && ruleIsRedundant(r, all, def)).map((r) => r.id);
    if (drop.length) await pool.query('DELETE FROM rules WHERE id = ANY($1::int[])', [drop]);
  }
  // New spending that lands in בזבוזים משתנים waits for a ✓ – from now on (not old history)
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('var_review_since', now()::text) ON CONFLICT (key) DO NOTHING`);
  // PayBox/Bit wait for tagging only from now on (older transfers keep their categories)
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('p2p_manual_since', now()::text) ON CONFLICT (key) DO NOTHING`);
  if ((await pool.query(`INSERT INTO app_meta (key, value) VALUES ('fixed_p2p_v3', '1') ON CONFLICT (key) DO NOTHING`)).rowCount) {
    const { removeP2PAutoItems } = await import('./fixed.js');
    await removeP2PAutoItems(pool);
  }
}

// Starting point for income; each family names its salaries and amounts in the app.
const INCOME_SEED = [
  { name: 'משכורות', icon: '💼', expected: null, patterns: 'משכורת|שכר' },
  { name: 'קצבאות', icon: '👶', expected: null, patterns: 'קצבת|ביטוח לאומי|בטוח לאומי' },
  { name: 'ביט ופייבוקס שקיבלנו', icon: '📲', expected: null, patterns: 'bit|בביט|paybox|פייבוקס' },
];
async function seedIncome(pool) {
  const done = await pool.query(`INSERT INTO app_meta (key, value) VALUES ('income_seeded', '1') ON CONFLICT (key) DO NOTHING`);
  if (!done.rowCount) return;
  let order = 1;
  for (const s of INCOME_SEED) {
    await pool.query(
      'INSERT INTO income_sources (name, icon, expected_amount, patterns, sort_order) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (name) DO NOTHING',
      [s.name, s.icon, s.expected, s.patterns, order++]);
  }
}

async function seedRules(pool) {
  await pool.query(`INSERT INTO app_meta (key, value) VALUES ('rules_version', '0') ON CONFLICT (key) DO NOTHING`);
  const cur = Number((await pool.query(`SELECT value FROM app_meta WHERE key='rules_version'`)).rows[0].value);
  const cats = Object.fromEntries((await pool.query('SELECT id, name FROM categories')).rows.map((r) => [r.name, r.id]));
  for (const v of RULE_SEEDS.filter((x) => x.version > cur).sort((a, b) => a.version - b.version)) {
    for (const r of v.rules) {
      const categoryId = r.category ? cats[r.category] : null;
      if (r.category && !categoryId) continue; // category was removed by the family
      const key = `v${v.version}:${r.category ?? r.exclude}:${r.merchant}:${r.memo ?? ''}:${r.account ?? ''}`;
      await pool.query(
        `INSERT INTO rules (priority, merchant_pattern, memo_pattern, account_number, category_id, exclude_reason, created_by, seed_key)
         VALUES ($1, $2, $3, $4, $5, $6, 'seed', $7) ON CONFLICT (seed_key) DO NOTHING`,
        [r.priority ?? 100, r.merchant, r.memo ?? null, r.account ?? null, categoryId, r.exclude ?? null, key],
      );
    }
    await pool.query(`UPDATE app_meta SET value=$1 WHERE key='rules_version'`, [String(v.version)]);
  }
}
