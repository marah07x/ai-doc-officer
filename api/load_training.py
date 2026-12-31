"""Load training plans (.xlsx) and skills booklets (.docx) into search.

    python load_training.py /data/training --status approved --roles manager,staff
"""
import argparse
import hashlib
import json
import os
import re
from pathlib import Path

import psycopg

from jana_ai import embed_new_chunks
from training_docs import booklet_cards, parse_booklet, parse_plan, plan_cards

TABLES = """
CREATE TABLE IF NOT EXISTS training_sources (
    document_id INT PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    sha256 TEXT NOT NULL,
    warnings TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS training_entries (
    document_id INT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    sheet_row INT NOT NULL,
    week INT,
    day DATE NOT NULL,
    unit TEXT NOT NULL,
    hours JSONB NOT NULL,
    PRIMARY KEY (document_id, sheet_row)
)
"""
META = ("week", "block", "date", "unit", "row")


def read(path):
    """Parse the whole file before anything is written."""
    if path.suffix.lower() == ".xlsx":
        plan = parse_plan(path)
        return f"خطة التدريب: {plan['program']}", plan_cards(plan), plan["entries"], plan["warnings"]
    title = " ".join(re.sub(r"[_()\d]+", " ", path.stem).split())
    return title, booklet_cards(parse_booklet(path)), [], []


def store(conn, path, status, role_ids):
    """Returns (result, warnings). One transaction per file: all of it or nothing."""
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    title, cards, entries, warnings = read(path)
    with conn.transaction():
        same = conn.execute(
            "SELECT d.id FROM training_sources t JOIN documents d ON d.id = t.document_id "
            "WHERE t.file_name = %s AND t.sha256 = %s AND d.status = %s", (path.name, digest, status)).fetchone()
        if same:
            doc_id, result = same[0], "UNCHANGED"
        else:
            family = "training:" + path.name
            version = 1 + conn.execute(
                "SELECT coalesce(max(version), 0) FROM documents WHERE family = %s", (family,)).fetchone()[0]
            conn.execute("UPDATE documents SET status = 'superseded' WHERE family = %s", (family,))
            doc_id = conn.execute(
                "INSERT INTO documents (title, source, file_path, language, status, version, family, category, department) "
                "VALUES (%s, 'shared', %s, 'ar', %s, %s, %s, 'Training', 'Training') RETURNING id",
                (title, f"training/{path.name}#v{version}", status, version, family)).fetchone()[0]
            conn.execute("INSERT INTO training_sources VALUES (%s, %s, %s, %s)",
                         (doc_id, path.name, digest, "\n".join(warnings)))
            for card in cards:
                conn.execute("INSERT INTO chunks (document_id, content) VALUES (%s, %s)",
                             (doc_id, f"[{card['locator']}]\n{card['text']}"))
            for e in entries:
                hours = {k: v for k, v in e.items() if k not in META and v}
                conn.execute("INSERT INTO training_entries VALUES (%s, %s, %s, %s, %s, %s)",
                             (doc_id, e["row"], e["week"], e["date"], e["unit"], json.dumps(hours)))
            result = f"STORED version {version}"
        # permissions always follow the latest command, for every version
        for (old,) in conn.execute("SELECT document_id FROM training_sources WHERE file_name = %s",
                                   (path.name,)).fetchall():
            conn.execute("DELETE FROM document_permissions WHERE document_id = %s", (old,))
            for role_id in role_ids:
                conn.execute("INSERT INTO document_permissions VALUES (%s, %s)", (old, role_id))
    return result, warnings


def load(conn, folder, status, roles):
    conn.execute(TABLES)
    role_ids = [r[0] for r in conn.execute("SELECT id FROM roles WHERE name = ANY(%s)", (roles,))]
    if len(role_ids) != len(set(roles)):
        raise SystemExit("Unknown role name")
    failed = 0
    for path in sorted(Path(folder).iterdir()):
        if path.suffix.lower() not in (".xlsx", ".docx") or path.name.startswith("~$"):
            continue
        try:
            result, warnings = store(conn, path, status, role_ids)
        except Exception as error:  # report it and carry on with the other files
            failed += 1
            print("FAILED", path.name, "-", error)
            continue
        print(result, path.name)
        for warning in warnings:
            print("   warning:", warning)
    conn.execute("SELECT place_documents()")
    return failed


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("folder")
    args.add_argument("--status", required=True, choices=["approved", "draft"])
    args.add_argument("--roles", required=True)
    a = args.parse_args()
    with psycopg.connect(host="db", dbname="docofficer", user="postgres",
                         password=os.environ["ADMIN_DB_PASSWORD"], autocommit=True) as conn:
        failed = load(conn, a.folder, a.status, a.roles.split(","))
        print(f"{embed_new_chunks(conn)} new embeddings.")
    raise SystemExit(1 if failed else 0)
