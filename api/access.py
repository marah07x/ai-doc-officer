from audit import log
from fastapi import APIRouter, Depends, HTTPException, Query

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
