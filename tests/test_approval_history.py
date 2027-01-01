def request(client, headers, document_id):
    reply = client.post("/approvals", json={"document_id": document_id, "suggested_folder": "/Quality/Policies"},
                        headers=headers)
    return reply.json()["approval_id"]


def history(client, headers):
    reply = client.get("/approvals/history", headers=headers)
    assert reply.status_code == 200
    return reply.json()


def test_own_requests_or_all_for_managers(client, login, docs):
    sami, fadi, mona = login("sami"), login("fadi"), login("mona")
    first = request(client, sami, docs["public"])
    client.post(f"/approvals/{first}/decide", json={"reject": True, "reason": "wrong"}, headers=mona)
    second = request(client, fadi, docs["public"])
    secret = request(client, fadi, docs["secret"])

    assert [r["approval_id"] for r in history(client, sami)] == [first]
    assert [r["approval_id"] for r in history(client, fadi)] == [secret, second]
    assert [r["approval_id"] for r in history(client, mona)] == [second, first]  # not the secret one
    rejected = history(client, sami)[0]
    assert (rejected["status"], rejected["decided_by"], rejected["reason"]) == ("rejected", "mona", "wrong")
    assert rejected["requested_at"].endswith("Z") and rejected["decided_at"].endswith("Z")


def test_lost_access_hides_own_request(client, login, db, docs):
    sami = login("sami")
    request(client, sami, docs["public"])
    db.execute("DELETE FROM document_permissions")
    assert history(client, sami) == []


def test_newest_fifty(client, login, db, docs):
    db.execute("INSERT INTO approvals (document_id, suggested_folder, requested_by, status) "
               "SELECT %s, 'x', 'sami', 'approved' FROM generate_series(1, 55)", (docs["public"],))
    numbers = [r["approval_id"] for r in history(client, login("sami"))]
    assert len(numbers) == 50 and numbers == sorted(numbers, reverse=True)
