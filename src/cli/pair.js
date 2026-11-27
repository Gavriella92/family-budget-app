// One-time "approve this device" login for Bank Hapoalim, from the terminal.
// (The same can be done in the app: settings → accounts.)
//   sudo docker compose run --rm worker node src/cli/pair.js hapoalim
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { createPool, migrate } from '../db.js';
import { configuredProviders } from '../providers.js';
import { pairHapoalim } from '../pairing.js';

const provider = process.argv[2] || 'hapoalim';
const pool = createPool();
await migrate(pool);
const cfg = (await configuredProviders(pool)).find((p) => p.id === provider);
await pool.end();
if (!cfg || cfg.company !== 'hapoalim') {
  console.error(`"${provider}" is not a configured Hapoalim login (e.g. hapoalim, hapoalim_2).`);
  process.exit(1);
}
const rl = readline.createInterface({ input: stdin, output: stdout });
const r = await pairHapoalim(cfg, {
  log: (m) => console.log(m),
  askCode: (attempt) => rl.question(attempt === 1
    ? '📱 Enter the SMS code you just got from Hapoalim: '
    : `The code was not accepted (attempt ${attempt}/3). Enter the code again (or a new one): `),
});
rl.close();
console.log(r.ok ? `✅ ${r.message}` : `❌ ${r.message}`);
process.exit(r.ok ? 0 : 1);
