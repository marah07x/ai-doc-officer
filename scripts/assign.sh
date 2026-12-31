#!/bin/sh
# Puts a user in an existing department:  sh scripts/assign.sh sami Training
set -e
cd "$(dirname "$0")/.."
[ $# -eq 2 ] || { echo 'Usage: sh scripts/assign.sh <username> "<department>"'; exit 1; }
docker compose exec -T db psql -q -U postgres -d docofficer -v ON_ERROR_STOP=1 -v who="$1" -v dept="$2" <<'SQL'
UPDATE users u SET department_id = x.id FROM departments x
WHERE u.username = :'who' AND lower(x.name) = lower(:'dept')
RETURNING u.username, x.name AS department;
SQL
echo "No row above means the user or department name is wrong, and nothing changed."
