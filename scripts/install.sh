#!/usr/bin/env bash
# התקנה של "התקציב שלנו" על שרת Ubuntu חדש (למשל Oracle Cloud חינמי).
# מריצים מתוך תיקיית הפרויקט:   ./scripts/install.sh
# אפשר להריץ שוב בכל זמן (למשל כדי להוסיף חשבון) – מה שכבר הוגדר נשמר.
set -euo pipefail
cd "$(dirname "$0")/.."

bold() { printf '\n\033[1m%s\033[0m\n' "$*"; }
ok()   { printf '\033[32m✓\033[0m %s\n' "$*"; }
warn() { printf '\033[33m!\033[0m %s\n' "$*"; }
ask()  { local a; read -r -p "$1 " a; printf '%s' "$a"; }
confirm() { local a; read -r -p "$1 [כ/ל] " a; [[ "$a" =~ ^(כ|כן|y|Y|yes)$ ]]; }
setenv() { # setenv KEY VALUE  (adds or replaces a line in .env)
  local k="$1" v="$2"
  if grep -q "^${k}=" .env; then
    grep -v "^${k}=" .env > .env.tmp && mv .env.tmp .env
  fi
  printf '%s=%s\n' "$k" "$v" >> .env
  chmod 600 .env
}
getenv() { grep "^$1=" .env 2>/dev/null | tail -1 | cut -d= -f2- || true; }

