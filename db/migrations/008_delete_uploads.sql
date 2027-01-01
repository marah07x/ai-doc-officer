-- Lets an admin delete an uploaded document through the API. Loaded documents can't be deleted this way.
CREATE FUNCTION delete_upload(who INT, doc INT) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE path TEXT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = who AND is_admin) THEN
        RAISE EXCEPTION 'admins only' USING ERRCODE = 'insufficient_privilege';
    END IF;
    -- permissions and chunks go with it. An approval record blocks the delete.
    DELETE FROM documents WHERE id = doc AND family LIKE 'upload:%' RETURNING file_path INTO path;
    RETURN path;
END $$;
REVOKE ALL ON FUNCTION delete_upload(INT, INT) FROM PUBLIC;
