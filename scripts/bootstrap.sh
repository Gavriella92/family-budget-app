#!/usr/bin/env bash
# Installs everything on a brand-new Ubuntu server, with no questions asked.
# Meant to run once at first boot, from the "Initialization script" (cloud-init) that the
# install wizard creates:
#   export SETUP_CODE=XXXX-XXXX AUTO_UPDATE=1
#   curl -fsSL https://raw.githubusercontent.com/<owner>/<repo>/main/scripts/bootstrap.sh | bash
# Afterwards the family opens https://budget.<ip>.sslip.io and finishes in the browser
# (first user, bank / card logins, SMS code).
# Log: /var/log/family-budget-install.log
set -euo pipefail
exec > >(tee -a /var/log/family-budget-install.log) 2>&1
echo "=== $(date -Is) family-budget bootstrap ==="

REPO_URL="${REPO_URL:-https://github.com/Gavriella92/family-budget-app.git}"
APP_USER="${APP_USER:-ubuntu}"
id "$APP_USER" >/dev/null 2>&1 || APP_USER="$(getent passwd 1000 | cut -d: -f1)"
APP_HOME="$(getent passwd "$APP_USER" | cut -d: -f6)"
DIR="$APP_HOME/family-budget"
export DEBIAN_FRONTEND=noninteractive
APT="apt-get -o DPkg::Lock::Timeout=900 -y -q"

# 1. Some memory headroom for the build on small servers
if [ "$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)" -lt 3000 ] && ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# 2. Docker + git
$APT update
$APT install git curl openssl ca-certificates
if ! command -v docker >/dev/null 2>&1; then
  $APT install docker.io docker-compose-v2 || curl -fsSL https://get.docker.com | sh
fi
docker compose version >/dev/null 2>&1 || $APT install docker-compose-v2 || $APT install docker-compose-plugin
systemctl enable --now docker

# 3. Open 80/443 in the server's own firewall (Oracle's Ubuntu images block them)
for port in 80 443; do
  iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport "$port" -j ACCEPT
done
command -v netfilter-persistent >/dev/null 2>&1 && netfilter-persistent save || true

# 4. The code
if [ ! -d "$DIR/.git" ]; then
  sudo -u "$APP_USER" git clone -q "$REPO_URL" "$DIR"
fi
cd "$DIR"

# 5. Settings (.env, readable only by the app user)
ip=""
for _ in $(seq 1 30); do
  ip=$(curl -fsS --max-time 10 https://api.ipify.org || curl -fsS --max-time 10 https://ifconfig.me || true)
  [[ "$ip" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] && break
  sleep 10
done
[ -n "$ip" ] || { echo "Could not find the public IP"; exit 1; }
if [ ! -f .env ]; then
  pw=$(openssl rand -hex 24)
  umask 077
  cat > .env <<EOF
SITE_ADDRESS=budget.${ip//./-}.sslip.io
SETUP_CODE=${SETUP_CODE:-}
COMPOSE_PROFILES=db
DB_NETWORK=family-budget-net
POSTGRES_PASSWORD=${pw}
DATABASE_URL=postgres://family_budget:${pw}@db:5432/family_budget
EOF
  chown "$APP_USER:$APP_USER" .env
fi
mkdir -p data/screenshots data/profiles
chown -R 1000:1000 data   # the app runs as user "node" (uid 1000)
docker network inspect family-budget-net >/dev/null 2>&1 || docker network create family-budget-net >/dev/null

# 6. Build and start (the first build takes a few minutes)
COMPOSE_BAKE=false docker compose build -q
docker compose up -d

# 7. Automatic updates (optional)
if [ "${AUTO_UPDATE:-0}" = "1" ]; then
  line="*/10 * * * * $DIR/scripts/auto-update.sh >> $APP_HOME/family-budget-update.log 2>&1"
  # (no crontab yet → "crontab -l" and grep fail; that must not stop the install)
  { crontab -u "$APP_USER" -l 2>/dev/null | grep -v auto-update.sh || true; echo "$line"; } | crontab -u "$APP_USER" -
fi

echo "=== $(date -Is) done: https://budget.${ip//./-}.sslip.io ==="
