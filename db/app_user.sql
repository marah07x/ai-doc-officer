CREATE ROLE app_user LOGIN PASSWORD :'app_password';
GRANT SELECT ON roles, users, documents, document_permissions TO app_user;
GRANT SELECT ON chunks TO app_user;
GRANT SELECT ON departments TO app_user;
GRANT INSERT ON audit_log TO app_user;
GRANT SELECT, INSERT, UPDATE ON approvals TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON conversations TO app_user;
GRANT SELECT, INSERT ON messages TO app_user;
GRANT SELECT ON cavt_sources, training_sources TO app_user;

GRANT INSERT (name, name_ar), UPDATE (name, name_ar), DELETE ON departments TO app_user;
GRANT UPDATE (department_id) ON users TO app_user;
GRANT EXECUTE ON FUNCTION edit_document(INT, INT, INT, BOOLEAN, BOOLEAN) TO app_user;
GRANT EXECUTE ON FUNCTION add_document(INT, TEXT, TEXT, TEXT, TEXT, INT, BOOLEAN, INT[], TEXT[], TEXT[]) TO app_user;
GRANT EXECUTE ON FUNCTION delete_upload(INT, INT) TO app_user;
