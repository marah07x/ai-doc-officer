CREATE ROLE app_user LOGIN PASSWORD :'app_password';
GRANT SELECT ON roles, users, documents, document_permissions TO app_user;
GRANT SELECT ON chunks TO app_user;
GRANT INSERT ON audit_log TO app_user;
GRANT SELECT, INSERT, UPDATE ON approvals TO app_user;
