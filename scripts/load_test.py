import json
import os
import statistics
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

URL = "http://localhost:8000"
# The free Gemini plan allows about 15 questions a minute, so 3 users x 4 = 12
REQUESTS = int(os.environ.get("REQUESTS", "4"))
QUESTIONS = ["How many days of annual leave do I get?", "كم عرض سعر أحتاج لشراء المعدات؟",
             "What was agreed with Partner X?", "When do the engineering workshops close?"]


def post(path, body, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    request = urllib.request.Request(URL + path, json.dumps(body).encode(), headers)
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.load(response)


def user(name):
    token = post("/login", {"username": name, "password": os.environ["DEMO_PASSWORD"]})["token"]
    times, errors = [], 0
    for i in range(REQUESTS):
        start = time.perf_counter()
        try:
            reply = post("/ask", {"question": QUESTIONS[i % len(QUESTIONS)]}, token)
            if "llm_unavailable" in reply["warnings"]:
                raise RuntimeError("no answer from the LLM")
            times.append((time.perf_counter() - start) * 1000)
        except Exception:
            errors += 1
    return times, errors


with ThreadPoolExecutor(3) as pool:
    results = list(pool.map(user, ["sami", "mona", "sami"]))

times = [t for r in results for t in r[0]]
print("users: 3 | successful:", len(times), "| errors:", sum(r[1] for r in results))
if len(times) > 1:
    cuts = statistics.quantiles(times, n=100, method="inclusive")
    print(f"p50: {cuts[49]:.0f} ms | p95: {cuts[94]:.0f} ms")
