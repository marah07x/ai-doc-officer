import os
import re
import sys
from pathlib import Path

import psycopg
from docx import Document
from pypdf import PdfReader

from ocr import ocr_page


CONF = {}


def read_pages(path):
    CONF.clear()
    if path.suffix.lower() == ".pdf":
        pages = []
        CONF.clear()
        for n, p in enumerate(PdfReader(path).pages, 1):
            text = p.extract_text() or ""
            if not text.strip():
                text, CONF[n] = ocr_page(path, n)
                note = " LOW, check by hand" if CONF[n] < 60 else ""
                print(f"OCR {path.name} page {n}: confidence {CONF[n]:.0f}{note}")
            pages.append((n, text))
        return pages
    doc = Document(path)  # note: text inside Word tables is not read yet
    return [(None, "\n".join(p.text for p in doc.paragraphs))]


def language(text):
    ar = len(re.findall(r"[\u0600-\u06FF]", text))
    en = len(re.findall(r"[A-Za-z]", text))
    share = ar / max(ar + en, 1)
    return "ar" if share > 0.9 else "en" if share < 0.1 else "mixed"


folder, source, roles = Path(sys.argv[1]), sys.argv[2], sys.argv[3].split(",")

with psycopg.connect(host="db", dbname="docofficer", user="postgres",
                     password=os.environ["ADMIN_DB_PASSWORD"]) as conn:
    found = conn.execute("SELECT id FROM roles WHERE name = ANY(%s)", (roles,)).fetchall()
    if len(found) != len(roles):
        sys.exit("Unknown role name")
    for path in sorted(folder.rglob("*")):
        if path.suffix.lower() not in (".pdf", ".docx"):
            continue
        try:
            pages = [(n, t.replace("\x00", "")) for n, t in read_pages(path)]
        except Exception as error:
            print("FAILED", path.name, error)
            continue
        text = " ".join(t for _, t in pages).strip()
        if not text:
            print("NEEDS OCR", path.name)
            continue
        row = conn.execute(
            "INSERT INTO documents (title, source, file_path, language, status) "
            "VALUES (%s, %s, %s, %s, 'unknown') "
            "ON CONFLICT (file_path) DO NOTHING RETURNING id",
            (path.stem, source, str(path), language(text)),
        ).fetchone()
        if row is None:
            print("SKIPPED (already stored)", path.name)
            continue
        for (role_id,) in found:
            conn.execute("INSERT INTO document_permissions VALUES (%s, %s)", (row[0], role_id))
        for page, content in pages:
            for i in range(0, len(content), 1000):
                piece = content[i:i + 1000].strip()
                if piece:
                    conn.execute(
                        "INSERT INTO chunks (document_id, page, content, ocr_confidence) VALUES (%s, %s, %s, %s)",
                        (row[0], page, piece, CONF.get(page)))
        print("STORED", path.name)
    conn.execute("SELECT place_documents()")
