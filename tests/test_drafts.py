from conftest import add_document


def cavt(db, title, status, family=None):
    doc = add_document(db, title, ["staff"], "Leave is 14 days")
    db.execute("UPDATE documents SET status = %s, family = %s WHERE id = %s", (status, family or "cavt:" + title, doc))


def ask(client, headers):
    return client.post("/ask", json={"question": "How much leave?"}, headers=headers).json()


def test_answer_from_a_draft_says_so(client, login, db, prompts):
    cavt(db, "HR draft", "draft")
    reply = ask(client, login("sami"))
    assert "draft_source" in reply["warnings"] and "draft that is not approved" in reply["answer"]
    assert reply["citations"][0]["source"] == "Shared folders"


def test_official_version_beats_a_draft(client, login, db, prompts):
    cavt(db, "Old approved", "approved", "cavt:leave")
    cavt(db, "New draft", "draft", "cavt:leave")
    assert [c["title"] for c in ask(client, login("sami"))["citations"]] == ["Old approved"]


def test_other_drafts_stay_hidden(client, login, db, prompts):
    cavt(db, "Practice draft", "draft", "practice")
    assert ask(client, login("sami"))["found"] is False and prompts == []
