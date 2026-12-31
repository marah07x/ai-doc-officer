-- Department-based access. Adds only: no existing column, row or permission is removed.
-- Anything that can't be placed with confidence gets no department, so only admins will see it.

CREATE TABLE departments (
    id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL CHECK (name = btrim(name) AND name <> '')
);
CREATE UNIQUE INDEX departments_name_key ON departments (lower(name));

-- A department that still has users or documents can't be deleted.
ALTER TABLE users ADD COLUMN department_id INT REFERENCES departments(id) ON DELETE RESTRICT;
ALTER TABLE users ADD COLUMN is_admin BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE documents ADD COLUMN department_id INT REFERENCES departments(id) ON DELETE RESTRICT;
ALTER TABLE documents ADD COLUMN company_wide BOOLEAN NOT NULL DEFAULT false;  -- only an admin turns this on
ALTER TABLE documents ADD COLUMN managers_only BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE chunks ADD COLUMN department_id INT REFERENCES departments(id);

CREATE INDEX users_department_idx ON users (department_id);
CREATE INDEX documents_department_idx ON documents (department_id);
CREATE INDEX chunks_department_idx ON chunks (department_id);
CREATE INDEX chunks_document_idx ON chunks (document_id);

-- A chunk always has its document's department, whatever the code inserting it says.
CREATE FUNCTION set_chunk_department() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.department_id := (SELECT department_id FROM documents WHERE id = NEW.document_id);
    RETURN NEW;
END $$;
CREATE TRIGGER chunk_department BEFORE INSERT OR UPDATE OF document_id, department_id ON chunks
    FOR EACH ROW EXECUTE FUNCTION set_chunk_department();

CREATE FUNCTION move_chunks() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    UPDATE chunks SET department_id = NEW.department_id WHERE document_id = NEW.id;
    RETURN NULL;
END $$;
CREATE TRIGGER document_department AFTER UPDATE OF department_id ON documents
    FOR EACH ROW EXECUTE FUNCTION move_chunks();

-- Existing data ------------------------------------------------------------------

INSERT INTO departments (name) VALUES ('Finance'), ('Human Resources');

-- The finance and hr roles were really departments. Other users must be assigned by an admin.
UPDATE users u SET department_id = d.id
FROM roles r, departments d
WHERE r.id = u.role_id
  AND (r.name, d.name) IN (('finance', 'Finance'), ('hr', 'Human Resources'));

-- Where each document goes. A document nobody may read today (no permissions) stays unassigned.
CREATE TEMP TABLE placement ON COMMIT DROP AS
SELECT d.id,
       a.roles = ARRAY['manager'] AS managers_only,
       CASE WHEN a.roles = ARRAY['finance'] THEN 'Finance'
            WHEN a.roles = ARRAY['hr'] THEN 'Human Resources'
            WHEN lower(btrim(d.department)) = 'hr' THEN 'Human Resources'
            ELSE nullif(btrim(d.department), '') END AS department
FROM documents d
JOIN (SELECT p.document_id, array_agg(r.name::text ORDER BY r.name) AS roles
      FROM document_permissions p JOIN roles r ON r.id = p.role_id
      GROUP BY p.document_id) a ON a.document_id = d.id;

INSERT INTO departments (name)
SELECT DISTINCT ON (lower(department)) department FROM placement WHERE department IS NOT NULL
ON CONFLICT DO NOTHING;

UPDATE documents d SET managers_only = p.managers_only FROM placement p WHERE p.id = d.id;
UPDATE documents d SET department_id = x.id FROM placement p, departments x
WHERE p.id = d.id AND lower(x.name) = lower(p.department);
