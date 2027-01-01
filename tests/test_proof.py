import jana_ai
from proof import unverified


def test_supported_figures_pass():
    source = "The budget is 84,000 JOD. Staff need three price offers. Closes at 16:00. Dated 2026-03-01."
    answer = "1. 84000 JOD [1].\n2. 3 offers [2].\nCloses 16:00, from 1 March 2026 [1, 2]."
    assert unverified(answer, [source]) == []


def test_invented_figures_are_reported():
    assert unverified("45 students, until 18:00 [1].", ["40 students, until 16:00."]) == ["45", "18:00"]


def test_arabic_digits_match():
    assert unverified("عدد الطلاب 40 [1].", ["عدد الطلاب ٤٠"]) == []


def test_part_of_a_number_is_not_support():
    assert unverified("400 JOD", ["4000 JOD"]) == ["400"]


def test_reply_carries_the_warning(client, login, docs, monkeypatch):
    monkeypatch.setattr(jana_ai, "_ask_llm", lambda prompt, as_json=False: "The limit is 999 [1].")
    reply = client.post("/ask", json={"question": "What is the rule?"}, headers=login("sami")).json()
    assert reply["unverified_figures"] == ["999"]
    assert "unverified_figures" in reply["warnings"]
