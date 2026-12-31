#!/bin/sh
# Sets up the project from nothing. Safe to run again.
set -e
cd "$(dirname "$0")/.."

touch .env
for name in POSTGRES_PASSWORD APP_DB_PASSWORD JWT_SECRET DEMO_PASSWORD; do
  grep -q "^$name=" .env || echo "$name=$(openssl rand -hex 32)" >> .env
done
grep -q "^GEMINI_API_KEY=" .env || echo "GEMINI_API_KEY=" >> .env
. ./.env

docker compose up -d --wait db
until docker compose exec -T db pg_isready -q -h 127.0.0.1 -U postgres; do sleep 2; done

sql() { docker compose exec -T db psql -q -U postgres -d docofficer -v ON_ERROR_STOP=1 "$@"; }
sql < db/schema.sql
sh scripts/migrate.sh
if [ -z "$(sql -tAc "SELECT 1 FROM pg_roles WHERE rolname = 'app_user'")" ]; then
  sql -v app_password="$APP_DB_PASSWORD" < db/app_user.sql
fi
grep '^GRANT' db/app_user.sql | sql
echo "ALTER ROLE app_user PASSWORD :'p';" | sql -v p="$APP_DB_PASSWORD"
sql -v demo_password="$DEMO_PASSWORD" < db/seed.sql

docker compose up -d --build api
echo "Ready. The demo password is in .env (DEMO_PASSWORD)."
[ -n "$GEMINI_API_KEY" ] || echo "IMPORTANT: put your Gemini key in .env (GEMINI_API_KEY), then run this again."
