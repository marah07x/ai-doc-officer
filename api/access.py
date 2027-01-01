from audit import log
import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from admin import admin_user
from auth import current_user
from database import get_connection

router = APIRouter()

# Every query starts from what the user may read
ALLOWED = (
    "SELECT d.id, d.title, d.status, d.company_wide, x.id, x.name, x.name_ar "
    "FROM readable_documents(%s) d LEFT JOIN departments x ON x.id = d.department_id"
)


def document(row):
    id, title, status, shared, department_id, name_en, name_ar = row
    department = {"id": department_id, "name_en": name_en, "name_ar": name_ar} if department_id else None
    return {"id": id, "title": title, "status": status, "department": department, "is_shared": shared}


@router.get("/documents")
def list_documents(q: str = Query("", max_length=200), user=Depends(current_user)):
    with get_connection() as conn:
        rows = conn.execute(
            # strpos, so % and _ in a search are ordinary characters
            ALLOWED + " WHERE strpos(lower(d.title), lower(%s)) > 0 OR %s = '' ORDER BY d.id",
            (user["id"], q.strip(), q.strip())).fetchall()
    return [document(r) for r in rows]


@router.get("/documents/{document_id}")
def get_document(document_id: int, user=Depends(current_user)):
    with get_connection() as conn:
        row = conn.execute(
            ALLOWED + " WHERE d.id = %s", (user["id"], document_id)
        ).fetchone()
        log(conn, user["username"], "open" if row else "open_refused", document_id)
    if row is None:
        # same answer for "forbidden" and "does not exist"
        raise HTTPException(404, "Document not found")
    return document(row)


class DocumentChange(BaseModel):
    department_id: int | None = None  # leave out to keep it; null removes it
    is_shared: bool | None = None


@router.patch("/documents/{document_id}")
def change_document(document_id: int, data: DocumentChange, user=Depends(admin_user)):
    try:
        with get_connection() as conn:
            done = conn.execute(
                "SELECT edit_document(%s, %s, %s, %s, %s)",
                (user["id"], document_id, data.department_id,
                 "department_id" in data.model_fields_set, data.is_shared)).fetchone()[0]
            if done:
                log(conn, user["username"], "document_changed",
                    f"document {document_id} {data.model_dump(exclude_unset=True)}")
                row = conn.execute(ALLOWED + " WHERE d.id = %s", (user["id"], document_id)).fetchone()
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(422, "No such department")
    if not done:
        raise HTTPException(404, "Document not found")
    return document(row)


def add_departments(conn, citations):
    """Each citation gets its document's department as it is now."""
    rows = conn.execute(
        "SELECT d.id, x.id, x.name, x.name_ar FROM documents d JOIN departments x ON x.id = d.department_id "
        "WHERE d.id = ANY(%s)", ([c["document_id"] for c in citations],)).fetchall()
    found = {r[0]: {"id": r[1], "name_en": r[2], "name_ar": r[3]} for r in rows}
    for citation in citations:
        citation["department"] = found.get(citation["document_id"])
