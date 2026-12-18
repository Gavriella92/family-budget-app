// Reads the older years of Gemel-Net / Pension-Net (2020 on, 2022 among them) from data.gov.il and saves them.
// The comparison does it by itself in the background; this shows what was found, and can force a new read.
// Usage on the server:
//   cd ~/family-budget && sudo docker compose exec -T sync node src/cli/mof-history.js
import { ensureHistory, HISTORY_FROM } from '../mofHistory.js';
import { RESOURCES } from '../mof.js';

const t0 = Date.now();
console.log(`קורא את השנים הקודמות ממשרד האוצר (מ־${HISTORY_FROM % 100}/${Math.floor(HISTORY_FROM / 100)})…`);
const h = await ensureHistory(RESOURCES, { force: true, log: (s) => console.log(s) });
for (const kind of ['gemel', 'pension']) {
  const rows = h[kind] || [];
  const ps = rows.map((r) => Number(r.REPORT_PERIOD));
  const funds = new Set(rows.map((r) => r.FUND_ID));
  const y22 = rows.filter((r) => r.REPORT_PERIOD.startsWith('2022')).length;
  console.log(`\n${kind === 'gemel' ? 'גמל נט' : 'פנסיה נט'}: ${rows.length} חודשים של ${funds.size} מסלולים${ps.length ? ` · מ־${Math.min(...ps)} עד ${Math.max(...ps)}` : ''} · מתוכם 2022: ${y22}`);
}
console.log(`\nנשמר. (${Math.round((Date.now() - t0) / 1000)} שניות)`);
