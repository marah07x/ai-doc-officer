import history


def ask(client, headers, question="rule?", **extra):
    return client.post("/ask", json={"question": question, **extra}, headers=headers)


def test_history_belongs_to_one_user(client, login, docs, prompts):
    sami, mona = login("sami"), login("mona")
    number = ask(client, sami).json()["conversation_id"]
    assert client.get("/conversations", headers=mona).json() == []
    for call in (client.get, client.delete):
        assert call(f"/conversations/{number}", headers=mona).status_code == 404
    asked = len(prompts)
    assert ask(client, mona, conversation_id=number).status_code == 404 and len(prompts) == asked
    assert client.delete(f"/conversations/{number}", headers=sami).json() == {"status": "deleted"}


def test_lost_permission_hides_reply_and_search_text(client, login, db, docs, prompts):
    sami = login("sami")
    number = ask(client, sami).json()["conversation_id"]
    assert client.get("/conversations/search?q=answer", headers=sami).json()
    db.execute("DELETE FROM document_permissions")
    assert client.get(f"/conversations/{number}", headers=sami).json()["messages"][0]["reply"] is None
    assert client.get("/conversations/search?q=answer", headers=sami).json() == []


def test_approval_list_and_reject(client, login, docs):
    sami, mona = login("sami"), login("mona")
    number = client.post("/approvals", json={"document_id": docs["public"], "suggested_folder": "/Quality/Policies"},
                         headers=sami).json()["approval_id"]
    assert client.get("/approvals", headers=sami).status_code == 403
    assert client.get("/approvals", headers=mona).json()[0]["requested_by"] == "sami"
    url = f"/approvals/{number}/decide"
    assert client.post(url, json={"reject": True, "folder": "/B"}, headers=mona).status_code == 400
    assert client.post(url, json={"reject": True}, headers=mona).json()["status"] == "rejected"
    assert client.get("/approvals", headers=mona).json() == []


def test_original_file_needs_permission(client, login, db, docs, tmp_path, monkeypatch):
    monkeypatch.setattr(history, "DATA", tmp_path)
    (tmp_path / "a.pdf").write_bytes(b"%PDF-1.4 test")
    db.execute("UPDATE documents SET file_path = %s WHERE id = %s", (str(tmp_path / "a.pdf"), docs["secret"]))
    fadi, sami = login("fadi"), login("sami")
    assert client.get(f"/documents/{docs['secret']}/file", headers=fadi).status_code == 200
    refused = client.get(f"/documents/{docs['secret']}/file", headers=sami)
    missing = client.get("/documents/999999/file", headers=sami)
    assert refused.status_code == missing.status_code == 404 and refused.json() == missing.json()
