"""Does /ask still find the right document when the question has typos?

Measures retrieval only (no Gemini calls, nothing is written).
Run inside the api container, from the project folder.
"""
import csv
import random
import re
from pathlib import Path

from database import get_connection
from jana_ai import HOW_MANY, MINIMUM_SCORE, SEARCH, _embed

QUESTIONS = Path(__file__).parent.parent / "data/cavt_practice_data/for_testing/test_questions_40.csv"
THRESHOLDS = sorted({0.30, 0.35, MINIMUM_SCORE, 0.45})
ARABIC_SLIPS = str.maketrans("أإآةى", "اااهي")   # very common informal spelling


def typos(text, share, seed):
    """Damage about `share` of the longer words: swap, drop or double a letter."""
    rng = random.Random(seed)
    words = text.split()
    long_words = [i for i, w in enumerate(words) if len(w) > 3]
    if not long_words:
        return text
    for i in rng.sample(long_words, max(1, round(len(long_words) * share))):
        w, p = words[i], rng.randrange(1, len(words[i]) - 2)
        kind = rng.choice(["swap", "drop", "double"])
        if kind == "swap":
            words[i] = w[:p] + w[p + 1] + w[p] + w[p + 2:]
        elif kind == "drop":
            words[i] = w[:p] + w[p + 1:]
        else:
            words[i] = w[:p] + w[p] + w[p:]
    return " ".join(words)


def variants(question, number):
    yield "clean", question
    yield "light", typos(question, 0.3, number)
    yield "heavy", typos(question, 0.8, number + 1000)
    if re.search(r"[\u0600-\u06FF]", question):
        yield "arabic_spelling", question.translate(ARABIC_SLIPS)


def main():
    with open(QUESTIONS, encoding="utf-8-sig") as f:
        questions = list(csv.DictReader(f))
    with get_connection() as conn:
        roles = {name: i for i, name in conn.execute("SELECT id, name FROM roles").fetchall()}
        names = {i: (p.split("/")[1] if p.startswith("cavt/") else Path(p).stem) for i, p in conn.execute("SELECT id, file_path FROM documents").fetchall()}

        results = {}   # variant -> list of (wanted, [(document name, score)])
        for n, q in enumerate(questions):
            wanted = {x.strip() for x in q["correct_document"].split(";") if x.strip()}
            for kind, text in variants(q["question"], n):
                rows = conn.execute(SEARCH, {"role": roles[q["user_role"]], "vector": _embed([text])[0],
                                             "how_many": HOW_MANY}).fetchall()
                hits = [(names[r[0]], r[-1]) for r in rows]
                results.setdefault(kind, []).append((wanted, hits))
                found = {d for d, s in hits if s >= MINIMUM_SCORE}
                if wanted and not wanted <= found:
                    top = max((s for _, s in hits), default=0)
                    print(f"MISS q{q['number']} {kind} (top score {top:.3f}): {text}")

    print("\ncutoff  variant           found right docs   unanswerable let through")
    for cut in THRESHOLDS:
        for kind, items in results.items():
            answerable = [(w, h) for w, h in items if w]
            others = [h for w, h in items if not w]
            ok = sum(w <= {d for d, s in h if s >= cut} for w, h in answerable)
            leaked = sum(any(s >= cut for _, s in h) for h in others)
            mark = " <- current" if cut == MINIMUM_SCORE else ""
            print(f"{cut:.2f}    {kind:<17} {ok:>3}/{len(answerable):<14} {leaked}/{len(others)}{mark}")


if __name__ == "__main__":
    main()
