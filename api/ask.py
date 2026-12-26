from audit import log
import re

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from auth import current_user
from database import get_connection

router = APIRouter()


class Question(BaseModel):
    question: str


@router.post("/ask")
def ask(data: Question, user=Depends(current_user)):
    words = [f"%{w}%" for w in re.findall(r"\w+", data.question) if len(w) > 2]
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT d.id, d.title, d.status, c.page, c.content FROM chunks c "
            "JOIN documents d ON d.id = c.document_id "
            "JOIN document_permissions p ON p.document_id = d.id "
            "WHERE p.role_id = %s AND c.content ILIKE ANY(%s) LIMIT 5",
            (user["role_id"], words),
        ).fetchall()
        log(conn, user["username"], "ask", data.question)
    citations = [
        {"document_id": r[0], "title": r[1], "status": r[2], "page": r[3], "passage": r[4]}
        for r in rows
    ]
    # placeholder: Jana's code will write the answer from these passages
    answer = citations[0]["passage"] if citations else "Not found in the sources."
    return {"answer": answer, "found": bool(citations), "citations": citations}
