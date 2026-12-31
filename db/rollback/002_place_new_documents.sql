-- Undoes 002. Removes only the permissions that sharing added.
-- documents.department = 'Training', filled in for training documents, is left in place.
DROP TRIGGER listed_department_changed ON documents;
DROP FUNCTION forget_department();
DROP TRIGGER document_department ON documents;
CREATE TRIGGER document_department AFTER UPDATE OF department_id ON documents
    FOR EACH ROW EXECUTE FUNCTION move_chunks();
DROP FUNCTION set_company_wide(INT[], BOOLEAN);
DROP FUNCTION place_documents();
DELETE FROM document_permissions WHERE via_company_wide;
ALTER TABLE document_permissions DROP COLUMN via_company_wide;
