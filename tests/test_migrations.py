"""The department migration on a database that already has data."""
import psycopg
import pytest

from conftest import NAME, ROOT, admin

MIGRATION = ROOT / "db/migrations/001_departments.sql"

# title -> (old department text, roles that could read it)
OLD = {"budget": ("Finance", ["finance"]), "salaries": (None, ["hr"]),
       "leave": ("HR", ["staff", "manager", "finance", "hr"]), "it": ("Information Technology", ["staff"]),
       "board": ("Finance", ["manager"]), "loose": (None, ["staff"]), "retired": ("Finance", [])}


@pytest.fixture
def old():
    """A database as it was before the migration."""
    with admin("postgres") as server:
        server.execute(f"DROP DATABASE IF EXISTS {NAME} WITH (FORCE)")
        server.execute(f"CREATE DATABASE {NAME}")
    with admin(NAME) as conn:
        conn.execute((ROOT / "db/schema.sql").read_text(encoding="utf-8"))
        conn.execute("INSERT INTO roles (name) VALUES ('manager'), ('staff'), ('finance'), ('hr')")
        for user, role in [("mona", "manager"), ("sami", "staff"), ("fadi", "finance"), ("huda", "hr")]:
            conn.execute("INSERT INTO users (username, email, password_hash, role_id) "
                         "SELECT %s, %s, 'x', id FROM roles WHERE name = %s", (user, user, role))
        for title, (department, roles) in OLD.items():
            doc = conn.execute(
                "INSERT INTO documents (title, source, file_path, language, status, department) "
                "VALUES (%s, 'shared', %s, 'en', 'approved', %s) RETURNING id",
                (title, title, department)).fetchone()[0]
            conn.execute("INSERT INTO document_permissions SELECT %s, id FROM roles WHERE name = ANY(%s)",
                         (doc, roles))
            conn.execute("INSERT INTO chunks (document_id, content) VALUES (%s, %s)", (doc, title))
        yield conn


def migrate(conn):
    with conn.transaction():
        conn.execute(MIGRATION.read_text(encoding="utf-8"))


def test_existing_data_is_placed_and_kept(old):
    count = "SELECT (SELECT count(*) FROM users), (SELECT count(*) FROM documents), " \
            "(SELECT count(*) FROM chunks), (SELECT count(*) FROM document_permissions)"
    before = old.execute(count).fetchone()
    migrate(old)
    assert old.execute(count).fetchone() == before

    documents = {t: (d, m, w) for t, d, m, w in old.execute(
        "SELECT d.title, x.name, d.managers_only, d.company_wide FROM documents d "
        "LEFT JOIN departments x ON x.id = d.department_id")}
    assert documents == {
        "budget": ("Finance", False, False), "salaries": ("Human Resources", False, False),
        "leave": ("Human Resources", False, False), "it": ("Information Technology", False, False),
        "board": ("Finance", True, False), "loose": (None, False, False), "retired": (None, False, False)}

    users = dict(old.execute("SELECT u.username, x.name FROM users u "
                             "LEFT JOIN departments x ON x.id = u.department_id"))
    assert users == {"mona": None, "sami": None, "fadi": "Finance", "huda": "Human Resources"}
    assert old.execute("SELECT count(*) FROM users WHERE is_admin").fetchone()[0] == 0


def test_chunks_follow_their_document(old):
    migrate(old)

    def wrong():
        return old.execute("SELECT count(*) FROM chunks c JOIN documents d ON d.id = c.document_id "
                           "WHERE c.department_id IS DISTINCT FROM d.department_id").fetchone()[0]

    assert wrong() == 0
    finance = old.execute("SELECT id FROM departments WHERE name = 'Finance'").fetchone()[0]
    old.execute("UPDATE documents SET department_id = %s WHERE title IN ('loose', 'it')", (finance,))
    assert wrong() == 0
    old.execute("UPDATE chunks SET department_id = NULL")  # can't be overridden
    old.execute("INSERT INTO chunks (document_id, content, department_id) "
                "SELECT id, 'new', NULL FROM documents WHERE title = 'budget'")
    assert wrong() == 0
    old.execute("UPDATE documents SET department_id = NULL")
    assert wrong() == 0


def test_a_department_in_use_cannot_be_deleted(old):
    migrate(old)
    with pytest.raises(psycopg.errors.ForeignKeyViolation):
        old.execute("DELETE FROM departments WHERE name = 'Finance'")
