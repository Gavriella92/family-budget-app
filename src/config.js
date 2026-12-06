// Central configuration. Everything comes from environment variables (.env on the server).

export const SEED_CATEGORIES = [
  // budgets are set by each family in the app (הגדרות ← תקציב חודשי)
  { name: 'לקבועים', budget: null },
  { name: 'סופר', budget: null },
  { name: 'דלק, מוביט וחניונים', budget: null },
  { name: 'ביגוד ומסעדות', budget: null },
  { name: 'בזבוזים משתנים', budget: null },
  { name: 'אחר', budget: null, fallback: true },
];

// Categories added after the first install (applied once each, by version).
export const CATEGORY_MIGRATIONS = [
  { version: 2, add: [{ name: 'מזומן', budget: null }] },
  {
    version: 3,
    icons: {
      'לקבועים': '🧾', 'סופר': '🛒', 'דלק, מוביט וחניונים': '⛽', 'ביגוד ומסעדות': '🍽️',
      'בזבוזים משתנים': '🛍️', 'מזומן': '💵', 'אחר': '❓',
    },
    // Sub-sections of the fixed expenses (each can get its own expected amount in the app)
    subs: [{
      parent: 'לקבועים',
      items: [
        { name: 'דיור', icon: '🏠' },
        { name: 'הלוואות', icon: '💳' },
        { name: 'חשבונות הבית', icon: '💡' },
        { name: 'ביטוחים ובריאות', icon: '🛡️' },
        { name: 'תקשורת ומנויים', icon: '📱' },
        { name: 'רכב', icon: '🚗' },
        { name: 'חינוך וחוגים', icon: '🎓' },
        { name: 'דמי כיס', icon: '🧒' },
        { name: 'טיפוח', icon: '💇' },
        { name: 'עמלות', icon: '🏦' },
      ],
    }],
  },
];

// Bank-account lines that are the monthly lump-sum charge of a credit card.
// Those are excluded so every purchase is counted once (on the card itself).
// Override with CARD_SETTLEMENT_PATTERNS="pattern1|pattern2" after checking real data.
const DEFAULT_SETTLEMENT_PATTERNS = [
  'מקס איט',
  'max it',
  'לאומי קארד',
  'כ\\.א\\.ל',
  '(^|[\\s-])כאל([\\s-]|$)',
  'ויזה כאל',
  'כרטיסי אשראי',
  'ישראכרט',
  'מא?סטר ?קא?רד', // the Isracard bill of a bank's Mastercard: "מסטרקרד" / "מאסטרקארד" / "מסטר קארד"
  'mastercard',
  'אמריקן אקספרס',
  'דיינרס',
  'לאומי ויזה',
  'כרטיס אשראי',
];

/** Which card company a bank's card-bill line belongs to (for "the card isn't connected") */
export const SETTLEMENT_COMPANY = [
  [/ישראכרט|מא?סטר ?קא?רד|mastercard/i, 'isracard', 'ישראכרט'],
  [/אמריקן אקספרס|amex/i, 'amex', 'אמריקן אקספרס'],
  [/מקס איט|max it|לאומי קארד|לאומי ויזה/i, 'max', 'Max'],
  [/כ\.א\.ל|(^|[\s-])כאל([\s-]|$)|ויזה כאל/i, 'visaCal', 'כאל'],
  [/דיינרס/i, 'visaCal', 'דיינרס'],
];

export function settlementRegex() {
  const src = process.env.CARD_SETTLEMENT_PATTERNS || DEFAULT_SETTLEMENT_PATTERNS.join('|');
  return new RegExp(src, 'i');
}

export { providerConfigs } from './providers.js';

// Note: no failure screenshots from the library. When the page is already gone,
// taking the screenshot fails and replaces the real error message.
export function scraperBrowserOptions() {
  const opts = {
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=he-IL'],
    defaultTimeout: Number(process.env.SCRAPER_TIMEOUT_MS || 90000),
    timeout: Number(process.env.SCRAPER_TIMEOUT_MS || 90000),
  };
  if (process.env.CHROMIUM_PATH) opts.executablePath = process.env.CHROMIUM_PATH;
  return opts;
}

