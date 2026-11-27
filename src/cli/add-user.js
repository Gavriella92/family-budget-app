// Create (or reset the password of) an app user.
// Usage: sudo docker compose run --rm worker node src/cli/add-user.js <name>
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { createPool, migrate } from '../db.js';
import { hashPassword } from '../auth.js';

const name = (process.argv[2] || '').trim();
if (!name) { console.error('Usage: node src/cli/add-user.js <name>'); process.exit(1); }

const rl = readline.createInterface({ input: stdin, output: stdout });
const pw = process.env.NEW_PASSWORD || (await rl.question(`Password for ${name} (at least 8 characters): `));
rl.close();
if (pw.length < 8) { console.error('Password too short.'); process.exit(1); }

const pool = createPool();
try {
  await migrate(pool);
  const hash = await hashPassword(pw);
  const r = await pool.query(
    `INSERT INTO users (name, password_hash) VALUES ($1, $2)
     ON CONFLICT (name) DO UPDATE SET password_hash = EXCLUDED.password_hash RETURNING (xmax = 0) AS created`, [name, hash]);
  await pool.query('DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE name=$1)', [name]);
  console.log(r.rows[0].created ? `✅ User "${name}" created.` : `✅ Password for "${name}" updated (logged out everywhere).`);
} finally {
  await pool.end();
}
