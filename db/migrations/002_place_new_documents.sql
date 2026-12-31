-- Gives newly loaded documents a department, by the same rules as 001. Loaders call place_documents().
-- Also makes company_wide take effect. Permissions added by sharing are marked, so it can be undone.

ALTER TABLE document_permissions ADD COLUMN via_company_wide BOOLEAN NOT NULL DEFAULT false;

CREATE FUNCTION place_documents() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    -- a new version of a shared document stays shared
    UPDATE documents d SET company_wide = true
    WHERE NOT d.company_wide
      AND EXISTS (SELECT 1 FROM documents o WHERE o.family = d.family AND o.company_wide);

    -- only ever tightens: turning this off is an admin's decision
    UPDATE documents d SET managers_only = true
    WHERE NOT managers_only AND NOT company_wide
      AND (SELECT array_agg(r.name::text) FROM document_permissions p JOIN roles r ON r.id = p.role_id
           WHERE p.document_id = d.id AND NOT p.via_company_wide) = ARRAY['manager'];

    -- fills gaps only. A document nobody may read, or with nothing to go on, stays unassigned.
    CREATE TEMP TABLE placement ON COMMIT DROP AS
    SELECT d.id,
           CASE WHEN a.roles = ARRAY['finance'] THEN 'Finance'
                WHEN a.roles = ARRAY['hr'] THEN 'Human Resources'
                WHEN lower(btrim(d.department)) = 'hr' THEN 'Human Resources'
                ELSE nullif(btrim(d.department), '') END AS department
    FROM documents d
    JOIN (SELECT p.document_id, array_agg(r.name::text ORDER BY r.name) AS roles
          FROM document_permissions p JOIN roles r ON r.id = p.role_id
          WHERE NOT p.via_company_wide
          GROUP BY p.document_id) a ON a.document_id = d.id
    WHERE d.department_id IS NULL;

    INSERT INTO departments (name)
    SELECT DISTINCT ON (lower(department)) department FROM placement WHERE department IS NOT NULL
    ON CONFLICT DO NOTHING;

    UPDATE documents d SET department_id = x.id FROM placement p, departments x
    WHERE p.id = d.id AND lower(x.name) = lower(p.department);

    DROP TABLE placement;

    -- everyone may read a shared document. One nobody may read (retired) stays that way.
    INSERT INTO document_permissions (document_id, role_id, via_company_wide)
    SELECT d.id, r.id, true FROM documents d CROSS JOIN roles r
    WHERE d.company_wide AND EXISTS (SELECT 1 FROM document_permissions p WHERE p.document_id = d.id)
    ON CONFLICT DO NOTHING;
END $$;

-- Shares (or stops sharing) documents and all their other versions.
CREATE FUNCTION set_company_wide(ids INT[], shared BOOLEAN) RETURNS SETOF documents LANGUAGE plpgsql AS $$
DECLARE chosen INT[];
BEGIN
    SELECT array_agg(d.id) INTO chosen FROM documents d
    WHERE d.id = ANY(ids) OR d.family IN (SELECT family FROM documents WHERE id = ANY(ids));
    UPDATE documents d SET company_wide = shared, managers_only = d.managers_only AND NOT shared
    WHERE d.id = ANY(chosen) AND EXISTS (SELECT 1 FROM document_permissions p WHERE p.document_id = d.id);
    IF NOT shared THEN
        DELETE FROM document_permissions WHERE document_id = ANY(chosen) AND via_company_wide;
    END IF;
    PERFORM place_documents();
    RETURN QUERY SELECT * FROM documents d
        WHERE d.id = ANY(chosen) AND EXISTS (SELECT 1 FROM document_permissions p WHERE p.document_id = d.id);
END $$;

-- If a document's listed department changes, it has to be placed again.
CREATE FUNCTION forget_department() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.department_id := NULL;
    RETURN NEW;
END $$;
CREATE TRIGGER listed_department_changed BEFORE UPDATE OF department ON documents
    FOR EACH ROW WHEN (OLD.department IS DISTINCT FROM NEW.department)
    EXECUTE FUNCTION forget_department();

DROP TRIGGER document_department ON documents;
CREATE TRIGGER document_department AFTER UPDATE OF department_id, department ON documents
    FOR EACH ROW EXECUTE FUNCTION move_chunks();

-- Training plans and booklets belong to Training.
UPDATE documents SET department = 'Training' WHERE family LIKE 'training:%' AND department IS NULL;
SELECT place_documents();
