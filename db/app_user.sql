CREATE ROLE app_user LOGIN PASSWORD :'app_password';
GRANT SELECT ON roles, users, documents, document_permissions TO app_user;
