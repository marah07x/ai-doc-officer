"""Chat history, pending approvals and original files. Users only reach what they may read now."""
import os
import re
from hashlib import sha256
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from psycopg.types.json import Jsonb

import upload
from access import add_departments
from audit import log
from auth import current_user
from database import get_connection
from permissions import is_reviewer, readable_ids

router = APIRouter()
DATA = Path(os.environ.get("DATA_DIR", "/data"))
NOT_FOUND = "Conversation not found"


def utc(moment):
    return moment.strftime("%Y-%m-%dT%H:%M:%SZ") if moment else None


def visible(reply, allowed):
    """The whole reply is hidden if any document behind it is no longer allowed."""
    used = reply.get("citations", []) + reply.get("other_versions", [])
    ids = [item["document_id"] for item in used] + reply.get("source_ids", [])  # everything the AI read
    return all(i in allowed for i in ids)


def owned(conn, conversation_id, user):
    row = conn.execute("SELECT title FROM conversations WHERE id = %s AND user_id = %s",
                       (conversation_id, user["id"])).fetchone()
    if row is None:
        raise HTTPException(404, NOT_FOUND)
    return row[0]


def recent(conn, conversation_id, user, limit=3):
    """The last turns, oldest first, leaving out any the user may no longer see."""
    owned(conn, conversation_id, user)
    allowed = readable_ids(conn, user["id"])
    rows = conn.execute("SELECT question, reply FROM messages WHERE conversation_id = %s "
                        "ORDER BY id DESC LIMIT %s", (conversation_id, limit)).fetchall()
    return [(q, r["answer"][:500]) for q, r in reversed(rows) if visible(r, allowed)]


def save(conn, user, conversation_id, question, reply):
    if conversation_id is None:
        conversation_id = conn.execute(
            "INSERT INTO conversations (user_id, title) VALUES (%s, %s) RETURNING id",
            (user["id"], question)).fetchone()[0]
    else:
        owned(conn, conversation_id, user)
        conn.execute("UPDATE conversations SET updated_at = now() WHERE id = %s", (conversation_id,))
    conn.execute("INSERT INTO messages (conversation_id, question, reply) VALUES (%s, %s, %s)",
                 (conversation_id, question, Jsonb(reply)))
    return conversation_id


@router.get("/conversations")
def conversations(user=Depends(current_user)):
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT id, title, updated_at AT TIME ZONE 'UTC' FROM conversations WHERE user_id = %s "
            "ORDER BY updated_at DESC LIMIT 50", (user["id"],)).fetchall()
    return [{"id": i, "title": t, "updated_at": utc(at)} for i, t, at in rows]


def fold(text):
    """Arabic search: one form of alef, no vowel marks. Keeps the text searchable in English too."""
    text = re.sub("[\u064B-\u0652\u0670\u0640]", "", text)
    return re.sub("[\u0622\u0623\u0625]", "\u0627", text).lower()


@router.get("/conversations/search")  # must stay above /conversations/{conversation_id}
def search(q: str = "", user=Depends(current_user)):
    wanted = fold(q.strip())
    if not wanted:
        return []
    with get_connection() as conn:
        allowed = readable_ids(conn, user["id"])
        rows = conn.execute(
            "SELECT c.id, c.title, c.updated_at AT TIME ZONE 'UTC', m.question, m.reply "
            "FROM conversations c JOIN messages m ON m.conversation_id = c.id "
            "WHERE c.user_id = %s ORDER BY c.updated_at DESC, c.id, m.id", (user["id"],)).fetchall()
    found = {}
    for i, title, at, question, reply in rows:
        texts = [question] + ([reply["answer"]] if visible(reply, allowed) else [])
        for text in texts:
            plain = " ".join(text.split())
            position = fold(plain).find(wanted)
            if position >= 0 and i not in found:
                start = max(position - 40, 0)
                found[i] = {"id": i, "title": title, "updated_at": utc(at),
                            "snippet": "..." + plain[start:position + len(wanted) + 40] + "..."}
    return list(found.values())[:50]


