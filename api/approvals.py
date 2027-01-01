from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from audit import log
from auth import current_user
from database import get_connection
from jana_ai import FOLDERS
from permissions import READABLE_IDS as MINE, is_reviewer, pending_approval

router = APIRouter()


def check_folder(folder):
    if folder not in FOLDERS:
        raise HTTPException(400, "Folder is not in the filing guide")


class Suggestion(BaseModel):
    document_id: int
    suggested_folder: str


class Decision(BaseModel):
    reject: bool = False
    reason: str | None = Field(default=None, max_length=300)
    folder: str | None = None


@router.post("/approvals")
def create(data: Suggestion, user=Depends(current_user)):
    check_folder(data.suggested_folder)
    with get_connection() as conn:
        readable = conn.execute("SELECT %s IN (" + MINE + ")", (data.document_id, user["id"])).fetchone()[0]
        if not readable:
            raise HTTPException(404, "Document not found")
        if pending_approval(conn, data.document_id):
            raise HTTPException(409, "This document already has a pending request")
        row = conn.execute(
            "INSERT INTO approvals (document_id, suggested_folder, requested_by) "
            "SELECT %s, %s, %s WHERE %s IN (" + MINE + ") RETURNING id",
            (data.document_id, data.suggested_folder, user["username"], data.document_id, user["id"]),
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
    if data.folder is not None:
        check_folder(data.folder)
    row = None
    with get_connection() as conn:
        reviewer = is_reviewer(conn, user["id"])
        if not reviewer:
            log(conn, user["username"], "decide_refused", approval_id)
        elif data.reject:
            row = conn.execute(
                "UPDATE approvals SET status = 'rejected', reason = %s, decided_by = %s, decided_at = now() "
                "WHERE id = %s AND status = 'pending' AND document_id IN (" + MINE + ") "
                "RETURNING status, final_folder",
                (data.reason, user["username"], approval_id, user["id"]),
            ).fetchone()
            if row:
                log(conn, user["username"], "rejected", approval_id)
        else:
            if data.folder is None:  # requests made before folders were checked
                old = conn.execute(
                    "SELECT suggested_folder FROM approvals WHERE id = %s AND status = 'pending' "
                    "AND document_id IN (" + MINE + ")", (approval_id, user["id"])).fetchone()
                if old:
                    check_folder(old[0])
            row = conn.execute(
                "UPDATE approvals SET final_folder = COALESCE(%s, suggested_folder), "
                "status = CASE WHEN %s::text IS NULL THEN 'approved' ELSE 'overridden' END, "
                "decided_by = %s, decided_at = now() "
                "WHERE id = %s AND status = 'pending' AND document_id IN (" + MINE + ") "
                "RETURNING status, final_folder",
                (data.folder, data.folder, user["username"], approval_id, user["id"]),
            ).fetchone()
            if row:
                log(conn, user["username"], row[0], approval_id)
    if not reviewer:
        raise HTTPException(403, "Only managers can decide")
    if row is None:
        raise HTTPException(404, "No pending approval found")
    return {"status": row[0], "folder": row[1], "write": "simulated, no file changed"}
