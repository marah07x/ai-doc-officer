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
    assert decide(client, mona, pending, folder="/Training/Reports").status_code == 404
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


def test_unknown_folder_is_refused(client, login, docs):
    assert suggest(client, login("sami"), docs["public"], "/../../anything").status_code == 400


def test_override_must_be_a_guide_folder(client, login, db, pending):
    assert decide(client, login("mona"), pending, folder="/Made/Up").status_code == 400
    assert row(db, pending)[0] == "pending"


def test_old_request_with_unknown_folder_cannot_be_approved(client, login, db, docs):
    old = db.execute("INSERT INTO approvals (document_id, suggested_folder) VALUES (%s, '/Made/Up') RETURNING id",
                     (docs["public"],)).fetchone()[0]
    assert decide(client, login("mona"), old).status_code == 400
    assert decide(client, login("mona"), old, folder="/Quality/Policies").json()["status"] == "overridden"


def test_one_pending_request_per_document(client, login, db, docs, pending):
    assert suggest(client, login("mona"), docs["public"]).status_code == 409
    reply = client.post(f"/documents/{docs['public']}/suggest-folder", headers=login("mona")).json()
    assert reply["approval_id"] == pending and reply["warnings"] == ["already_pending"]
    assert db.execute("SELECT count(*) FROM approvals").fetchone()[0] == 1


def test_a_new_request_is_allowed_after_a_decision(client, login, docs, pending):
    decide(client, login("mona"), pending, reject=True)
    assert suggest(client, login("sami"), docs["public"]).status_code == 200
