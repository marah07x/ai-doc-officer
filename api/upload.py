"""An admin adds a PDF or Word file."""
import os
import re
import uuid
from pathlib import Path
from typing import Literal

import psycopg
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

import jana_ai
from access import ALLOWED, document
from admin import admin_user
from audit import log
from database import get_connection
from load_cavt import chunks

router = APIRouter()
UPLOADS = Path(os.environ.get("UPLOAD_DIR", "/uploads"))
LIMIT = 20 * 1024 * 1024


def language(text):
    ar = len(re.findall(r"[\u0600-\u06FF]", text))
    share = ar / max(ar + len(re.findall(r"[A-Za-z]", text)), 1)
    return "ar" if share > 0.9 else "en" if share < 0.1 else "mixed"


@router.post("/documents", status_code=201)
def upload_document(
        file: UploadFile = File(), title: str = Form(max_length=300),
        department_id: int | None = Form(None), is_shared: bool = Form(False),
        status: Literal["draft", "approved"] = Form("draft"), user=Depends(admin_user)):
    title = title.strip()
    suffix = Path(file.filename or "").suffix.lower()
    if not title:
        raise HTTPException(422, "A title is needed")
    if suffix not in (".pdf", ".docx"):
        raise HTTPException(415, "Only PDF and Word (.docx) files")
    data = file.file.read(LIMIT + 1)
    if len(data) > LIMIT:
        raise HTTPException(413, "The file is larger than 20 MB")
    # our own name: nothing from the request becomes part of a path
    path = UPLOADS / f"{uuid.uuid4().hex}{suffix}"
    path.write_bytes(data)
    saved = False
    try:
        try:
            pieces = list(chunks(title, path))
        except Exception:
            raise HTTPException(422, "The file could not be read")
        if not pieces:
            raise HTTPException(422, "No text found. Scanned files can't be uploaded here yet")
        pages = [page for page, _ in pieces]
        contents = [content for _, content in pieces]
        vectors = []
        for i in range(0, len(contents), 64):
            vectors += [str(v) for v in jana_ai._embed([f"{title}. {c}" for c in contents[i:i + 64]])]
        try:
            with get_connection() as conn:
                doc = conn.execute(
                    "SELECT add_document(%s, %s, %s, %s, %s, %s, %s, %s::int[], %s::text[], %s::text[])",
                    (user["id"], title, str(path), language(" ".join(contents)), status,
                     department_id, is_shared, pages, contents, vectors)).fetchone()[0]
                log(conn, user["username"], "document_uploaded", doc)
                row = conn.execute(ALLOWED + " WHERE d.id = %s", (user["id"], doc)).fetchone()
        except psycopg.errors.ForeignKeyViolation:
            raise HTTPException(422, "No such department")
        saved = True
        return document(row)
    finally:
        if not saved:
            path.unlink(missing_ok=True)


@router.delete("/documents/{document_id}", status_code=204)
def delete_document(document_id: int, user=Depends(admin_user)):
    try:
        with get_connection() as conn:
            stored = conn.execute("SELECT delete_upload(%s, %s)", (user["id"], document_id)).fetchone()[0]
            if stored:
                log(conn, user["username"], "document_deleted", document_id)
            else:
                exists = conn.execute(ALLOWED + " WHERE d.id = %s", (user["id"], document_id)).fetchone()
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(409, "This document has an approval record and can't be deleted")
    if not stored:
        if exists:
            raise HTTPException(409, "Only uploaded documents can be deleted")
        raise HTTPException(404, "Document not found")
    # after the database has committed, so a failed delete never loses the file
    path = Path(stored)
    if path.parent == UPLOADS:
        path.unlink(missing_ok=True)
