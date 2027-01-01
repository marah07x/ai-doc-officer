"""The admin screens: departments and users."""
import pytest

from conftest import add_document, department


@pytest.fixture
def boss(db, login):
    db.execute("UPDATE users SET is_admin = true WHERE username = 'mona'")
    return login("mona")


def user_id(db, name):
    return db.execute("SELECT id FROM users WHERE username = %s", (name,)).fetchone()[0]


@pytest.mark.parametrize("method, path, body", [
    ("post", "/departments", {"name_en": "X"}), ("patch", "/departments/1", {"name_en": "X"}),
    ("delete", "/departments/1", None), ("get", "/users", None),
    ("patch", "/users/1", {"department_id": None})])
def test_only_an_admin_may(client, login, db, method, path, body):
    kwargs = {"json": body} if body else {}
    assert client.request(method, path, headers=login("sami"), **kwargs).status_code == 403
    assert client.request(method, path, **kwargs).status_code in (401, 403)


def test_create_rename_and_delete_a_department(client, boss):
    made = client.post("/departments", json={"name_en": " Legal ", "name_ar": "القانونية"}, headers=boss)
    assert made.status_code == 201 and made.json()["name_en"] == "Legal"
    path = f"/departments/{made.json()['id']}"
    assert client.post("/departments", json={"name_en": "legal"}, headers=boss).status_code == 409
    assert client.post("/departments", json={"name_en": "  "}, headers=boss).status_code == 422
    changed = client.patch(path, json={"name_en": "Legal Affairs"}, headers=boss).json()
    assert (changed["name_en"], changed["name_ar"]) == ("Legal Affairs", "القانونية")
    assert made.json()["id"] in [d["id"] for d in client.get("/departments", headers=boss).json()]
    assert client.delete(path, headers=boss).status_code == 204
    assert client.delete(path, headers=boss).status_code == 404


def test_a_department_in_use_is_kept(client, boss, db):
    add_document(db, "Held", ["staff"], "text", dept="Archive")
    for name in ("Team", "Archive"):  # one has employees, the other a document
        assert client.delete(f"/departments/{department(db, name)}", headers=boss).status_code == 409


def test_moving_a_user_changes_what_they_read(client, boss, login, db):
    add_document(db, "Payroll", ["staff"], "text", dept="Finance")
    sami, headers = user_id(db, "sami"), login("sami")
    assert client.get("/documents", headers=headers).json() == []
    moved = client.patch(f"/users/{sami}", json={"department_id": department(db, "Finance")}, headers=boss)
    assert moved.json()["department"]["name_en"] == "Finance"
    assert [d["title"] for d in client.get("/documents", headers=headers).json()] == ["Payroll"]
    assert client.patch(f"/users/{sami}", json={"department_id": 999}, headers=boss).status_code == 422
    assert client.patch("/users/999", json={"department_id": None}, headers=boss).status_code == 404
    assert client.patch(f"/users/{sami}", json={}, headers=boss).status_code == 422
    assert sami in [u["id"] for u in client.get("/users", headers=boss).json()]


def test_editing_a_document(client, boss, login, db):
    doc = add_document(db, "Payroll", ["staff", "manager"], "text", dept="Finance")
    path, headers = f"/documents/{doc}", login("sami")
    assert client.patch(path, json={"is_shared": True}, headers=headers).status_code == 403
    assert client.get(path, headers=headers).status_code == 404
    assert client.patch(path, json={"is_shared": True}, headers=boss).json()["is_shared"] is True
    assert client.get(path, headers=headers).status_code == 200
    moved = client.patch(path, json={"department_id": department(db, "Team"), "is_shared": False}, headers=boss).json()
    assert (moved["department"]["name_en"], moved["is_shared"]) == ("Team", False)
    assert client.get(path, headers=headers).status_code == 200
    kept = client.patch(path, json={}, headers=boss).json()
    assert kept["department"]["name_en"] == "Team"
    assert client.patch(path, json={"department_id": None}, headers=boss).json()["department"] is None
    assert client.get(path, headers=headers).status_code == 404
    assert client.patch(path, json={"department_id": 999}, headers=boss).status_code == 422
    assert client.patch("/documents/999", json={"is_shared": True}, headers=boss).status_code == 404


def test_citations_carry_the_department(client, login, db, prompts):
    add_document(db, "Leave rules", ["staff"], "Annual leave is 14 days")
    reply = client.post("/ask", json={"question": "annual leave days"}, headers=login("sami")).json()
    assert reply["citations"][0]["department"]["name_en"] == "Team"
    old = client.get(f"/conversations/{reply['conversation_id']}", headers=login("sami")).json()
    assert old["messages"][0]["reply"]["citations"][0]["department"]["name_en"] == "Team"
