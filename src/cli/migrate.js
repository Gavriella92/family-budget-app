import { createPool, migrate } from '../db.js';

const pool = createPool();
try {
  await migrate(pool);
  const { rows } = await pool.query('SELECT name, monthly_budget FROM categories ORDER BY sort_order');
  console.log('DB ready. Categories:');
  for (const r of rows) console.log(`  - ${r.name}: ${r.monthly_budget ?? 'ללא תקציב'}`);
} finally {
  await pool.end();
}
