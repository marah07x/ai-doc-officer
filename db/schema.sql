CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role_id INT REFERENCES roles(id) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS documents (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    source TEXT NOT NULL CHECK (source IN ('diwan', 'shared')),
    file_path TEXT NOT NULL UNIQUE,
    language TEXT NOT NULL CHECK (language IN ('en', 'ar', 'mixed')) ,
    status TEXT NOT NULL CHECK (status IN ('draft', 'approved', 'superseded','unknown')),
    version INT,
    doc_date DATE, 
    department TEXT,
    category TEXT,
    owner_id INT REFERENCES users(id),
    supersedes_id INT REFERENCES documents(id)
);
CREATE TABLE IF NOT EXISTS document_permissions (
    document_id INT REFERENCES documents(id) ON DELETE CASCADE,
    role_id INT REFERENCES roles(id),
    PRIMARY KEY (document_id, role_id)
);

CREATE TABLE IF NOT EXISTS chunks (
    id SERIAL PRIMARY KEY,
    document_id INT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    page INT,
    content TEXT NOT NULL
);
