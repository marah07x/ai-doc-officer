from fastapi import FastAPI

from auth import router
from database import get_connection

from history import router as history_router

app = FastAPI()
app.include_router(history_router)               
app.include_router(router)     
from replies import router as replies_router
app.include_router(replies_router)
from approvals import router as approvals_router
app.include_router(approvals_router)
from ask import router as ask_router
app.include_router(ask_router)
from use_cases import router as use_cases_router
app.include_router(use_cases_router)
from access import router as access_router
app.include_router(access_router)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/health/db")
def health_db():
    with get_connection() as conn:
        user = conn.execute("SELECT current_user").fetchone()[0]
    return {"database": "ok", "user": user}

from admin import router as admin_router
app.include_router(admin_router)


from upload import router as upload_router
app.include_router(upload_router)
