// Re-apply rules to all stored lines (except ones a person categorized by hand).
import { createPool, migrate } from '../db.js';
import { classify } from '../classify.js';

const pool = createPool();
try {
  await migrate(pool);
  const r = await classify(pool, { sinceDays: 3650 });
  console.log(`Checked ${r.checked} lines, updated ${r.changed}.`);
} finally {
  await pool.end();
}
