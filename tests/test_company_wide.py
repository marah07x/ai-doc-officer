import load_training

def everyone(db):
    return {r[0] for r in db.execute("SELECT name FROM roles")}


def add(db, title, roles, department=None, family=None):
    doc = db.execute("INSERT INTO documents (title, source, file_path, language, status, department, family) "
                     "VALUES (%s, 'shared', %s, 'en', 'approved', %s, %s) RETURNING id",
                     (title, title, department, family)).fetchone()[0]
    db.execute("INSERT INTO document_permissions SELECT %s, id FROM roles WHERE name = ANY(%s)", (doc, roles))
    return doc


def readers(db, doc):
    return {r[0] for r in db.execute("SELECT r.name FROM document_permissions p JOIN roles r ON r.id = p.role_id "
                                     "WHERE p.document_id = %s", (doc,))}


def flags(db, doc):
    return db.execute("SELECT x.name, d.managers_only, d.company_wide FROM documents d "
                      "LEFT JOIN departments x ON x.id = d.department_id WHERE d.id = %s", (doc,)).fetchone()


def share(db, doc, on=True):
    db.execute("SELECT set_company_wide(ARRAY[%s], %s)", (doc, on))


def test_loaded_documents_are_placed(db, docs):
    named = add(db, "a", ["staff"], " hr ")
    board = add(db, "b", ["manager"], "Board")
    unnamed = add(db, "c", ["staff"])
    db.execute("SELECT place_documents()")
    assert flags(db, named) == ("Human Resources", False, False)
    assert flags(db, board) == ("Board", True, False)
    assert flags(db, unnamed) == (None, False, False)


def test_sharing_works_now_and_can_be_undone(client, login, db, docs):
    doc = add(db, "minutes", ["manager"], "Board")
    db.execute("SELECT place_documents()")
    sami = login("sami")
    assert client.get(f"/documents/{doc}", headers=sami).status_code == 404
    share(db, doc)
    assert readers(db, doc) == everyone(db) and flags(db, doc) == ("Board", False, True)
    assert client.get(f"/documents/{doc}", headers=sami).status_code == 200
    share(db, doc, False)
    assert readers(db, doc) == {"manager"} and flags(db, doc) == ("Board", True, False)
    assert client.get(f"/documents/{doc}", headers=sami).status_code == 404


def test_reloading_and_new_versions_stay_shared(db, docs):
    old = add(db, "v1", ["staff"], family="f")
    share(db, old)
    db.execute("DELETE FROM document_permissions WHERE document_id = %s", (old,))  # what a reload does
    db.execute("INSERT INTO document_permissions SELECT %s, id FROM roles WHERE name = 'staff'", (old,))
    new = add(db, "v2", ["staff"], family="f")
    db.execute("SELECT place_documents()")
    assert readers(db, old) == readers(db, new) == everyone(db)


def test_retired_documents_are_not_shared(db, docs):
    doc = add(db, "retired", [])
    share(db, doc)
    assert readers(db, doc) == set() and flags(db, doc)[2] is False
