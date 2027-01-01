"""The shapes the frontend reads from /me and /documents."""
from conftest import add_document, department


def test_me_gives_role_admin_flag_and_department(client, login, db):
    finance = department(db, "Finance")
    db.execute("UPDATE users SET department_id = %s WHERE username = 'fadi'", (finance,))
    db.execute("UPDATE users SET department_id = NULL WHERE username = 'sami'")
    me = client.get("/me", headers=login("fadi")).json()
    assert (me["role"], me["is_admin"]) == ("finance", False)
    assert me["department"] == {"id": finance, "name_en": "Finance", "name_ar": "المالية"}
    assert client.get("/me", headers=login("sami")).json()["department"] is None


def test_documents_show_department_and_sharing(client, login, db):
    other = add_document(db, "Leave Policy", ["staff"], "text", dept="Human Resources")
    db.execute("UPDATE documents SET company_wide = true WHERE id = %s", (other,))
    [doc] = client.get("/documents", headers=login("sami")).json()
    assert doc["is_shared"] is True
    assert doc["department"]["name_ar"] == "الموارد البشرية"
    assert client.get(f"/documents/{other}", headers=login("sami")).json() == doc


def test_search_matches_titles_and_keeps_the_access_rule(client, login, db):
    add_document(db, "Safety Rules", ["staff"], "text")
    add_document(db, "سياسة المشتريات", ["staff"], "text")
    add_document(db, "Safety Budget", ["staff"], "text", dept="Finance")
    headers = login("sami")

    def found(q):
        return [d["title"] for d in client.get("/documents", params={"q": q}, headers=headers).json()]

    assert found("safety") == ["Safety Rules"]
    assert found("المشتريات") == ["سياسة المشتريات"]
    assert found("%") == []
    assert len(found("")) == 2
