#!/bin/sh
# Who can read how much, and what could be shared. Reads only.
set -e
cd "$(dirname "$0")/.."
docker compose exec -T db psql -q -U postgres -d docofficer -v ON_ERROR_STOP=1 <<'SQL'
\pset pager off
\echo 'USERS: how many documents each one can read'
SELECT u.username, r.name AS role, coalesce(x.name, '(none)') AS department, u.is_admin AS admin,
       (SELECT count(*) FROM readable_documents(u.id)) AS can_read
FROM users u
JOIN roles r ON r.id = u.role_id
LEFT JOIN departments x ON x.id = u.department_id
ORDER BY u.username;

\echo 'CANDIDATES FOR SHARING: every role reads these today, but they are not company-wide'
SELECT d.id, coalesce(x.name, '(none)') AS department, d.status, d.title
FROM documents d LEFT JOIN departments x ON x.id = d.department_id
WHERE NOT d.company_wide AND d.status <> 'superseded'
  AND (SELECT count(*) FROM document_permissions p WHERE p.document_id = d.id) = (SELECT count(*) FROM roles)
ORDER BY 2, 4, 1;

\echo 'DEPARTMENTS'
SELECT name FROM departments ORDER BY name;
SQL