# ---------------------------------------------------------------- 1. Docker
bold "1/7  Docker"
if ! command -v docker >/dev/null 2>&1; then
  sudo apt-get update -q
  sudo apt-get install -y -q docker.io docker-compose-v2 || { curl -fsSL https://get.docker.com | sudo sh; }
fi
if ! sudo docker compose version >/dev/null 2>&1; then
  sudo apt-get install -y -q docker-compose-v2 || sudo apt-get install -y -q docker-compose-plugin
fi
sudo systemctl enable --now docker >/dev/null 2>&1 || true
ok "$(sudo docker compose version)"

# ---------------------------------------------------------------- 2. Firewall (Oracle Ubuntu images block 80/443)
bold "2/7  פתיחת פורטים 80 ו־443 בשרת"
if sudo iptables -S INPUT 2>/dev/null | grep -q -- '-j REJECT'; then
  for port in 80 443; do
    sudo iptables -C INPUT -p tcp --dport "$port" -m state --state NEW -j ACCEPT 2>/dev/null \
      || sudo iptables -I INPUT 5 -p tcp --dport "$port" -m state --state NEW -j ACCEPT
  done
  if command -v netfilter-persistent >/dev/null 2>&1; then sudo netfilter-persistent save >/dev/null 2>&1 || true; fi
  ok "פורטים 80/443 פתוחים בשרת"
else
  ok "אין חסימה בשרת"
fi
warn "ב־Oracle צריך לפתוח את 80 ו־443 גם באתר (Security List) – ראו README"

# ---------------------------------------------------------------- 3. Accounts
bold "3/7  חשבונות בנק ואשראי"
[ -f .env ] || { : > .env; chmod 600 .env; }

# company|prefix|Hebrew name|fields (SUFFIX:question,...)
COMPANIES=(
  "hapoalim|HAPOALIM|בנק הפועלים|USER_CODE:קוד משתמש,PASSWORD:סיסמה"
  "leumi|LEUMI|בנק לאומי|USERNAME:שם משתמש,PASSWORD:סיסמה"
  "discount|DISCOUNT|בנק דיסקונט|ID:תעודת זהות,PASSWORD:סיסמה,NUM:קוד מזהה"
  "mizrahi|MIZRAHI|מזרחי טפחות|USERNAME:שם משתמש,PASSWORD:סיסמה"
  "mercantile|MERCANTILE|בנק מרכנתיל|ID:תעודת זהות,PASSWORD:סיסמה,NUM:קוד מזהה"
  "beinleumi|BEINLEUMI|הבינלאומי|USERNAME:שם משתמש,PASSWORD:סיסמה"
  "otsarHahayal|OTSAR_HAHAYAL|אוצר החייל|USERNAME:שם משתמש,PASSWORD:סיסמה"
  "massad|MASSAD|בנק מסד|USERNAME:שם משתמש,PASSWORD:סיסמה"
  "pagi|PAGI|בנק פאג\"י|USERNAME:שם משתמש,PASSWORD:סיסמה"
  "yahav|YAHAV|בנק יהב|USERNAME:שם משתמש,NATIONAL_ID:תעודת זהות,PASSWORD:סיסמה"
  "max|MAX|Max|USERNAME:שם משתמש באתר Max,PASSWORD:סיסמה"
  "visaCal|CAL|כאל|USERNAME:שם משתמש באתר כאל,PASSWORD:סיסמה"
  "isracard|ISRACARD|ישראכרט|ID:תעודת זהות,CARD6_DIGITS:6 הספרות האחרונות של הכרטיס,PASSWORD:סיסמה"
  "amex|AMEX|אמריקן אקספרס|ID:תעודת זהות,CARD6_DIGITS:6 הספרות האחרונות של הכרטיס,PASSWORD:סיסמה"
  "beyahadBishvilha|BEYAHAD|ביחד בשבילך|ID:תעודת זהות,PASSWORD:סיסמה"
  "behatsdaa|BEHATSDAA|בהצדעה|ID:תעודת זהות,PASSWORD:סיסמה"
)

list_accounts() {
  local found=0
  for row in "${COMPANIES[@]}"; do
    IFS='|' read -r _ prefix name _ <<<"$row"
    for n in "" _2 _3 _4 _5; do
      if grep -q "^${prefix}${n}_PASSWORD=" .env; then echo "   • ${name}${n:+ ${n#_}}"; found=1; fi
    done
  done
  [ $found = 1 ] || echo "   (עוד אין)"
}

add_account() {
  echo
  local i=1
  for row in "${COMPANIES[@]}"; do IFS='|' read -r _ _ name _ <<<"$row"; printf '  %2d) %s\n' "$i" "$name"; i=$((i+1)); done
  local pick; pick=$(ask "מספר החברה:")
  [[ "$pick" =~ ^[0-9]+$ ]] && [ "$pick" -ge 1 ] && [ "$pick" -le ${#COMPANIES[@]} ] || { warn "מספר לא תקין"; return; }
  IFS='|' read -r company prefix name fields <<<"${COMPANIES[$((pick-1))]}"
  # second login of the same company → PREFIX_2 …
  local pre="$prefix" n=1
  while grep -q "^${pre}_PASSWORD=" .env; do n=$((n+1)); pre="${prefix}_${n}"; done
  [ $n -gt 1 ] && echo "   (זה החשבון ה־$n של ${name})"
  IFS=',' read -ra fl <<<"$fields"
  for f in "${fl[@]}"; do
    local key="${f%%:*}" q="${f#*:}" val
    if [ "$key" = PASSWORD ]; then read -r -s -p "   ${q}: " val; echo; else read -r -p "   ${q}: " val; fi
    [ -n "$val" ] || { warn "ריק – מדלגים על החשבון"; return; }
    setenv "${pre}_${key}" "$val"
  done
  local dflt="$name"; [ $n -gt 1 ] && dflt="$name $n"
  local label; label=$(ask "   איך לקרוא לו באפליקציה? (Enter = ${dflt})")
  [ -n "$label" ] && setenv "${pre}_LABEL" "$label"
  ok "נוסף: ${label:-$name}"
}

echo "חשבונות שכבר מוגדרים:"; list_accounts
echo "הסיסמאות נשמרות רק בשרת הזה, בקובץ .env (רק אתם יכולים לקרוא אותו)."
while confirm "להוסיף חשבון בנק או כרטיס אשראי?"; do add_account; done

# ---------------------------------------------------------------- 4. Address + database settings
bold "4/7  כתובת האתר ומסד הנתונים"
if [ -z "$(getenv SITE_ADDRESS)" ]; then
  ip=$(curl -fsS --max-time 10 https://api.ipify.org || curl -fsS --max-time 10 https://ifconfig.me || true)
  def=""; [ -n "$ip" ] && def="budget.${ip//./-}.sslip.io"
  addr=$(ask "כתובת האתר (Enter = ${def:-אין}):"); addr="${addr:-$def}"
  [ -n "$addr" ] || { warn "צריך כתובת. אפשר להריץ שוב אחר כך."; exit 1; }
  setenv SITE_ADDRESS "$addr"
fi
ok "כתובת: https://$(getenv SITE_ADDRESS)"

if [ -z "$(getenv DATABASE_URL)" ]; then
  pw=$(openssl rand -hex 24)
  setenv COMPOSE_PROFILES db
  setenv DB_NETWORK family-budget-net
  setenv POSTGRES_PASSWORD "$pw"
  setenv DATABASE_URL "postgres://family_budget:${pw}@db:5432/family_budget"
fi
net=$(getenv DB_NETWORK); net="${net:-family-budget-net}"
sudo docker network inspect "$net" >/dev/null 2>&1 || sudo docker network create "$net" >/dev/null
mkdir -p data/screenshots data/profiles
sudo chown -R 1000:1000 data   # the app runs as user "node" (uid 1000)
ok "מסד נתונים מוגדר"

# ---------------------------------------------------------------- 5. Build + start the database
bold "5/7  בנייה (בפעם הראשונה זה לוקח כמה דקות)"
sudo COMPOSE_BAKE=false docker compose build -q
if grep -q '^COMPOSE_PROFILES=.*db' .env; then
  sudo docker compose up -d db
  for _ in $(seq 1 30); do sudo docker compose exec -T db pg_isready -U family_budget >/dev/null 2>&1 && break; sleep 2; done
fi
sudo docker compose run --rm worker node src/cli/migrate.js >/dev/null
ok "מוכן"

# ---------------------------------------------------------------- 6. First login to the bank / cards
bold "6/7  בדיקת חיבור לחשבונות"
for pre in HAPOALIM HAPOALIM_2 HAPOALIM_3; do
  grep -q "^${pre}_PASSWORD=" .env || continue
  id="hapoalim"; [ "$pre" != HAPOALIM ] && id="hapoalim_${pre##*_}"
  if [ ! -d "data/profiles/${id}" ] || [ -z "$(ls -A "data/profiles/${id}" 2>/dev/null)" ]; then
    echo "בנק הפועלים שולח קוד SMS בכניסה מהשרת בפעם הראשונה. כשתתבקשו – הקלידו את הקוד."
    confirm "לחבר עכשיו את ${id}?" && sudo docker compose run --rm worker node src/cli/pair.js "$id" || true
  fi
done
if confirm "לבדוק עכשיו שכל החשבונות מתחברים? (כמה דקות)"; then
  sudo docker compose run --rm worker node src/cli/check.js --dry-run || warn "חלק מהחשבונות לא התחברו – אפשר לבדוק שוב אחר כך"
fi

# ---------------------------------------------------------------- 7. Users + start
bold "7/7  משתמשים והפעלה"
users=$(sudo docker compose run --rm -T worker node -e "
  import('./src/db.js').then(async ({ createPool }) => { const p = createPool();
    const r = await p.query('SELECT count(*)::int n FROM users'); console.log(r.rows[0].n); await p.end(); })" 2>/dev/null | tail -1 || echo 0)
if [ "${users:-0}" = "0" ]; then
  echo "כל בן משפחה נכנס עם שם וסיסמה משלו (את השאר אפשר להוסיף אחר כך באפליקציה)."
  name=$(ask "השם שלך:")
  [ -n "$name" ] && sudo docker compose run --rm worker node src/cli/add-user.js "$name"
fi
sudo docker compose up -d
ok "הכל רץ"

if ! crontab -l 2>/dev/null | grep -q auto-update.sh; then
  echo
  echo "עדכונים אוטומטיים: כל 10 דקות השרת בודק אם יש גרסה חדשה בגיטהאב ומתקין אותה."
  echo "שימו לב: מי שמנהל את הריפו יכול להריץ קוד בשרת שלכם (ליד הסיסמאות). הפעילו רק אם אתם סומכים עליו."
  if confirm "להפעיל עדכונים אוטומטיים?"; then
    (crontab -l 2>/dev/null; echo "*/10 * * * * $(pwd)/scripts/auto-update.sh >> $HOME/family-budget-update.log 2>&1") | crontab -
    ok "עדכונים אוטומטיים פעילים"
  fi
fi

bold "🎉 סיימנו!"
echo "פתחו בטלפון: https://$(getenv SITE_ADDRESS)"
echo "בכרום: ⋮ ← 'הוספה למסך הבית', ואז באפליקציה: הגדרות ← התראות."
echo "הסנכרון הראשון רץ עכשיו ברקע; ההוצאות יופיעו תוך כמה דקות."
