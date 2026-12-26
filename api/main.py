from fastapi import FastAPI

from auth import router
from database import get_connection

app = FastAPI()               
app.include_router(router)     


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/health/db")
def health_db():
    with get_connection() as conn:
        user = conn.execute("SELECT current_user").fetchone()[0]
    return {"database": "ok", "user": user}