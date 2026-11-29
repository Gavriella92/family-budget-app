#!/usr/bin/env bash
# Pull new code from GitHub and redeploy, only when something changed.
# Installed once as a cron job (see README); runs every 10 minutes.
set -euo pipefail
cd "$(dirname "$0")/.."
git fetch -q origin main
if [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ]; then exit 0; fi
echo "$(date -Is) updating $(git rev-parse --short HEAD) -> $(git rev-parse --short origin/main)"
git merge -q --ff-only origin/main
sudo COMPOSE_BAKE=false docker compose build -q
sudo docker compose up -d
echo "$(date -Is) done"