@router.get("/conversations/{conversation_id}")
def conversation(conversation_id: int, user=Depends(current_user)):
    with get_connection() as conn:
        title = owned(conn, conversation_id, user)
        allowed = readable_ids(conn, user["id"])
        rows = conn.execute(
            "SELECT question, asked_at AT TIME ZONE 'UTC', reply FROM messages "
            "WHERE conversation_id = %s ORDER BY id", (conversation_id,)).fetchall()
        add_departments(conn, [c for _, _, r in rows for c in r.get("citations", [])])
    return {"id": conversation_id, "title": title,
            "messages": [{"question": q, "asked_at": utc(at), "reply": r if visible(r, allowed) else None}
                         for q, at, r in rows]}


@router.delete("/conversations/{conversation_id}")
def delete(conversation_id: int, user=Depends(current_user)):
    with get_connection() as conn:
        owned(conn, conversation_id, user)
        conn.execute("DELETE FROM conversations WHERE id = %s", (conversation_id,))  # messages cascade
        log(conn, user["username"], "conversation_deleted", conversation_id)
    return {"status": "deleted"}


@router.get("/approvals")
def pending_approvals(user=Depends(current_user)):
    with get_connection() as conn:
        if not is_reviewer(conn, user["id"]):
            raise HTTPException(403, "Only managers can see pending approvals")
        rows = conn.execute(
            "SELECT a.id, d.id, d.title, a.suggested_folder, a.requested_by, a.requested_at AT TIME ZONE 'UTC' "
            "FROM approvals a JOIN documents d ON d.id = a.document_id "
            "JOIN readable_documents(%s) mine ON mine.id = d.id "
            "WHERE a.status = 'pending' ORDER BY a.id", (user["id"],)).fetchall()
    return [{"approval_id": a, "document_id": d, "title": t, "folder": f, "status": "pending",
             "requested_by": who, "requested_at": utc(at)} for a, d, t, f, who, at in rows]


@router.get("/approvals/history")
def approval_history(user=Depends(current_user)):
    """The last 50 filing requests on documents the user can read. Employees get only their own."""
    columns = ("approval_id", "document_id", "title", "status", "suggested_folder", "final_folder",
               "requested_by", "requested_at", "decided_by", "decided_at", "reason")
    with get_connection() as conn:
        everyone = is_reviewer(conn, user["id"])
        rows = conn.execute(
            "SELECT a.id, d.id, d.title, a.status, a.suggested_folder, a.final_folder, a.requested_by, "
            "a.requested_at AT TIME ZONE 'UTC', a.decided_by, a.decided_at AT TIME ZONE 'UTC', a.reason "
            "FROM approvals a JOIN documents d ON d.id = a.document_id "
            "JOIN readable_documents(%s) mine ON mine.id = d.id "
            "WHERE %s OR a.requested_by = %s "
            "ORDER BY a.requested_at DESC NULLS LAST, a.id DESC LIMIT 50",
            (user["id"], everyone, user["username"])).fetchall()
    history = [dict(zip(columns, row)) for row in rows]
    for item in history:
        item["requested_at"] = utc(item["requested_at"])
        item["decided_at"] = utc(item["decided_at"])
    return history


def original(conn, document_id):
    """Where the file is. The path always comes from our own records, never from the request."""
    row = conn.execute(
        "SELECT d.file_path, c.file_path, t.file_name, t.sha256 FROM documents d "
        "LEFT JOIN cavt_sources c ON c.document_id = d.id "
        "LEFT JOIN training_sources t ON t.document_id = d.id WHERE d.id = %s", (document_id,)).fetchone()
    stored, cavt, training, digest = row
    path = Path(cavt or (DATA / "training" / training if training else stored)).resolve()
    allowed = (DATA.resolve(), upload.UPLOADS.resolve())
    if not any(path.is_relative_to(f) for f in allowed) or not path.is_file():
        return None
    if training and sha256(path.read_bytes()).hexdigest() != digest:
        return None  # the file on disk is a newer version than this record
    return path


@router.get("/documents/{document_id}/file")
def document_file(document_id: int, user=Depends(current_user)):
    with get_connection() as conn:
        path = None
        if document_id in readable_ids(conn, user["id"]):
            path = original(conn, document_id)
        log(conn, user["username"], "file_opened" if path else "file_refused", document_id)
    if path is None:
        raise HTTPException(404, "Document not found")
    return FileResponse(path, filename=path.name)
