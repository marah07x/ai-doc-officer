"""Load the 18 CAVT files (Word and PDF), described by cavt_files.csv.

    python load_cavt.py /data/cavt
"""
import csv
import os
import re
import sys
import unicodedata
from pathlib import Path

import docx
import psycopg
from docx.table import Table
from pypdf import PdfReader

from jana_ai import embed_new_chunks

ALL_ROLES = ["staff", "manager", "finance", "hr"]
LIMIT = 1000
TABLE_LIMIT = 2000  # a table that fits is kept whole, so no row is read without the others


def clean(text):
    text = unicodedata.normalize("NFKC", text).replace("\x00", "")
    return " ".join(re.sub("[\u200e\u200f\u202a-\u202e\u2066-\u2069]", "", text).split())


def docx_sections(path):
    """(page, heading, lines) in reading order, tables included."""
    heading, lines = "", []
    for block in docx.Document(path).iter_inner_content():
        if isinstance(block, Table):
            rows = []
            for row in block.rows:
                cells = dict.fromkeys(clean(c.text) for c in row.cells)  # merged cells repeat
                if any(cells):
                    rows.append(" | ".join(c for c in cells if c))
            if rows:
                lines.append(tuple(rows))  # a tuple marks a table
            continue
        text = clean(block.text)
        if not text:
            continue
        if block.style.name.startswith(("Heading", "Title")) or re.match(r"\d{1,2}(\.\d{1,2})?[.)]?\s\D.{0,80}$", text):
            if lines:
                yield None, heading, lines
            heading, lines = text, []
        else:
            lines.append(text)
    if heading or lines:
        yield None, heading, lines


def pdf_sections(path):
    for number, page in enumerate(PdfReader(path).pages, 1):
        lines = [clean(x) for x in (page.extract_text() or "").splitlines()]
        yield number, f"page {number}", [x for x in lines if x]


def chunks(title, path):
    """Each chunk starts with the document title and section, so it makes sense on its own."""
    sections = pdf_sections(path) if path.suffix.lower() == ".pdf" else docx_sections(path)
    for page, heading, lines in sections:
        head, piece = f"{title} | {heading}", ""
        room = LIMIT - len(head) - 1
        for line in lines:
            if isinstance(line, tuple):
                whole = "\n".join(line)
                if len(whole) > TABLE_LIMIT:  # too big: split by rows and repeat the column headings
                    part = line[0]
                    for row in line[1:]:
                        if len(part) + len(row) + 1 > room and part != line[0]:
                            yield page, f"{head}\n{part}"
                            part = line[0]
                        part = f"{part}\n{row}"
                    whole = part
                if piece and len(piece) + len(whole) + 1 > room:
                    yield page, f"{head}\n{piece}"
                    piece = ""
                piece = f"{piece}\n{whole}" if piece else whole
                continue
            while line:
                if piece and len(piece) + len(line) + 1 > room:
                    yield page, f"{head}\n{piece}"
                    piece = ""
                part, line = line[:room], line[room:]
                piece = f"{piece}\n{part}" if piece else part
        if piece:
            yield page, f"{head}\n{piece}"


def store(conn, path, d):
    key = f"cavt/{d['short_name']}/{d['language']}"
    doc_id = conn.execute(
        "INSERT INTO documents (title, source, file_path, language, status, doc_date, department, family, version_label) "
        "VALUES (%s, 'shared', %s, %s, %s, %s, %s, %s, %s) "
        "ON CONFLICT (file_path) DO UPDATE SET title = EXCLUDED.title, status = EXCLUDED.status, "
        "doc_date = EXCLUDED.doc_date, department = EXCLUDED.department, version_label = EXCLUDED.version_label "
        "RETURNING id",
        (d["title"], key, d["language"], d["status"], d["date"] or None, d["department"],
         "cavt:" + key, d["version"] or None)).fetchone()[0]
    conn.execute("INSERT INTO cavt_sources VALUES (%s, %s) ON CONFLICT (document_id) "
                 "DO UPDATE SET file_path = EXCLUDED.file_path", (doc_id, str(path)))
    conn.execute("DELETE FROM document_permissions WHERE document_id = %s", (doc_id,))
    # unchanged passages keep their embedding, so loading again is quick
    saved = dict(conn.execute("SELECT content, embedding::text FROM chunks "
                              "WHERE document_id = %s AND embedding IS NOT NULL", (doc_id,)).fetchall())
    conn.execute("DELETE FROM chunks WHERE document_id = %s", (doc_id,))
    conn.execute("INSERT INTO document_permissions SELECT %s, id FROM roles WHERE name = ANY(%s)",
                 (doc_id, ALL_ROLES))
    count = 0
    for page, content in chunks(d["title"], path):
        conn.execute("INSERT INTO chunks (document_id, page, content, embedding) VALUES (%s, %s, %s, %s::vector)",
                     (doc_id, page, content, saved.get(content)))
        count += 1
    if not count:
        raise ValueError(f"no text found in {path.name}")
    return count


def load(conn, folder):
    manifest = Path(__file__).parent / "cavt_files.csv"
    with open(manifest, encoding="utf-8-sig") as f:
        listed = list(csv.DictReader(f))
    found = {unicodedata.normalize("NFC", p.name): p for p in Path(folder).rglob("*") if p.is_file()}
    missing = [d["file"] for d in listed if unicodedata.normalize("NFC", d["file"]) not in found]
    if missing:
        raise SystemExit("Nothing loaded. Missing files:\n" + "\n".join(missing))
    with conn.transaction():
        conn.execute("ALTER TABLE documents ADD COLUMN IF NOT EXISTS version_label TEXT")
        # where the original file is, for opening it later
        conn.execute("CREATE TABLE IF NOT EXISTS cavt_sources (document_id INT PRIMARY KEY "
                     "REFERENCES documents(id) ON DELETE CASCADE, file_path TEXT NOT NULL)")
        for d in listed:
            count = store(conn, found[unicodedata.normalize("NFC", d["file"])], d)
            print(f"{d['status']:8} {count:4} chunks  {d['short_name']} ({d['language']})")
        conn.execute("SELECT place_documents()")
    print(f"Loaded {len(listed)} files.")


if __name__ == "__main__":
    with psycopg.connect(host="db", dbname="docofficer", user="postgres",
                         password=os.environ["ADMIN_DB_PASSWORD"], autocommit=True) as conn:
        load(conn, sys.argv[1])
        print(f"{embed_new_chunks(conn)} new embeddings.")
