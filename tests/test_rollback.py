"""Rolling every migration back returns the original schema and keeps the original records."""
import psycopg
import pytest

from conftest import ROOT
from test_migrations import old  # noqa: F401  (a database from before the migrations)

NAMES = sorted(p.name for p in (ROOT / "db/migrations").glob("*.sql"))

SCHEMA = """
SELECT 'column', table_name || '.' || column_name || ' ' || data_type || ' ' || is_nullable
  FROM information_schema.columns WHERE table_schema = 'public'
UNION ALL SELECT 'constraint', conrelid::regclass || ' ' || pg_get_constraintdef(oid)
  FROM pg_constraint WHERE connamespace = 'public'::regnamespace
UNION ALL SELECT 'index', indexdef FROM pg_indexes WHERE schemaname = 'public'
UNION ALL SELECT 'function', p.oid::regprocedure::text FROM pg_proc p
  WHERE pronamespace = 'public'::regnamespace
UNION ALL SELECT 'trigger', pg_get_triggerdef(oid) FROM pg_trigger WHERE NOT tgisinternal
"""
TABLES = ["roles", "users", "documents", "document_permissions", "chunks"]


def run(conn, folder, name):
    with conn.transaction():
        conn.execute((ROOT / "db" / folder / name).read_text(encoding="utf-8"))


def snapshot(conn):
    schema = sorted(conn.execute(SCHEMA).fetchall())
    rows = {t: sorted(str(r[0]) for r in conn.execute(f"SELECT to_jsonb(t) FROM {t} t")) for t in TABLES}
    return schema, rows


def test_every_migration_has_a_rollback():
    assert NAMES == sorted(p.name for p in (ROOT / "db/rollback").glob("*.sql"))


def test_roll_back_and_apply_again(old):  # noqa: F811
    before = snapshot(old)
    for name in NAMES:
        run(old, "migrations", name)
    migrated = snapshot(old)
    old.execute("SELECT set_company_wide(ARRAY[(SELECT id FROM documents WHERE title = 'it')], true)")
    for name in reversed(NAMES):
        run(old, "rollback", name)
    assert snapshot(old) == before
    for name in NAMES:
        run(old, "migrations", name)
    assert snapshot(old) == migrated


@pytest.mark.parametrize("table", ["users", "documents"])
def test_a_department_that_does_not_exist_is_refused(old, table):  # noqa: F811
    run(old, "migrations", NAMES[0])
    with pytest.raises(psycopg.errors.ForeignKeyViolation):
        old.execute(f"UPDATE {table} SET department_id = 9999")
