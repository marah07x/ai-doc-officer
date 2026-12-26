INSERT INTO roles (name) VALUES 
('manager'),
('staff'),
('finance'),
('hr')
ON CONFLICT DO NOTHING;

INSERT INTO users (username, email, password_hash, role_id)
SELECT  u.name, u.name || '@example.com', crypt(:'demo_password', gen_salt('bf')), r.id

FROM (VALUES ('mona','manager'), ('sami','staff'), ('fadi','finance'), ('huda','hr')) AS u(name, role)
JOIN roles r ON u.role = r.name
ON CONFLICT DO NOTHING;

INSERT INTO documents (title, source, file_path, language, status) VALUES 
('Test public procedure', 'shared', '/path/to/public_procedure.pdf', 'en','approved' ),
('Test restricted letter', 'diwan', '/path/to/restricted_letter.pdf', 'ar', 'approved')
ON CONFLICT DO NOTHING;
INSERT INTO document_permissions (document_id, role_id)
SELECT d.id, r.id FROM documents d CROSS JOIN roles r
WHERE d.file_path = '/path/to/public_procedure.pdf' AND r.name IN ('manager', 'staff')
    OR d.file_path = '/path/to/restricted_letter.pdf' AND r.name = 'manager'
ON CONFLICT DO NOTHING;