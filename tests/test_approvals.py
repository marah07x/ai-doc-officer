import pytest


def suggest(client, headers, document_id, folder="/Quality/Policies"):
    return client.post("/approvals", json={"document_id": document_id, "suggested_folder": folder}, headers=headers)


def decide(client, headers, approval_id, **body):
    return client.post(f"/approvals/{approval_id}/decide", json=body, headers=headers)


def row(db, approval_id):
    return db.execute("SELECT status, final_folder, decided_by FROM approvals WHERE id = %s", (approval_id,)).fetchone()


@pytest.fixture
def pending(client, login, docs):
    return suggest(client, login("sami"), docs["public"]).json()["approval_id"]


def test_manager_approves(client, login, db, pending):
    reply = decide(client, login("mona"), pending)
    assert reply.json()["status"] == "approved"
    assert row(db, pending) == ("approved", "/Quality/Policies", "mona")
    assert db.execute("SELECT count(*) FROM audit_log WHERE username = 'mona' AND action = 'approved'").fetchone()[0] == 1


def test_manager_overrides(client, login, db, pending):
    decide(client, login("mona"), pending, folder="/Training/Reports")
    assert row(db, pending) == ("overridden", "/Training/Reports", "mona")


@pytest.mark.parametrize("user", ["sami", "fadi"])
def test_only_managers_decide(client, login, db, pending, user):
    assert decide(client, login(user), pending).status_code == 403
    assert row(db, pending)[0] == "pending"


def test_a_decision_cannot_be_repeated(client, login, db, pending):
    mona = login("mona")
    decide(client, mona, pending)
    assert decide(client, mona, pending, folder="/Other").status_code == 404
    assert row(db, pending)[1] == "/Quality/Policies"


def test_missing_approval(client, login, docs):
    assert decide(client, login("mona"), 999999).status_code == 404


def test_cannot_suggest_for_a_forbidden_document(client, login, db, docs):
    assert suggest(client, login("sami"), docs["secret"]).status_code == 404
    assert db.execute("SELECT count(*) FROM approvals").fetchone()[0] == 0


def test_manager_cannot_decide_on_a_document_they_cannot_read(client, login, db, docs):
    approval = suggest(client, login("fadi"), docs["secret"]).json()["approval_id"]
    assert decide(client, login("mona"), approval).status_code == 404
    assert row(db, approval)[0] == "pending"


@pytest.mark.xfail(strict=True, reason="known gap: the folder is not checked against the filing guide")
def test_unknown_folder_is_refused(client, login, docs):
    assert suggest(client, login("sami"), docs["public"], "/../../anything").status_code >= 400
