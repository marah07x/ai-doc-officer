import csv, json, os, subprocess, sys, time, urllib.request
from pathlib import Path

URL = "http://localhost:8000"
USERS = {"staff": "sami", "finance": "fadi", "hr": "huda", "manager": "mona"}


def post(path, body, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    request = urllib.request.Request(URL + path, json.dumps(body).encode(), headers)
    with urllib.request.urlopen(request, timeout=90) as response:
        return json.load(response)


rows = subprocess.check_output(["docker", "compose", "exec", "-T", "db", "psql", "-U", "postgres",
                                "-d", "docofficer", "-tAc", "SELECT id, file_path FROM documents"], text=True)
names = {int(i): p.split("/")[1] if p.startswith("cavt/") else (p.split("/")[1] if p.startswith("cavt/") else Path(p).stem) for i, p in (r.split("|", 1) for r in rows.split("\n") if r)}
tokens = {role: post("/login", {"username": u, "password": os.environ["DEMO_PASSWORD"]})["token"]
          for role, u in USERS.items()}

path = sys.argv[1] if len(sys.argv) > 1 else "data/cavt_practice_data/for_testing/test_questions_40.csv"
with open(path, encoding="utf-8-sig") as f:
    questions = list(csv.DictReader(f))

passed = 0
for q in questions:
    wanted = {x for x in q["correct_document"].split("; ") if x}
    r = post("/ask", {"question": q["question"]}, tokens[q["user_role"]])
    if r.get("conversation_id"):  # test questions must not fill the users' chat history
        urllib.request.urlopen(urllib.request.Request(
            f"{URL}/conversations/{r['conversation_id']}", method="DELETE",
            headers={"Authorization": "Bearer " + tokens[q["user_role"]]}), timeout=30).close()
    got = {names[c["document_id"]] for c in r["citations"]}
    if "llm_unavailable" in r["warnings"]:
        check = "ERROR"
    elif not wanted:
        check = "PASS" if not r["found"] else "FAIL"
    else:
        ok = wanted <= got and ("contradiction" not in q["what_it_tests"] or r["conflict"])
        check = "PASS" if ok else "CHECK"
    passed += check == "PASS"
    print(f"\n{q['number']}. {check} [{q['what_it_tests']}] {q['question']}\n   got: {r['answer']}\n"
          f"   expected: {q['correct_answer']}\n   sources: {sorted(got)}")
    time.sleep(5)  # free Gemini limit

print(f"\nPASSED {passed} of {len(questions)}")
