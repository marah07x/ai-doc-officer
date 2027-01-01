-- Lets an admin change a document's department and sharing through the API.
-- The API account gets no direct write access to documents: only this function.
CREATE FUNCTION edit_document(who INT, doc INT, dept INT, change_department BOOLEAN, shared BOOLEAN)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE versions INT[];
BEGIN
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = who AND is_admin)
       OR NOT EXISTS (SELECT 1 FROM readable_documents(who) r WHERE r.id = doc) THEN
        RETURN false;
    END IF;
    -- all versions of a document stay together
    SELECT array_agg(d.id) INTO versions FROM documents d
    WHERE d.id = doc OR d.family = (SELECT family FROM documents WHERE id = doc);
    -- sharing first: it also places unassigned documents, which must not undo the department below
    IF shared IS NOT NULL THEN
        PERFORM set_company_wide(ARRAY[doc], shared);
    END IF;
    IF change_department THEN
        UPDATE documents SET department_id = dept WHERE id = ANY(versions);
    END IF;
    RETURN true;
END $$;
REVOKE ALL ON FUNCTION edit_document(INT, INT, INT, BOOLEAN, BOOLEAN) FROM PUBLIC;
