"""Department-aware scorecard: retrieval hits, permission leaks and (optionally) answers.

    docker compose exec -T api python -u - < scripts/scorecard.py              # no Gemini
    docker compose exec -T api python -u - --answers < scripts/scorecard.py    # also asks Gemini

Runs inside the api container. It only reads the database: no chat history, no audit entries.
"""
import csv
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import jana_ai
from database import get_connection

QUESTIONS = "/data/cavt_practice_data/for_testing/test_questions_40.csv"
PERSONAS = {"staff": "sami", "finance": "fadi", "hr": "huda", "manager": "mona"}

# The access rule written out again on purpose, so a mistake in readable_documents() shows up as a leak.
ALLOWED = """
SELECT d.id FROM documents d, users u JOIN roles r ON r.id = u.role_id
WHERE u.id = %s
  AND (u.is_admin OR d.company_wide OR coalesce(d.department_id = u.department_id
       AND (NOT d.managers_only OR r.name = 'manager'), false))
  AND EXISTS (SELECT 1 FROM document_permissions p WHERE p.document_id = d.id
              AND (u.is_admin OR p.role_id = u.role_id))
"""


def short_name(path):
    return path.split("/")[1] if path.startswith("cavt/") else Path(path).stem


def main(with_answers):
    with open(QUESTIONS, encoding="utf-8-sig") as f:
        questions = list(csv.DictReader(f))
    with get_connection() as conn:
        users = dict(conn.execute("SELECT username, id FROM users").fetchall())
        names = {i: short_name(p) for i, p in conn.execute("SELECT id, file_path FROM documents").fetchall()}
        allowed = {u: {r[0] for r in conn.execute(ALLOWED, (i,)).fetchall()} for u, i in users.items()}
    missing = [u for u in PERSONAS.values() if u not in users]
    if missing:
        sys.exit(f"Missing users: {', '.join(missing)}")

    embed, seen = jana_ai._embed, {}
    jana_ai._embed = lambda texts: [seen.get(t) or seen.setdefault(t, embed([t])[0]) for t in texts]

    # Leaks: every question, asked by every user
    leaks, checked = [], 0
    for q in questions:
        print(f"searching {q['number']}", file=sys.stderr, flush=True)
        for user, user_id in users.items():
            for row in jana_ai._search(q["question"], user_id):
                checked += 1
                if row["document_id"] not in allowed[user]:
                    leaks.append(f"question {q['number']}, {user}, {names[row['document_id']]}")

    # Hits: each question asked by the user it was written for
    hits, misses, blocked, no_document = 0, [], [], 0
    cases = []
    for q in questions:
        user = PERSONAS[q["user_role"]]
        wanted = {x for x in q["correct_document"].split("; ") if x}
        may = wanted <= {names[i] for i in allowed[user]}
        cases.append((q, user, wanted, may))
        if not wanted:
            no_document += 1
        elif not may:
            blocked.append(f"{q['number']} ({user})")
        else:
            got = {names[r["document_id"]] for r in jana_ai._search(q["question"], users[user])}
            if wanted <= got:
                hits += 1
            else:
                misses.append(f"question {q['number']} ({user}): missing {', '.join(sorted(wanted - got))}")

    print("# Scorecard\n")
    print(f"Date: {datetime.now(timezone.utc):%Y-%m-%d %H:%M} UTC. {len(questions)} questions, {len(users)} users.\n")
    print("## Permission leaks\n")
    print(f"{len(leaks)} leaks in {checked} retrieved passages (every question as every user).\n")
    print("".join(f"- {x}\n" for x in leaks))
    print("## Retrieval (top 8 passages, question as typed, no Gemini)\n")
    print(f"- Right documents found: {hits} of {hits + len(misses)}")
    print(f"- User may not read the expected document: {len(blocked)} ({', '.join(blocked) or 'none'})")
    print(f"- No expected document: {no_document}\n")
    print("".join(f"- Miss: {x}\n" for x in misses))
    if with_answers:
        answers(cases, users, names, allowed)


def answers(cases, users, names, allowed):
    groups = {"May read the expected document": [0, 0], "No expected document": [0, 0],
              "May not read it (not cited)": [0, 0]}
    failed, errors = [], []
    for q, user, wanted, may in cases:
        print(f"answering {q['number']}", file=sys.stderr, flush=True)
        reply = jana_ai.answer(q["question"], users[user])
        time.sleep(5)  # free Gemini limit
        if "llm_unavailable" in reply["warnings"]:
            errors.append(q["number"])
            continue
        cited = {c["document_id"] for c in reply["citations"]}
        got = {names[i] for i in cited}
        if not wanted:
            group, ok = "No expected document", not reply["found"]
        elif not may:
            group = "May not read it (not cited)"
            unreadable = wanted - {names[i] for i in allowed[user]}
            ok = cited <= allowed[user] and not unreadable & got
        else:
            group = "May read the expected document"
            ok = wanted <= got and ("contradiction" not in q["what_it_tests"] or reply["conflict"])
        groups[group][0] += ok
        groups[group][1] += 1
        if not ok:
            failed.append(f"question {q['number']} ({user}): {q['question']}")
    print("## Answers (Gemini)\n")
    for group, (ok, total) in groups.items():
        print(f"- {group}: {ok} of {total}")
    print(f"- Not answered because Gemini failed: {len(errors)} ({', '.join(errors) or 'none'})\n")
    print("Checked automatically by cited documents and the conflict flag, not by reading the wording.\n")
    print("".join(f"- To review: {x}\n" for x in failed))


if __name__ == "__main__":
    main("--answers" in sys.argv)
