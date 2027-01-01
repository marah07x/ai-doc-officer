import jana_ai


def test_general_question_rule_reaches_the_model(client, login, docs, prompts):
    client.post("/ask", json={"question": "What does the public procedure say?"}, headers=login("sami"))
    assert "summarise their main points" in prompts[0]
    assert "summarise their main points" in jana_ai.RULES
