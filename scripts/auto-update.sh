#!/usr/bin/env bash
# Pull new code from GitHub and redeploy, only when something changed.
# Runs every minute from cron (installed by bootstrap.sh / install.sh); a check is one small
# request to GitHub – the rebuild happens only when there's a new version.
set -euo pipefail
cd "$(dirname "$0")/.."
DIR="$(pwd)"

# one run at a time (a rebuild can take longer than a minute)
exec 9>"/tmp/family-budget-update.lock"
flock -n 9 || exit 0

# older installs checked every 10 minutes – move them to every minute
if crontab -l 2>/dev/null | grep -q '^\*/10 .*auto-update.sh'; then
  crontab -l 2>/dev/null | sed 's#^\*/10 \(.*auto-update.sh\)#* \1#' | crontab - || true
fi

# what's running – shown in the app's settings
stamp() {
  printf '{"commit":"%s","at":"%s"}\n' "$(git rev-parse --short HEAD)" "$(date -Is)" | sudo tee data/version.json >/dev/null || true
}

git fetch -q origin main
if [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ]; then
  [ -f data/version.json ] || stamp
  exit 0
fi
echo "$(date -Is) updating $(git rev-parse --short HEAD) -> $(git rev-parse --short origin/main)"
git merge -q --ff-only origin/main
sudo COMPOSE_BAKE=false docker compose build -q
sudo docker compose up -d
stamp
echo "$(date -Is) done"
