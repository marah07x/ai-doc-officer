#!/bin/sh
# Restores the newest backup into a temporary database and folder. Real data is not changed.
set -e
cd "$(dirname "$0")/.."
dump=$(ls backups/docofficer_*.dump | tail -n 1)
files=$(echo "$dump" | sed 's/docofficer_\(.*\)\.dump$/uploads_\1.tar/')
[ -f "$files" ] || { echo "No uploads archive for $dump. Run: sh scripts/backup.sh"; exit 1; }
test_db=docofficer_restore_test

pg() { docker compose exec -T db "$@"; }
count() { pg psql -U postgres -d "$1" -tAc "SELECT (SELECT count(*) FROM users) || ' users, ' ||
  (SELECT count(*) FROM documents) || ' documents, ' || (SELECT count(*) FROM chunks) || ' chunks'"; }

# stops here if the database already exists, so nothing of anyone's is dropped
pg createdb -U postgres "$test_db"
tmp=$(mktemp -d)
trap 'pg dropdb -U postgres "$test_db"; rm -rf "$tmp"' EXIT

pg pg_restore -U postgres -d "$test_db" --exit-on-error < "$dump"
tar -xf "$files" -C "$tmp"
paths=$(pg psql -U postgres -d "$test_db" -v ON_ERROR_STOP=1 -tAc \
  "SELECT file_path FROM documents WHERE file_path LIKE '/uploads/%'")
total=0
missing=0
for path in $paths; do
  total=$((total + 1))
  [ -f "$tmp/${path#/uploads/}" ] || { echo "MISSING: $path"; missing=$((missing + 1)); }
done

echo "Backup:   $dump"
echo "Restored: $(count "$test_db")"
echo "Live now: $(count docofficer)"
echo "Uploaded documents: $total, files missing: $missing"
[ "$missing" -eq 0 ] || { echo "RESTORE TEST FAILED"; exit 1; }
echo "RESTORE TEST PASSED"
