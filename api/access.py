from audit import log
from fastapi import APIRouter, Depends, HTTPException

from auth import current_user
from database import get_connection

router = APIRouter()

# Every query starts from the user's permissions
ALLOWED = (
    "SELECT d.id, d.title, d.status FROM documents d "
    "JOIN document_permissions p ON p.document_id = d.id "
    "WHERE p.role_id = %s"
)


@router.get("/documents")
def list_documents(user=Depends(current_user)):
    with get_connection() as conn:
        rows = conn.execute(ALLOWED, (user["role_id"],)).fetchall()
    return [{"id": r[0], "title": r[1], "status": r[2]} for r in rows]


@router.get("/documents/{document_id}")
def get_document(document_id: int, user=Depends(current_user)):
    with get_connection() as conn:
        row = conn.execute(
            ALLOWED + " AND d.id = %s", (user["role_id"], document_id)
        ).fetchone()
        log(conn, user["username"], "open" if row else "open_refused", document_id)
    if row is None:
        # same answer for "forbidden" and "does not exist"
        raise HTTPException(404, "Document not found")
    return {"id": row[0], "title": row[1], "status": row[2]}
