-- The one access rule every API query uses.
-- A document with no permissions is retired: nobody reads it, admins included.
CREATE FUNCTION may_read(u users, d documents) RETURNS boolean LANGUAGE sql STABLE AS $$
    SELECT department_allows(u, d) AND EXISTS (
        SELECT 1 FROM document_permissions p
        WHERE p.document_id = d.id AND (u.is_admin OR p.role_id = u.role_id))
$$;

-- Takes only the user's id, so role and department always come from our own records.
CREATE FUNCTION readable_documents(who INT) RETURNS SETOF documents LANGUAGE sql STABLE AS $$
    SELECT d.* FROM documents d JOIN users u ON u.id = who WHERE may_read(u, d)
$$;
