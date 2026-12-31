-- The department rule, in one place, for the report now and enforcement later.
-- Nothing calls it from the API yet. Role permissions apply as well, so it only narrows access.
CREATE FUNCTION department_allows(u users, d documents) RETURNS boolean LANGUAGE sql STABLE AS $$
    SELECT u.is_admin OR d.company_wide OR coalesce(
        d.department_id = u.department_id
        AND (NOT d.managers_only OR EXISTS (SELECT 1 FROM roles r WHERE r.id = u.role_id AND r.name = 'manager')),
        false)
$$;

-- What each user reads today, and whether they would keep it.
CREATE VIEW access_preview AS
SELECT u.username, d.id AS document_id, department_allows(u, d) AS kept
FROM users u
JOIN document_permissions p ON p.role_id = u.role_id
JOIN documents d ON d.id = p.document_id;
