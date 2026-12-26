#!/bin/sh
# Saves the whole database to backups/. Source documents are not included.
set -e
cd "$(dirname "$0")/.."
mkdir -p backups
file="backups/docofficer_$(date +%Y%m%d_%H%M%S).dump"
docker compose exec -T db pg_dump -U postgres -Fc docofficer > "$file"
docker compose exec -T db pg_restore --list < "$file" > /dev/null
echo "Saved $file"
