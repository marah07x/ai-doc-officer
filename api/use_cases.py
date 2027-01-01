from fastapi import APIRouter, Depends, HTTPException

import jana_ai
from audit import log
from auth import current_user
from database import get_connection
from permissions import pending_approval

router = APIRouter()


def already_pending(approval_id):
    return {"suggestion": None, "approval_id": approval_id, "status": "pending", "warnings": ["already_pending"]}


@router.post("/documents/{document_id}/suggest-folder")
def suggest(document_id: int, user=Depends(current_user)):
    """Use case 3. Suggests a folder and creates a pending approval. A manager decides with
    POST /approvals/{id}/decide. No file is moved."""
    with get_connection() as conn:
        row = conn.execute(
            "SELECT d.title, (SELECT string_agg(c.content, ' ' ORDER BY c.id) FROM chunks c WHERE c.document_id = d.id) "
            "FROM readable_documents(%s) d WHERE d.id = %s", (user["id"], document_id)).fetchone()
    if row is None:
        raise HTTPException(404, "Document not found")
    with get_connection() as conn:
        waiting = pending_approval(conn, document_id)
    if waiting:  # no need to ask the AI again
        return already_pending(waiting)
    suggestion, problem = jana_ai.suggest_folder(f"{row[0]}\n{row[1] or ''}")
    if problem:
        return {"suggestion": None, "approval_id": None, "warnings": [problem]}
    with get_connection() as conn:
        waiting = pending_approval(conn, document_id)  # someone may have asked while the AI was thinking
        if waiting:
            return already_pending(waiting)
        approval = conn.execute(
            "INSERT INTO approvals (document_id, suggested_folder, requested_by) VALUES (%s, %s, %s) RETURNING id",
            (document_id, suggestion["folder"], user["username"])).fetchone()
        log(conn, user["username"], "suggest", approval[0])
    return {"suggestion": suggestion, "approval_id": approval[0], "status": "pending", "warnings": []}


@router.get("/follow-up")
def follow_up(user=Depends(current_user)):
    """Use case 4. Letters that still need a reply, and letters a person should check."""
    with get_connection() as conn:
        log(conn, user["username"], "follow_up")
    return jana_ai.check_letters(user["id"])
