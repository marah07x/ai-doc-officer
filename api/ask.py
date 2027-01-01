from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

import history
import jana_ai
from access import add_departments
from audit import log
from auth import current_user
from database import get_connection

router = APIRouter()
jana_ai.warm_up()


class Question(BaseModel):
    question: str = Field(max_length=1000)
    conversation_id: int | None = None


@router.post("/ask")
def ask(data: Question, user=Depends(current_user)):
    earlier = []
    with get_connection() as conn:
        if data.conversation_id is not None:
            earlier = history.recent(conn, data.conversation_id, user)  # refuses before asking the AI
        log(conn, user["username"], "ask", data.question)
    reply = jana_ai.answer(data.question, user["id"], earlier)
    conversation_id = data.conversation_id
    if "llm_unavailable" not in reply["warnings"]:
        with get_connection() as conn:
            conversation_id = history.save(conn, user, conversation_id, data.question, reply)
    with get_connection() as conn:
        add_departments(conn, reply["citations"])
    return {**reply, "conversation_id": conversation_id}
