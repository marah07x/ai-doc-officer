-- Lets an admin add a document through the API, which has no direct write access to documents.
CREATE FUNCTION add_document(who INT, new_title TEXT, path TEXT, lang TEXT, new_status TEXT, dept INT,
                             shared BOOLEAN, pages INT[], contents TEXT[], embeddings TEXT[])
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE doc INT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = who AND is_admin) THEN
        RAISE EXCEPTION 'admins only' USING ERRCODE = 'insufficient_privilege';
    END IF;
    INSERT INTO documents (title, source, file_path, language, status, doc_date, family,
                           owner_id, department_id, company_wide)
    VALUES (new_title, 'shared', path, lang, new_status, CURRENT_DATE, 'upload:' || path, who, dept, shared)
    RETURNING id INTO doc;
    -- every role may read it; the department rule decides who actually can
    INSERT INTO document_permissions (document_id, role_id) SELECT doc, id FROM roles;
    INSERT INTO chunks (document_id, page, content, embedding)
    SELECT doc, c.page, c.content, c.embedding::vector
    FROM unnest(pages, contents, embeddings) AS c(page, content, embedding);
    RETURN doc;
END $$;
REVOKE ALL ON FUNCTION add_document(INT, TEXT, TEXT, TEXT, TEXT, INT, BOOLEAN, INT[], TEXT[], TEXT[]) FROM PUBLIC;
