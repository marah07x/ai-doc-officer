#!/bin/sh
# What would change if departments controlled access. Reads only.
set -e
cd "$(dirname "$0")/.."
docker compose exec -T db psql -q -U postgres -d docofficer -v ON_ERROR_STOP=1 <<'SQL'
\pset pager off
\echo 'USERS: documents readable today, and after switching departments on'
SELECT u.username, r.name AS role, coalesce(x.name, '(none)') AS department, u.is_admin AS admin,
       count(a.document_id) AS today, count(a.document_id) FILTER (WHERE a.kept) AS after
FROM users u
JOIN roles r ON r.id = u.role_id
LEFT JOIN departments x ON x.id = u.department_id
LEFT JOIN access_preview a ON a.username = u.username
GROUP BY u.id, r.name, x.name ORDER BY u.username;

\echo 'CANDIDATES FOR SHARING: every role reads these today, but they are not company-wide'
SELECT d.id, coalesce(x.name, '(none)') AS department, d.status, d.title
FROM documents d LEFT JOIN departments x ON x.id = d.department_id
WHERE NOT d.company_wide AND d.status <> 'superseded'
  AND (SELECT count(*) FROM document_permissions p WHERE p.document_id = d.id) = (SELECT count(*) FROM roles)
ORDER BY 2, 4, 1;

\echo 'DEPARTMENTS'
SELECT name FROM departments ORDER BY name;
SQL
