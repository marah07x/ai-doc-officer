import json
import os
import statistics
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

URL = "http://localhost:8000"
QUESTIONS = ["leave requests", "طلب الإجازة", "send the report", "meeting date"]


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
    for i in range(40):
        start = time.perf_counter()
        try:
            post("/ask", {"question": QUESTIONS[i % len(QUESTIONS)]}, token)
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
