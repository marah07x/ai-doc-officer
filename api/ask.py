from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

import jana_ai
from audit import log
from auth import current_user
from database import get_connection

router = APIRouter()
jana_ai.warm_up()


class Question(BaseModel):
    question: str = Field(max_length=1000)


@router.post("/ask")
def ask(data: Question, user=Depends(current_user)):
    with get_connection() as conn:
        log(conn, user["username"], "ask", data.question)
    return jana_ai.answer(data.question, user["role_id"])
