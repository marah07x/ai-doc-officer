#!/bin/sh
# Saves the database and the uploaded files to backups/. Source documents (data/) are not included.
set -e
cd "$(dirname "$0")/.."
mkdir -p backups
stamp=$(date +%Y%m%d_%H%M%S)
dump="backups/docofficer_$stamp.dump"
files="backups/uploads_$stamp.tar"
# database first: a file uploaded in between is only an extra file in the archive
docker compose exec -T db pg_dump -U postgres -Fc docofficer > "$dump"
docker compose exec -T db pg_restore --list < "$dump" > /dev/null
# "run" works even when the API is stopped
docker compose run --rm -T --no-deps api tar -C /uploads -cf - . > "$files"
tar -tf "$files" > /dev/null
echo "Saved $dump"
echo "Saved $files"
