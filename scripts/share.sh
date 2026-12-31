#!/bin/sh
# Lets every user read documents, or undoes that. Document numbers come from GET /documents.
#   sh scripts/share.sh on 12 15
#   sh scripts/share.sh off 12
set -e
cd "$(dirname "$0")/.."
usage() { echo "Usage: sh scripts/share.sh on|off <document id> [more ids]"; exit 1; }

case "$1" in on) shared=true ;; off) shared=false ;; *) usage ;; esac
shift
[ $# -gt 0 ] || usage
for id in "$@"; do case "$id" in ''|*[!0-9]*) usage ;; esac; done
ids=$(IFS=,; echo "$*")

# two statements: the second must see what the first one changed
echo "CREATE TEMP TABLE changed AS SELECT id FROM set_company_wide(ARRAY[$ids], $shared);
      SELECT d.id, d.title, d.company_wide,
        (SELECT string_agg(r.name, ',') FROM document_permissions p JOIN roles r ON r.id = p.role_id
         WHERE p.document_id = d.id) AS readable_by
      FROM documents d JOIN changed c USING (id) ORDER BY d.id;" |
  docker compose exec -T db psql -q -U postgres -d docofficer -v ON_ERROR_STOP=1
echo "A document missing from this list does not exist or is retired, and was not changed."
