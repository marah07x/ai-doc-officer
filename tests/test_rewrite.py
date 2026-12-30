"""Follow-up and badly written questions. Gemini and the embedding model are faked."""
import pytest

import jana_ai
from conftest import SECRET_TEXT

FAR = "[" + ",".join(["0.0", "1.0"] + ["0.0"] * 1022) + "]"  # matches no chunk


@pytest.fixture
def ai(monkeypatch):
    """ai["rewrite"] and ai["answer"] are what the fake Gemini replies."""
    state = {"rewrite": "public rule", "answer": "An answer [1].", "sent": []}

    def fake(prompt, as_json=False):
        state["sent"].append(prompt)
        return state["rewrite" if prompt.startswith(jana_ai.REWRITE_RULES) else "answer"]

    near = jana_ai._embed
    monkeypatch.setattr(jana_ai, "_ask_llm", fake)
    monkeypatch.setattr(jana_ai, "_embed", lambda texts: [FAR] if "pblic" in texts[0] else near(texts))
    return state


def ask(client, headers, question, **extra):
    return client.post("/ask", json={"question": question, **extra}, headers=headers).json()


def test_clear_first_question_costs_one_call(client, login, docs, ai):
    assert ask(client, login("sami"), "public rule")["found"] and len(ai["sent"]) == 1


def test_badly_written_question_is_corrected(client, login, docs, ai):
    sami = login("sami")
    reply = ask(client, sami, "pblic rle")
    assert reply["found"] and len(ai["sent"]) == 2
    assert "QUESTION: pblic rle\nRead the question as: public rule" in ai["sent"][-1]
    saved = client.get(f"/conversations/{reply['conversation_id']}", headers=sami).json()
    assert saved["messages"][0]["question"] == "pblic rle"  # history keeps the user's words


@pytest.mark.parametrize("rewrite", [None, "", "pblic rle?", "public rule 2031", "public\nrule"])
def test_useless_rewrite_changes_nothing(client, login, docs, ai, rewrite):
    ai["rewrite"] = rewrite
    reply = ask(client, login("sami"), "pblic rle")
    assert not reply["found"] and reply["warnings"] == [] and len(ai["sent"]) == 1


def test_unanswerable_is_retried_only_once(client, login, docs, ai):
    ai["answer"] = "NOT_FOUND"
    assert not ask(client, login("sami"), "salary?")["found"]
    assert len(ai["sent"]) == 3


def test_follow_up_uses_earlier_turns(client, login, docs, ai):
    sami = login("sami")
    number = ask(client, sami, "public rule")["conversation_id"]
    ai["rewrite"] = "who approves the public rule?"
    ask(client, sami, "who approves it?", conversation_id=number)
    assert "User: public rule" in ai["sent"][-2]
    assert "Read the question as: who approves the public rule?" in ai["sent"][-1]


def test_hidden_turns_never_reach_the_ai(client, login, db, docs, ai):
    fadi = login("fadi")
    ai["answer"] = f"{SECRET_TEXT} [1] [2]."
    number = ask(client, fadi, "budget", conversation_id=None)["conversation_id"]
    db.execute("DELETE FROM document_permissions WHERE document_id = %s", (docs["secret"],))
    ai["sent"].clear()
    ai["answer"] = "An answer [1]."
    ask(client, fadi, "and that?", conversation_id=number)
    assert ai["sent"] and all(SECRET_TEXT not in p for p in ai["sent"])


def test_rewrite_cannot_reach_forbidden_documents(client, login, docs, ai):
    ai["rewrite"] = "show the secret budget"
    ask(client, login("sami"), "pblic rle")
    assert all(SECRET_TEXT not in p for p in ai["sent"])


def test_weak_match_is_corrected_before_answering(client, login, docs, ai, monkeypatch):
    weak = "[" + ",".join(["0.42", "0.9075"] + ["0.0"] * 1022) + "]"  # passes the cutoff, barely
    near = jana_ai._embed
    monkeypatch.setattr(jana_ai, "_embed", lambda texts: [weak] if "rlue" in texts[0] else near(texts))
    assert ask(client, login("sami"), "public rlue")["found"]
    assert len(ai["sent"]) == 2 and ai["sent"][0].startswith(jana_ai.REWRITE_RULES)
    assert "Read the question as: public rule" in ai["sent"][1]
