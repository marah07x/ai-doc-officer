"""Tests run on their own database (docofficer_test). Only the two AI models are faked."""
import os
import sys
from pathlib import Path

import psycopg
import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "api"))
os.environ.setdefault("JWT_SECRET", "test-secret-that-is-long-enough-for-hs256")

HOST = os.environ.get("TEST_DB_HOST", "db")
NAME = "docofficer_test"  # never the real database
PASSWORD = "test-password"
SECRET_TEXT = "SECRET-BUDGET-84000"

import database  # noqa: E402

database.get_connection = lambda: psycopg.connect(
    host=HOST, dbname=NAME, user="app_user", password=os.environ["APP_DB_PASSWORD"])

import jana_ai  # noqa: E402

jana_ai.warm_up = lambda: None
jana_ai._embed = lambda texts: [[1.0] + [0.0] * 1023 for _ in texts]


def admin(dbname):
    return psycopg.connect(host=HOST, dbname=dbname, user="postgres",
                           password=os.environ["ADMIN_DB_PASSWORD"], autocommit=True)


def department(db, name):
    db.execute("INSERT INTO departments (name) VALUES (%s) ON CONFLICT DO NOTHING", (name,))
    return db.execute("SELECT id FROM departments WHERE name = %s", (name,)).fetchone()[0]


def add_document(db, title, roles, text, dept="Team", family=None, version=1):
    doc = db.execute(
        "INSERT INTO documents (title, source, file_path, language, status, version, family, department_id) "
        "VALUES (%s, 'shared', %s, 'en', 'approved', %s, %s, %s) RETURNING id",
        (title, title, version, family or title, department(db, dept))).fetchone()[0]
    db.execute("INSERT INTO document_permissions SELECT %s, id FROM roles WHERE name = ANY(%s)", (doc, roles))
    db.execute("INSERT INTO chunks (document_id, page, content, embedding) VALUES (%s, 1, %s, %s::vector)",
               (doc, text, str(jana_ai._embed([text])[0])))
    return doc


@pytest.fixture
def db():
    """A fresh database for every test."""
    with admin("postgres") as server:
        server.execute(f"DROP DATABASE IF EXISTS {NAME} WITH (FORCE)")
        server.execute(f"CREATE DATABASE {NAME}")
    with admin(NAME) as conn:
        conn.execute((ROOT / "db/schema.sql").read_text(encoding="utf-8"))
        for migration in sorted((ROOT / "db/migrations").glob("*.sql")):
            with conn.transaction():
                conn.execute(migration.read_text(encoding="utf-8"))
        # app_user is shared by the whole server; only its grants belong to this database
        if not conn.execute("SELECT 1 FROM pg_roles WHERE rolname = 'app_user'").fetchone():
            conn.execute(psycopg.sql.SQL("CREATE ROLE app_user LOGIN PASSWORD {}").format(
                psycopg.sql.Literal(os.environ["APP_DB_PASSWORD"])))
        for line in (ROOT / "db/app_user.sql").read_text(encoding="utf-8").splitlines():
            if line.startswith("GRANT"):
                conn.execute(line)
        conn.execute("INSERT INTO roles (name) VALUES ('manager'), ('staff'), ('finance')")
        for name, role in [("mona", "manager"), ("sami", "staff"), ("fadi", "finance")]:
            conn.execute(
                "INSERT INTO users (username, email, password_hash, role_id) "
                "SELECT %s, %s, crypt(%s, gen_salt('bf', 4)), id FROM roles WHERE name = %s",
                (name, name + "@example.com", PASSWORD, role))
        # one shared department, so the older tests keep testing roles
        conn.execute("UPDATE users SET department_id = %s", (department(conn, "Team"),))
        yield conn


@pytest.fixture
def docs(db):
    return {"public": add_document(db, "Public procedure", ["manager", "staff", "finance"], "Public rule text"),
            "secret": add_document(db, "Budget 2027", ["finance"], SECRET_TEXT)}


@pytest.fixture
def prompts(monkeypatch):
    """Everything that would have been sent to Gemini."""
    sent = []

    def fake(prompt, as_json=False):
        sent.append(prompt)
        return None if as_json else "An answer [1]."

    monkeypatch.setattr(jana_ai, "_ask_llm", fake)
    return sent


@pytest.fixture
def client(db):
    from fastapi.testclient import TestClient
    from main import app
    return TestClient(app)


@pytest.fixture
def login(client):
    def headers(user):
        reply = client.post("/login", json={"username": user, "password": PASSWORD})
        assert reply.status_code == 200
        return {"Authorization": "Bearer " + reply.json()["token"]}
    return headers
