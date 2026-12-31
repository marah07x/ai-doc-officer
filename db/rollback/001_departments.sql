-- Undoes 001. LOSES all departments, assignments, admin flags and sharing settings.
DROP TRIGGER chunk_department ON chunks;
DROP FUNCTION set_chunk_department();
DROP TRIGGER document_department ON documents;
DROP FUNCTION move_chunks();
DROP INDEX chunks_document_idx;
ALTER TABLE chunks DROP COLUMN department_id;
ALTER TABLE documents DROP COLUMN department_id, DROP COLUMN company_wide, DROP COLUMN managers_only;
ALTER TABLE users DROP COLUMN department_id, DROP COLUMN is_admin;
DROP TABLE departments;
