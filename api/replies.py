import re

from fastapi import APIRouter, Depends

from auth import current_user
from database import get_connection

router = APIRouter()
REF = re.compile(r"^\s*(?:Ref|الرقم المرجعي)\s*:\s*([A-Za-z0-9/-]+)", re.M)
REPLY = re.compile(r"(?:Reply to|رد[\u064B\u0627]* على)\s*:\s*([A-Za-z0-9/-]+)")


@router.get("/pending")
def pending(user=Depends(current_user)):
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT d.id, d.title, string_agg(c.content, E'\n' ORDER BY c.id) "
            "FROM documents d JOIN chunks c ON c.document_id = d.id "
            "JOIN document_permissions p ON p.document_id = d.id "
            "WHERE p.role_id = %s GROUP BY d.id, d.title",
            (user["role_id"],),
        ).fetchall()
    answered = {ref for _, _, text in rows for ref in REPLY.findall(text)}
    return [
        {"document_id": i, "title": title, "ref": ref}
        for i, title, text in rows
        for ref in REF.findall(text)
        if ref not in answered
    ]
