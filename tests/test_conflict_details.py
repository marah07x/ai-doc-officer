import re

import pytest

import jana_ai
from conflicts import details
from conftest import add_document

CITED = [(1, 10, "We agreed on 40 students. Workshops close at 16:00."),
         (2, 20, "The letter says 30 students, fee 1,500 JOD. Close at 18:00.")]


def reply(*claims, kind="number"):
    return {"kind": kind, "claims": [{"citation": c, "value": v, "unit": u} for c, v, u in claims]}


def check(found):
    return details("q", "a", CITED, lambda prompt: found)


def test_good_claims():
    good = reply((1, "40", "students"), (2, "30", "students"))
    assert check(good) == good
    assert check(reply((1, "16:00", None), (2, "18:00", None), kind="time"))["claims"][1]["value"] == "18:00"
    assert check(reply((1, "40", None), (2, "1500", "JOD")))  # 1,500 in the document
    assert check(reply((1, "40", "teachers"), (2, "30", None)))["claims"][0]["unit"] is None


@pytest.mark.parametrize("found", [
    None, "text", [], {}, {"kind": "number"},
    reply((1, "40", None), (2, "30", None), kind="guess"),
    reply((1, "40", None)),                       # one side only
    reply((1, "40", None), (9, "30", None)),      # no such citation
    reply((1, "40", None), (2, "35", None)),      # not in the passage
    reply((1, "4", None), (2, "30", None)),       # only part of 40
    reply((1, "16", None), (2, "30", None)),      # only part of 16:00
    reply((1, "40", None), (2, "500", None)),     # only part of 1,500
    reply((1, "40", None), (1, "16:00", None)),   # same document
    reply((1, "students", None), (2, "letter", None)),  # not numbers
])
def test_anything_unsure_is_null(found):
    assert check(found) is None


def test_replies_seen_from_the_real_ai():
    times = [(1, "16:00", None), (2, "18:00", None)]
    for found in [[reply(*times, kind="text")], reply(*times, kind="time"), reply(*times)]:
        assert check(found) == reply(*times, kind="text")
    assert check(reply((1, "shuts at 16:00", None), (2, "18:00", None), kind="text")) is None  # not as written
    ranges = [(n, 10 * n, "Open 8:00 to " + t) for n, t in ((1, "16:00"), (2, "18:00"))]
    found = reply((1, "8:00 to 16:00", None), (2, "8:00 to 18:00", None), kind="text")
    assert details("q", "a", ranges, lambda prompt: found) is None


def test_a_failing_call_is_null():
    assert details("q", "a", CITED, lambda prompt: 1 / 0) is None


def fake(conflict, calls):
    def ask(prompt, as_json=False, **options):
        if not as_json:
            return ("CONFLICT " if conflict else "") + "40 students [1] or 30 students [2]."
        calls.append(options)
        found = re.findall(r"\[(\d)\]\nAgreed: (\d+) students", prompt)
        return reply(*[(int(n), v, "students") for n, v in found])
    return ask


@pytest.mark.parametrize("conflict", [True, False])
def test_ask_returns_and_saves_it(client, login, db, monkeypatch, conflict):
    add_document(db, "Minutes", ["staff"], "Agreed: 40 students")
    add_document(db, "Letter", ["staff"], "Agreed: 30 students")
    calls = []
    monkeypatch.setattr(jana_ai, "_ask_llm", fake(conflict, calls))
    sami = login("sami")

    answer = client.post("/ask", json={"question": "How many students?"}, headers=sami).json()

    assert answer["found"] and len(calls) == (1 if conflict else 0)
    if conflict:
        assert sorted(c["value"] for c in answer["conflict_details"]["claims"]) == ["30", "40"]
    else:
        assert answer["conflict_details"] is None
    saved = client.get(f"/conversations/{answer['conversation_id']}", headers=sami).json()
    assert saved["messages"][0]["reply"]["conflict_details"] == answer["conflict_details"]
