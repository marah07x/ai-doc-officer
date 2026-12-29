from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from audit import log
from auth import current_user
from database import get_connection

router = APIRouter()
MINE = "SELECT document_id FROM document_permissions WHERE role_id = %s"


class Suggestion(BaseModel):
    document_id: int
    suggested_folder: str


class Decision(BaseModel):
    reject: bool = False
    reason: str | None = Field(default=None, max_length=300)
    folder: str | None = None


@router.post("/approvals")
def create(data: Suggestion, user=Depends(current_user)):
    with get_connection() as conn:
        row = conn.execute(
            "INSERT INTO approvals (document_id, suggested_folder, requested_by) "
            "SELECT %s, %s, %s WHERE %s IN (" + MINE + ") RETURNING id",
            (data.document_id, data.suggested_folder, user["username"], data.document_id, user["role_id"]),
        ).fetchone()
        if row:
            log(conn, user["username"], "suggest", row[0])
    if row is None:
        raise HTTPException(404, "Document not found")
    return {"approval_id": row[0], "status": "pending"}


@router.post("/approvals/{approval_id}/decide")
def decide(approval_id: int, data: Decision, user=Depends(current_user)):
    if data.reject and data.folder is not None:
        raise HTTPException(400, "Send reject or folder, not both")
    row = None
    with get_connection() as conn:
        manager = conn.execute(
            "SELECT 1 FROM roles WHERE id = %s AND name = 'manager'", (user["role_id"],)
        ).fetchone()
        if manager is None:
            log(conn, user["username"], "decide_refused", approval_id)
        elif data.reject:
            row = conn.execute(
                "UPDATE approvals SET status = 'rejected', reason = %s, decided_by = %s, decided_at = now() "
                "WHERE id = %s AND status = 'pending' AND document_id IN (" + MINE + ") "
                "RETURNING status, final_folder",
                (data.reason, user["username"], approval_id, user["role_id"]),
            ).fetchone()
            if row:
                log(conn, user["username"], "rejected", approval_id)
        else:
            row = conn.execute(
                "UPDATE approvals SET final_folder = COALESCE(%s, suggested_folder), "
                "status = CASE WHEN %s::text IS NULL THEN 'approved' ELSE 'overridden' END, "
                "decided_by = %s, decided_at = now() "
                "WHERE id = %s AND status = 'pending' AND document_id IN (" + MINE + ") "
                "RETURNING status, final_folder",
                (data.folder, data.folder, user["username"], approval_id, user["role_id"]),
            ).fetchone()
            if row:
                log(conn, user["username"], row[0], approval_id)
    if manager is None:
        raise HTTPException(403, "Only managers can decide")
    if row is None:
        raise HTTPException(404, "No pending approval found")
    return {"status": row[0], "folder": row[1], "write": "simulated, no file changed"}
