#!/usr/bin/env bash
# Copies the current code (no Git history, no .env, no data) into another Git checkout –
# the repo other families install from – with neutral defaults in docker-compose.yml.
#   ./scripts/export-public.sh ../family-budget-app
set -euo pipefail
cd "$(dirname "$0")/.."
dest="${1:?Usage: scripts/export-public.sh <path to the public repo checkout>}"
[ -d "$dest/.git" ] || { echo "$dest is not a Git checkout"; exit 1; }

# replace everything tracked (keep the destination's .git)
find "$dest" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
git archive HEAD | tar -x -C "$dest"

# neutral defaults: a new install always sets these in .env (scripts/install.sh)
sed -i -E 's#\$\{SITE_ADDRESS:-[^}]*\}#${SITE_ADDRESS:?Set SITE_ADDRESS in .env (scripts/install.sh)}#' "$dest/docker-compose.yml"
sed -i -E 's#\$\{DB_NETWORK:-[^}]*\}#${DB_NETWORK:-family-budget-net}#' "$dest/docker-compose.yml"
echo "Exported $(git rev-parse --short HEAD) to $dest"
