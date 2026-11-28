// Built-in classification rules, based on what the first real sync showed.
// They are added once per version (app_meta "rules_version"), so rules the family
// deletes or edits in the app are not re-created.
//
// merchant: case-insensitive substring of the description ('' = any description)
// memo:     optional substring of the memo
// Rules with an account or memo condition win over plain merchant rules.

const C = {
  FIXED: 'לקבועים',
  SUPER: 'סופר',
  FUEL: 'דלק, מוביט וחניונים',
  FUN: 'ביגוד ומסעדות',
  VAR: 'בזבוזים משתנים',
  CASH: 'מזומן',
};

const m = (category, ...merchants) => merchants.map((merchant) => ({ category, merchant }));

export const RULE_SEEDS = [
  {
    version: 1,
    rules: [
      // Fixed: housing, loans, municipality, schools, utilities, insurance, telecom, subscriptions
      ...m(C.FIXED,
        'למשכנתא', 'משכנתא', 'הוק הלו', 'הלוואה', 'ארנונה',
        'חברת החשמל', 'תאגיד', 'פזגז', 'אמישראגז', 'סופרגז',
        'ביטוח', 'הראל', 'הפניקס', 'מגדל', 'מנורה', 'איילון', 'כלל ', 'ישיר ',
        'מכבי', 'כללית', 'מאוחדת', 'לאומית',
        'סלקום', 'פרטנר', 'פלאפון', 'הוט ', 'הוט-', 'הוט מובייל', 'hot mobile', 'בזק', 'yes ', 'גולן טלקום', '012', '019',
        'netflix', 'spotify', 'openai', 'chatgpt', 'apple.com/bill', 'google', 'youtube', 'disney',
        'דמי כרטיס', 'עמלת', 'דמי ניהול'),
      { category: C.FIXED, merchant: '', memo: 'הוראת קבע', priority: 200 },

      // Supermarkets
      ...m(C.SUPER,
        'שופרסל', 'רמי לוי', 'אושר עד', 'ויקטורי', 'יוחננוף', 'מחסני השוק', 'מחסני הש', 'קרפור', 'carrefour',
        'יינות ביתן', 'טיב טעם', 'חצי חינם', 'מינימרקט', 'am:pm', 'פרש מרקט', 'קשת טעמים', 
        'osher ad', 'shufersal', 'rami levy'),

      // Fuel, transport, parking
      ...m(C.FUEL,
        'פז ', 'פז-', 'paz', 'דלק ', 'סונול', 'sonol', 'דור אלון', 'ten ', 'טן ', 'yellow', 
        'מוביט', 'moovit', 'פנגו', 'pango', 'סלופארק', 'cellopark', 'חניון', 'חניה', 'אחוזות החוף חני',
        'כביש 6', 'כביש חוצה', 'דרך ארץ', 'רב קו', 'רב-קו', 'רכבת ישראל', 'gett', 'יאנגו', 'yango'),

      // Clothes & eating out
      ...m(C.FUN,
        'wolt', 'וולט', 'תן ביס', '10bis', 'משלוחה', 'mishloha', 'קופי בין', 'ארומה', 'קפה', 'cafe', 'coffee',
        'מסעד', 'מקדונלד', 'mcdonald', 'בורגר', 'burger', 'פיצה', 'pizza', 'שווארמה', 'פלאפל', 'סושי', 'גלידה',
        'castro', 'קסטרו', 'fox', 'פוקס', 'h&m', 'zara', 'זארה', 'shein', 'terminal x', 'טרמינל', 'רנואר', 'renuar',
        'golf', 'גולף', 'אמריקן איגל', 'nike', 'adidas', 'שילב', 'נעלי'),

      // Cash
      // Cash wins over the shop name ("כספומט מחסני השוק" is cash, not groceries)
      ...['כספומט', 'משיכת מזומן', 'משיכה מבנקט', 'משיכת מזומנים', 'בנקט'].map((merchant) => ({ category: C.CASH, merchant, priority: 50 })),
    ],
  },
  {
    version: 2,
    rules: [
      // Cash must beat the shop name in ATM lines like "כספומט מחסני הש צופים"
      ...['כספומט', 'משיכת מזומן', 'משיכה מבנקט', 'משיכת מזומנים', 'בנקט'].map((merchant) => ({ category: C.CASH, merchant, priority: 50 })),
      ...m(C.FIXED, 'ועד מקומי', 'מועצה דתית', 'מועצה אזורית', 'anthropic', 'claude', 'מוסך',
        'מתחם כושר', 'מכון כושר', 'כושר', 'חדר כושר'),
      ...m(C.SUPER, 'שפע זול', 'מכולת', 'שוק העיר', 'פירות', 'ירקות', 'קצביה', 'אטליז'),
      ...m(C.FUEL, 'חניונ', 'רכבת ישראל', 'אלונית'),
      ...m(C.FUN, 'אילנס', 'כנאפה', 'מאפה', 'מאפיית', 'מאפייה', "ג'אפן ג'אפן", 'סיבוס', 'cibus',
        'מזנון', 'קרולינה למקה', 'מכונות אוטומ', 'אסתריקה', 'רולדין', 'גלידריה'),
      ...m(C.VAR, 'ksp', 'iherb', 'אייס', 'ace ', 'סופרפארם', 'סופר-פארם', 'super-pharm', 'איקאה', 'ikea',
        'אכסניות', 'פארק הקרח', 'תמנון', 'ברייב סטיישן', 'מקס סטוק', 'max stock', 'ספרים', 'צעצועים', 'טויס'),
    ],
  },
  {
    version: 3,
    rules: [
      // PayBox / Bit: the card doesn't say who got the money – variable spending unless tagged
      ...['paybox', 'פייבוקס', 'bit'].map((merchant) => ({ category: C.VAR, merchant, priority: 150 })),
      // Kids' pocket money (MyMax loads)
      ...m(C.FIXED, 'mymax'),
    ],
  },
  {
    version: 4,
    rules: [
      // Refund of the card fee goes back to where the fee was counted
      { category: C.FIXED, merchant: '', memo: 'זיכוי בגין שימוש בכרטיס' },
    ],
  },
  {
    version: 5,
    // Fixed expenses → their sub-section. Priority 90 beats the older "לקבועים" rules.
    rules: [
      ...[
        ['דיור', 'למשכנתא', 'משכנתא', 'ארנונה', 'ועד מקומי', 'מועצה אזורית', 'מועצה דתית', 'ועד בית'],
        ['הלוואות', 'הוק הלו', 'הלוואה', 'הלואה'],
        ['חשבונות הבית', 'חברת החשמל', 'תאגיד', 'פזגז', 'אמישראגז', 'סופרגז'],
        ['ביטוחים ובריאות', 'ביטוח', 'הראל', 'הפניקס', 'מגדל', 'מנורה', 'איילון', 'כלל ', 'ישיר ', 'מכבי', 'כללית', 'מאוחדת', 'לאומית'],
        ['תקשורת ומנויים', 'סלקום', 'פרטנר', 'פלאפון', 'הוט ', 'הוט-', 'הוט מובייל', 'hot mobile', 'בזק', 'yes ', 'גולן טלקום',
          'netflix', 'spotify', 'openai', 'chatgpt', 'anthropic', 'claude', 'apple.com/bill', 'google', 'youtube', 'disney'],
        ['רכב', 'מוסך', 'איתוראן', 'פוינטר', 'טסט', 'רישוי'],
        ['חינוך וחוגים', 'צופים מזכירות', 'מזכירות צופים', 'מתחם כושר', 'מכון כושר', 'כושר', 'חדר כושר', 'חוג', 'בית ספר'],
        ['דמי כיס', 'mymax'],
        ['טיפוח', 'מספרה', 'תספורת', 'ציפורניים', ],
        ['עמלות', 'דמי כרטיס', 'עמלת', 'דמי ניהול'],
      ].flatMap(([category, ...merchants]) => merchants.map((merchant) => ({ category, merchant, priority: 90 }))),
      { category: 'עמלות', merchant: '', memo: 'זיכוי בגין שימוש בכרטיס', priority: 90 },
    ],
  },
];
