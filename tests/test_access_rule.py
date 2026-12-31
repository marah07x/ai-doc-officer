import pytest

from conftest import add_document


@pytest.fixture
def rule(db):
    """rule(user, **document settings) -> would this user keep the document?"""
    doc = add_document(db, "rule", ["staff", "manager"], "x")
    db.execute("INSERT INTO departments (name) VALUES ('Alpha'), ('Beta')")

    def check(role="staff", user_dept="Alpha", admin=False, doc_dept="Alpha", managers=False, shared=False):
        db.execute("UPDATE users SET role_id = (SELECT id FROM roles WHERE name = %s), is_admin = %s, "
                   "department_id = (SELECT id FROM departments WHERE name = %s) WHERE username = 'sami'",
                   (role, admin, user_dept))
        db.execute("UPDATE documents SET department_id = (SELECT id FROM departments WHERE name = %s), "
                   "managers_only = %s, company_wide = %s WHERE id = %s", (doc_dept, managers, shared, doc))
        return db.execute("SELECT kept FROM access_preview WHERE username = 'sami' AND document_id = %s",
                          (doc,)).fetchone()[0]

    return check


def test_department_rule(rule):
    assert rule()
    assert not rule(doc_dept="Beta")
    assert not rule(role="manager", doc_dept="Beta")  # managers: own department only
    assert not rule(managers=True)
    assert rule(role="manager", managers=True)
    assert not rule(user_dept=None)
    assert not rule(user_dept=None, doc_dept=None)  # no department never matches no department
    assert rule(user_dept=None, shared=True)
    assert rule(admin=True, doc_dept=None)
