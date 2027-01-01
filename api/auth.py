from audit import log
import os
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

import login_limit
from database import get_connection

router = APIRouter()
bearer = HTTPBearer()
SECRET = os.environ["JWT_SECRET"]


class Login(BaseModel):
    username: str = Field(max_length=50)  # the length of users.username
    password: str


@router.post("/login")
def login(data: Login):
    wait = login_limit.start_attempt(data.username)
    if wait:  # same answer for real and unknown usernames, even with the right password
        with get_connection() as conn:
            log(conn, data.username, "login_blocked")
        raise HTTPException(429, "Too many failed logins. Try again later.",
                            headers={"Retry-After": str(wait)})
    with get_connection() as conn:
        row = conn.execute(
            "SELECT username FROM users "
            "WHERE username = %s AND password_hash = crypt(%s, password_hash)",
            (data.username, data.password),
        ).fetchone()
        log(conn, data.username, "login_ok" if row else "login_failed")
    if row is None:
        raise HTTPException(401, "Wrong username or password")
    login_limit.succeeded(data.username)
    expires = datetime.now(timezone.utc) + timedelta(hours=8)
    token = jwt.encode({"sub": row[0], "exp": expires}, SECRET, algorithm="HS256")
    return {"token": token}


def current_user(creds: HTTPAuthorizationCredentials = Depends(bearer)):
    try:
        payload = jwt.decode(creds.credentials, SECRET, algorithms=["HS256"])
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid or expired token")
    with get_connection() as conn:
        row = conn.execute(
            "SELECT u.id, u.username, u.role_id, d.name, u.is_admin FROM users u "
            "LEFT JOIN departments d ON d.id = u.department_id WHERE u.username = %s",
            (payload["sub"],),
        ).fetchone()
    if row is None:
        raise HTTPException(401, "Unknown user")
    return {"id": row[0], "username": row[1], "role_id": row[2], "department": row[3], "is_admin": row[4]}


@router.get("/me")
def me(user=Depends(current_user)):
    with get_connection() as conn:
        role, department_id, name_en, name_ar = conn.execute(
            "SELECT r.name, d.id, d.name, d.name_ar FROM users u JOIN roles r ON r.id = u.role_id "
            "LEFT JOIN departments d ON d.id = u.department_id WHERE u.id = %s", (user["id"],)).fetchone()
    department = {"id": department_id, "name_en": name_en, "name_ar": name_ar} if department_id else None
    return {**user, "role": role, "department": department}
