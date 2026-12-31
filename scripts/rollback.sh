#!/bin/sh
# Undoes the newest database change. Run again to undo the one before it.
set -e
cd "$(dirname "$0")/.."

sql() { docker compose exec -T db psql -q -U postgres -d docofficer -v ON_ERROR_STOP=1 "$@"; }

name=$(sql -tAc "SELECT name FROM schema_migrations ORDER BY name DESC LIMIT 1")
[ -n "$name" ] || { echo "Nothing to roll back."; exit 0; }
[ -f "db/rollback/$name" ] || { echo "No rollback file for $name"; exit 1; }

sh scripts/backup.sh
# the API no longer matches the database, so it stays off
docker compose stop api
{ cat "db/rollback/$name"; echo "DELETE FROM schema_migrations WHERE name = '$name';"; } | sql -1
echo "Rolled back $name. The API is stopped."
echo "setup.sh on this branch would apply it again: switch to the older code first."
