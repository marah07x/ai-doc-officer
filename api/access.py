from audit import log
from fastapi import APIRouter, Depends, HTTPException

from auth import current_user
from database import get_connection

router = APIRouter()

# Every query starts from what the user may read
ALLOWED = "SELECT d.id, d.title, d.status FROM readable_documents(%s) d"


@router.get("/documents")
def list_documents(user=Depends(current_user)):
    with get_connection() as conn:
        rows = conn.execute(ALLOWED, (user["id"],)).fetchall()
    return [{"id": r[0], "title": r[1], "status": r[2]} for r in rows]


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
    return {"id": row[0], "title": row[1], "status": row[2]}
