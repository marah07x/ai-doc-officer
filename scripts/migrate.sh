#!/bin/sh
# Applies the database changes in db/migrations/ that haven't run yet. Safe to run again.
set -e
cd "$(dirname "$0")/.."

sql() { docker compose exec -T db psql -q -U postgres -d docofficer -v ON_ERROR_STOP=1 "$@"; }

echo "CREATE TABLE IF NOT EXISTS schema_migrations
      (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now());" | sql
for file in db/migrations/*.sql; do
  name=$(basename "$file")
  if [ -z "$(sql -tAc "SELECT 1 FROM schema_migrations WHERE name = '$name'")" ]; then
    # the change and its record are saved together, or not at all
    { cat "$file"; echo "INSERT INTO schema_migrations (name) VALUES ('$name');"; } | sql -1
    echo "Applied $name"
  fi
done
echo "SELECT coalesce(x.name, '(none: admins only)') AS department, count(*) AS documents
      FROM documents d LEFT JOIN departments x ON x.id = d.department_id
      GROUP BY x.name ORDER BY x.name;" | sql
