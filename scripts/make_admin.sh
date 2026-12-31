#!/bin/sh
# Makes an existing user an admin: sh scripts/make_admin.sh <username>
set -e
cd "$(dirname "$0")/.."
[ -n "$1" ] || { echo "Usage: sh scripts/make_admin.sh <username>"; exit 1; }

found=$(echo "UPDATE users SET is_admin = true WHERE username = :'name' RETURNING username;" |
  docker compose exec -T db psql -qtA -U postgres -d docofficer -v ON_ERROR_STOP=1 -v name="$1")
[ -n "$found" ] || { echo "No such user: $1"; exit 1; }
echo "$1 is now an admin."
