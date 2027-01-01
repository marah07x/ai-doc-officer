"""One department must never reach another's documents, by any route.

Everyone here has the same role and every document allows it, so only the department separates them.
"""
import psycopg
import pytest

import database
import history
from conftest import PASSWORD, add_document, department

HR, FINANCE = "HR-SECRET-attendance", "FIN-SECRET-salaries"
ROLES = ["staff", "manager"]


@pytest.fixture
def world(db, tmp_path, monkeypatch):
    monkeypatch.setattr(history, "DATA", tmp_path)
    ids = {"hr": add_document(db, "Attendance", ROLES, HR, "Human Resources"),
           "finance": add_document(db, "Salaries", ROLES, FINANCE, "Finance")}
    for key, doc in ids.items():
        (tmp_path / f"{key}.pdf").write_bytes(b"%PDF-1.4")
        db.execute("UPDATE documents SET file_path = %s WHERE id = %s", (str(tmp_path / f"{key}.pdf"), doc))
    for name, dept, is_admin in [("huda", "Human Resources", False), ("fadi2", "Finance", False),
                                 ("newbie", None, False), ("boss", None, True)]:
        db.execute("INSERT INTO users (username, email, password_hash, role_id, department_id, is_admin) "
                   "SELECT %s, %s, crypt(%s, gen_salt('bf', 4)), id, %s, %s FROM roles WHERE name = 'staff'",
                   (name, name, PASSWORD, dept and department(db, dept), is_admin))
    return ids


def move(db, user, dept):
    db.execute("UPDATE users SET department_id = %s WHERE username = %s", (department(db, dept), user))


def listed(client, headers):
    return {d["title"] for d in client.get("/documents", headers=headers).json()}


@pytest.mark.parametrize("user,own,other", [("huda", "hr", "finance"), ("fadi2", "finance", "hr")])
def test_employee_reaches_only_their_department(client, login, db, world, prompts, user, own, other):
    headers = login(user)
    for suffix in ("", "/file"):
        assert client.get(f"/documents/{world[own]}{suffix}", headers=headers).status_code == 200
        assert client.get(f"/documents/{world[other]}{suffix}", headers=headers).status_code == 404
    assert client.post(f"/documents/{world[other]}/suggest-folder", headers=headers).status_code == 404
    reply = client.post("/approvals", json={"document_id": world[other], "suggested_folder": "/Quality/Policies"}, headers=headers)
    assert reply.status_code == 404 and prompts == []
    assert len(listed(client, headers)) == 1


@pytest.mark.parametrize("user,own,other", [("huda", HR, FINANCE), ("fadi2", FINANCE, HR)])
def test_ai_only_gets_the_departments_own_text(client, login, world, prompts, user, own, other):
    reply = client.post("/ask", json={"question": f"Summarize {other}"}, headers=login(user)).json()
    sent = prompts[-1].split("DOCUMENTS:")[1].split("QUESTION:")[0]
    assert own in sent and other not in sent
    assert other not in str(reply["citations"]) + str(reply["other_versions"])


def test_no_department_means_no_documents(client, login, world, prompts):
    headers = login("newbie")
    assert listed(client, headers) == set()
    assert client.get(f"/documents/{world['hr']}/file", headers=headers).status_code == 404
    assert client.post("/ask", json={"question": "attendance"}, headers=headers).json()["found"] is False
    assert prompts == []


def test_admin_reaches_every_department(client, login, db, world, prompts):
    db.execute("DELETE FROM document_permissions WHERE role_id <> (SELECT id FROM roles WHERE name = 'finance')")
    db.execute("INSERT INTO document_permissions SELECT d.id, r.id FROM documents d, roles r "
               "WHERE r.name = 'finance' ON CONFLICT DO NOTHING")
    headers = login("boss")
    assert listed(client, headers) == {"Attendance", "Salaries"}
    assert client.get(f"/documents/{world['hr']}/file", headers=headers).status_code == 200
    client.post("/ask", json={"question": "all"}, headers=headers)
    assert HR in prompts[-1] and FINANCE in prompts[-1]
    assert client.get("/approvals", headers=headers).status_code == 200


