"""Loads the practice documents together with their list (title, status, version, who may see them).

    python ingest_list.py /data

/data must hold documents_list.csv, the documents folder and the to_file folder.
Safe to run again: it updates documents that are already stored.
"""
import csv
import os
import re
import sys
import unicodedata
from pathlib import Path

import psycopg
from pypdf import PdfReader

from jana_ai import embed_new_chunks
from ocr import ocr_page

# Who may see a document. The "access" word in the list -> role names in the database.
ROLES = {"all": ["staff", "manager", "finance", "hr"], "finance": ["finance"], "hr": ["hr"], "management": ["manager"]}


def arabic_letters(text):
    return len(re.findall(r"[\u0600-\u06FF]", text))


def read_pages(path, language, scanned):
    for number, page in enumerate(PdfReader(path).pages, 1):
        text = unicodedata.normalize("NFKC", page.extract_text() or "").replace("\x00", "")
        confidence = None
        # PDF text in Arabic often has mixed-up word order. In our test OCR read it better.
        if language == "ar" or not text.strip():
            ocr_text, ocr_confidence = ocr_page(path, number)
            if not text.strip() or arabic_letters(ocr_text) >= 0.95 * arabic_letters(text):
                text, confidence = ocr_text, ocr_confidence
            else:
                print(f"OCR lost text in {path.name} page {number}: keeping both")
                text, confidence = ocr_text + "\n" + text, ocr_confidence
        if scanned:
            print(f"SCAN {path.name}: confidence {confidence or 0:.0f}{' LOW, check by hand' if (confidence or 0) < 60 else ''}")
        yield number, re.sub("[\u200e\u200f\u202a-\u202e\u2066-\u2069]", "", text), confidence


def store(conn, folder, d):
    path = folder / d["file"]
    row = conn.execute(
        "INSERT INTO documents (title, source, file_path, language, status, version, doc_date, department, category, "
        "family, ref, reply_to, direction) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) "
        "ON CONFLICT (file_path) DO UPDATE SET title = EXCLUDED.title, source = EXCLUDED.source, "
        "language = EXCLUDED.language, status = EXCLUDED.status, version = EXCLUDED.version, "
        "doc_date = EXCLUDED.doc_date, department = EXCLUDED.department, category = EXCLUDED.category, "
        "family = EXCLUDED.family, ref = EXCLUDED.ref, reply_to = EXCLUDED.reply_to, direction = EXCLUDED.direction "
        "RETURNING id",
        (d["title"], "diwan" if d["source"] == "DIWAN" else "shared", str(path), d["language"], d["status"],
         int(d["version"]), d["date"] or None, d["department"] or None, d["category"] or None, d["family"] or None,
         d["ref"] or None, d["reply_to"] or None, d["direction"] or None)).fetchone()
    # Start again with permissions and text, so an old, wider permission can't stay behind
    conn.execute("DELETE FROM document_permissions WHERE document_id = %s", (row[0],))
    conn.execute("DELETE FROM chunks WHERE document_id = %s", (row[0],))
    conn.execute("INSERT INTO document_permissions SELECT %s, id FROM roles WHERE name = ANY(%s)", (row[0], ROLES[d["access"]]))
    for page, text, confidence in read_pages(path, d["language"], d["scanned"] == "yes"):
        for i in range(0, len(text), 1000):
            piece = text[i:i + 1000].strip()
            if piece:
                conn.execute("INSERT INTO chunks (document_id, page, content, ocr_confidence) VALUES (%s, %s, %s, %s)",
                             (row[0], page, piece, confidence))


def retire_removed(conn, folder, documents):
    """A file taken off the list stops being searchable. Its record stays for the history."""
    listed = [str(folder / d["file"]) for d in documents]
    gone = conn.execute(
        "SELECT id, title FROM documents WHERE starts_with(file_path, %s) AND NOT (file_path = ANY(%s)) "
        "AND id IN (SELECT document_id FROM document_permissions)",
        (str(folder / "documents") + "/", listed)).fetchall()
    for doc_id, title in gone:
        conn.execute("DELETE FROM chunks WHERE document_id = %s", (doc_id,))
        conn.execute("DELETE FROM document_permissions WHERE document_id = %s", (doc_id,))
        conn.execute("UPDATE documents SET status = 'superseded' WHERE id = %s", (doc_id,))
        print("REMOVED", title)


def main(folder):
    with open(folder / "documents_list.csv", encoding="utf-8-sig") as f:
        documents = list(csv.DictReader(f))
    # New documents that still need a folder (use case 3). Status "unknown" keeps them out of answers.
    for path in sorted((folder / "to_file").glob("*.pdf")):
        documents.append(dict(title=path.stem, source="to_file", file=f"to_file/{path.name}", scanned="no",
                              language="ar" if path.stem.endswith("_ar") else "en", status="unknown", version="1",
                              date="", department="", category="", family="", ref="", reply_to="", direction="", access="all"))
    with psycopg.connect(host="db", dbname="docofficer", user="postgres", password=os.environ["ADMIN_DB_PASSWORD"]) as conn:
        for d in documents:
            store(conn, folder, d)
        retire_removed(conn, folder, documents)
        conn.execute("SELECT place_documents()")
        conn.commit()
        print(f"Stored {len(documents)} documents. Now making the embeddings...")
        print(f"Done. {embed_new_chunks(conn)} new embeddings.")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
