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

CREATE TABLE IF NOT EXISTS audit_log (
    id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    at TIMESTAMPTZ NOT NULL DEFAULT now(),
    username TEXT,
    action TEXT NOT NULL,
    detail TEXT
);
ALTER TABLE chunks ADD COLUMN IF NOT EXISTS ocr_confidence REAL;

CREATE TABLE IF NOT EXISTS approvals (
    id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    document_id INT NOT NULL REFERENCES documents(id),
    suggested_folder TEXT NOT NULL,
    final_folder TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'overridden')),
    decided_by TEXT,
    decided_at TIMESTAMPTZ
);

-- For the AI part. Safe to run again.
ALTER TABLE chunks    ADD COLUMN IF NOT EXISTS embedding vector(1024);
ALTER TABLE documents ADD COLUMN IF NOT EXISTS family    TEXT;   -- the same for all versions of one document
ALTER TABLE documents ADD COLUMN IF NOT EXISTS ref       TEXT;   -- letter reference
ALTER TABLE documents ADD COLUMN IF NOT EXISTS reply_to  TEXT;   -- reference of the letter this one answers
ALTER TABLE documents ADD COLUMN IF NOT EXISTS direction TEXT;   -- incoming, outgoing or internal
ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_status_check;
ALTER TABLE documents ADD CONSTRAINT documents_status_check
    CHECK (status IN ('draft', 'approved', 'superseded', 'issued', 'unknown'));  -- official letters are 'issued'

-- chat history, approval requests and original files
CREATE TABLE IF NOT EXISTS conversations (
    id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS messages (
    id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    conversation_id INT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    question TEXT NOT NULL,
    reply JSONB NOT NULL,
    asked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE approvals ADD COLUMN IF NOT EXISTS requested_by TEXT;
ALTER TABLE approvals ADD COLUMN IF NOT EXISTS requested_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE approvals ADD COLUMN IF NOT EXISTS reason TEXT;
ALTER TABLE approvals DROP CONSTRAINT IF EXISTS approvals_status_check;
ALTER TABLE approvals ADD CONSTRAINT approvals_status_check
    CHECK (status IN ('pending', 'approved', 'overridden', 'rejected'));
ALTER TABLE documents ADD COLUMN IF NOT EXISTS version_label TEXT;
CREATE TABLE IF NOT EXISTS cavt_sources (
    document_id INT PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE, file_path TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS training_sources (
    document_id INT PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL, sha256 TEXT NOT NULL, warnings TEXT NOT NULL);