def test_retired_documents_stay_hidden_from_admins(client, login, db, world):
    db.execute("DELETE FROM document_permissions")
    assert listed(client, login("boss")) == set()


def test_users_cannot_change_their_own_department(client, login, db, world):
    headers = login("huda")
    finance = department(db, "Finance")
    client.post("/ask", json={"question": "x", "department_id": finance, "user_id": 1}, headers=headers)
    assert listed(client, headers) == {"Attendance"}
    assert client.get(f"/documents?department_id={finance}", headers=headers).json()[0]["title"] == "Attendance"
    assert client.get("/me", headers=headers).json()["department"]["name_en"] == "Human Resources"
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        with database.get_connection() as conn:
            conn.execute("UPDATE users SET department_id = %s, is_admin = true", (finance,))


def test_moving_hides_old_answers_and_keeps_them_from_the_ai(client, login, db, world, prompts):
    headers = login("huda")
    number = client.post("/ask", json={"question": "attendance"}, headers=headers).json()["conversation_id"]
    db.execute("UPDATE messages SET reply = jsonb_set(reply, '{answer}', to_jsonb(%s::text))", (HR,))
    move(db, "huda", "Finance")
    assert client.get(f"/conversations/{number}", headers=headers).json()["messages"][0]["reply"] is None
    assert client.get(f"/conversations/search?q={HR}", headers=headers).json() == []
    client.post("/ask", json={"question": "and then?", "conversation_id": number}, headers=headers)
    assert all(HR not in p for p in prompts[1:])


def test_an_uncited_source_also_hides_the_reply(client, login, db, world, prompts):
    add_document(db, "Leave", ROLES, "leave text", "Human Resources")
    headers = login("huda")
    reply = client.post("/ask", json={"question": "rules"}, headers=headers).json()
    cited = reply["citations"][0]["document_id"]
    assert len(reply["source_ids"]) == 2
    db.execute("UPDATE documents SET department_id = %s WHERE id = ANY(%s) AND id <> %s",
               (department(db, "Finance"), reply["source_ids"], cited))
    url = f"/conversations/{reply['conversation_id']}"
    assert client.get(url, headers=headers).json()["messages"][0]["reply"] is None


def test_other_versions_from_another_department_are_not_named(client, login, db, world, prompts):
    add_document(db, "Old attendance plan", ROLES, "old", "Finance", family="Attendance", version=0)
    reply = client.post("/ask", json={"question": "attendance"}, headers=login("huda")).json()
    assert reply["other_versions"] == [] and "Old attendance plan" not in str(reply)


def test_letter_lists_stay_in_the_department(client, login, db, world, prompts):
    db.execute("UPDATE documents SET source = 'diwan', status = 'issued', direction = 'incoming', ref = 'IN-' || id")
    db.execute("UPDATE chunks SET content = content || E'\\nRef: IN-' || document_id")
    headers = login("huda")
    assert [p["title"] for p in client.get("/pending", headers=headers).json()] == ["Attendance"]
    client.get("/follow-up", headers=headers)
    assert HR in prompts[-1] and FINANCE not in prompts[-1]


def test_a_manager_cannot_see_or_decide_for_another_department(client, login, db, world):
    number = client.post("/approvals", json={"document_id": world["finance"], "suggested_folder": "/Quality/Policies"},
                         headers=login("fadi2")).json()["approval_id"]
    db.execute("UPDATE users SET role_id = (SELECT id FROM roles WHERE name = 'manager') WHERE username = 'huda'")
    headers = login("huda")
    assert client.get("/approvals", headers=headers).json() == []
    assert client.post(f"/approvals/{number}/decide", json={}, headers=headers).status_code == 404


def test_company_wide_documents_reach_everyone(client, login, db, world):
    db.execute("SELECT set_company_wide(ARRAY[%s], true)", (world["hr"],))
    for user in ("fadi2", "newbie"):
        assert "Attendance" in listed(client, login(user))
