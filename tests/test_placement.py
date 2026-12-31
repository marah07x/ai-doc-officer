"""Documents loaded after the department migration."""
import load_training


def add(db, title, roles, department=None):
    doc = db.execute("INSERT INTO documents (title, source, file_path, language, status, department) "
                     "VALUES (%s, 'shared', %s, 'en', 'approved', %s) RETURNING id",
                     (title, title, department)).fetchone()[0]
    db.execute("INSERT INTO document_permissions SELECT %s, id FROM roles WHERE name = ANY(%s)", (doc, roles))
    db.execute("INSERT INTO chunks (document_id, content) VALUES (%s, %s)", (doc, title))
    return doc


def placed(db, doc):
    return db.execute("SELECT x.name, d.managers_only, d.company_wide, x2.name FROM documents d "
                      "LEFT JOIN departments x ON x.id = d.department_id "
                      "JOIN chunks c ON c.document_id = d.id LEFT JOIN departments x2 ON x2.id = c.department_id "
                      "WHERE d.id = %s", (doc,)).fetchone()


def place(db):
    db.execute("SELECT place_documents()")


def test_new_documents_are_placed_without_guessing(db):
    money = add(db, "money", ["finance"])
    listed = add(db, "listed", ["staff", "hr"], "Quality Assurance")
    boss = add(db, "boss", ["manager"])
    unknown = add(db, "unknown", ["staff"])
    hidden = add(db, "hidden", [], "Quality Assurance")
    place(db)
    place(db)  # safe to repeat
    assert placed(db, money) == ("Finance", False, False, "Finance")
    assert placed(db, listed) == ("Quality Assurance", False, False, "Quality Assurance")
    assert placed(db, boss) == (None, True, False, None)
    assert placed(db, unknown) == (None, False, False, None)
    assert placed(db, hidden) == (None, False, False, None)


def test_a_changed_listing_moves_the_document(db):
    doc = add(db, "policy", ["staff"], "Procurement")
    place(db)
    db.execute("UPDATE documents SET department = NULL WHERE id = %s", (doc,))
    assert placed(db, doc)[::3] == (None, None)
    db.execute("UPDATE documents SET department = 'Programs' WHERE id = %s", (doc,))
    place(db)
    assert placed(db, doc)[::3] == ("Programs", "Programs")


def test_reloading_keeps_a_manual_choice(db):
    doc = add(db, "policy", ["staff"])
    db.execute("UPDATE documents SET department_id = (SELECT id FROM departments WHERE name = 'Finance') "
               "WHERE id = %s", (doc,))
    place(db)
    assert placed(db, doc)[0] == "Finance"


def test_training_loader_places_its_documents(db, tmp_path, monkeypatch):
    (tmp_path / "plan.docx").write_bytes(b"x")
    monkeypatch.setattr(load_training, "read",
                        lambda path: ("plan", [{"locator": "a", "text": "b"}], [], []))
    assert load_training.load(db, tmp_path, "approved", ["manager", "staff"]) == 0
    doc = db.execute("SELECT id FROM documents WHERE title = 'plan'").fetchone()[0]
    assert placed(db, doc)[::3] == ("Training", "Training")
