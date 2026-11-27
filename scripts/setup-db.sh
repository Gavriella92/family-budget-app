#!/usr/bin/env bash
# Optional, instead of the app's own Postgres (scripts/install.sh): creates a separate
# database + user inside an EXISTING Postgres container on this server, and writes
# DATABASE_URL into .env. Set DB_NETWORK in .env to that container's Docker network.
#   DB_CONTAINER=<container> ADMIN_USER=<admin> ./scripts/setup-db.sh
# Safe to run twice: it stops if DATABASE_URL is already set.
set -euo pipefail
cd "$(dirname "$0")/.."

DB_CONTAINER="${DB_CONTAINER:?Set DB_CONTAINER=<existing Postgres container name>}"
ADMIN_USER="${ADMIN_USER:-postgres}"
DB_NAME="family_budget"
DB_USER="family_budget"

[ -f .env ] || { cp .env.example .env; chmod 600 .env; echo "Created .env from .env.example"; }

if grep -q '^DATABASE_URL=' .env; then
  echo "DATABASE_URL already set in .env — nothing to do."
  exit 0
fi

PASS="$(openssl rand -hex 24)"

sudo docker exec -i "$DB_CONTAINER" psql -v ON_ERROR_STOP=1 -U "$ADMIN_USER" -d postgres <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${DB_USER}') THEN
    CREATE ROLE ${DB_USER} LOGIN PASSWORD '${PASS}';
  ELSE
    ALTER ROLE ${DB_USER} WITH LOGIN PASSWORD '${PASS}';
  END IF;
END
\$\$;
SQL

if ! sudo docker exec "$DB_CONTAINER" psql -U "$ADMIN_USER" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1; then
  sudo docker exec "$DB_CONTAINER" psql -v ON_ERROR_STOP=1 -U "$ADMIN_USER" -d postgres -c "CREATE DATABASE ${DB_NAME} OWNER ${DB_USER};"
fi
sudo docker exec "$DB_CONTAINER" psql -v ON_ERROR_STOP=1 -U "$ADMIN_USER" -d postgres -c "REVOKE ALL ON DATABASE ${DB_NAME} FROM PUBLIC;"

echo "DATABASE_URL=postgres://${DB_USER}:${PASS}@${DB_CONTAINER}:5432/${DB_NAME}" >> .env
chmod 600 .env
mkdir -p data/screenshots
sudo chown -R 1000:1000 data   # the container runs as user "node" (uid 1000)
echo "Done: database '${DB_NAME}' and user '${DB_USER}' are ready; DATABASE_URL added to .env"
