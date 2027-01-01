"""Departments, and which one each user is in. Only an admin changes anything."""
from typing import Annotated

import psycopg
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, StringConstraints

from audit import log
from auth import current_user
from database import get_connection

router = APIRouter()

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class NewDepartment(BaseModel):
    name_en: Name
    name_ar: Name | None = None


class DepartmentChange(BaseModel):
    name_en: Name | None = None
    name_ar: Name | None = None


class UserChange(BaseModel):
    department_id: int | None  # must be sent; null takes the user out of their department


def admin_user(user=Depends(current_user)):
    if not user["is_admin"]:
        raise HTTPException(403, "Admins only")
    return user


def department(id, name_en, name_ar):
    return {"id": id, "name_en": name_en, "name_ar": name_ar} if id else None


@router.get("/departments")
def list_departments(user=Depends(current_user)):
    with get_connection() as conn:
        rows = conn.execute("SELECT id, name, name_ar FROM departments ORDER BY name").fetchall()
    return [department(*r) for r in rows]


@router.post("/departments", status_code=201)
def create_department(data: NewDepartment, user=Depends(admin_user)):
    try:
        with get_connection() as conn:
            row = conn.execute(
                "INSERT INTO departments (name, name_ar) VALUES (%s, %s) RETURNING id, name, name_ar",
                (data.name_en, data.name_ar)).fetchone()
            log(conn, user["username"], "department_created", row[0])
    except psycopg.errors.UniqueViolation:
        raise HTTPException(409, "A department with this name already exists")
    return department(*row)


@router.patch("/departments/{department_id}")
def change_department(department_id: int, data: DepartmentChange, user=Depends(admin_user)):
    try:
        with get_connection() as conn:
            row = conn.execute(
                "UPDATE departments SET name = coalesce(%s, name), name_ar = coalesce(%s, name_ar) "
                "WHERE id = %s RETURNING id, name, name_ar",
                (data.name_en, data.name_ar, department_id)).fetchone()
            if row:
                log(conn, user["username"], "department_changed", department_id)
    except psycopg.errors.UniqueViolation:
        raise HTTPException(409, "A department with this name already exists")
    if row is None:
        raise HTTPException(404, "Department not found")
    return department(*row)


@router.delete("/departments/{department_id}", status_code=204)
def delete_department(department_id: int, user=Depends(admin_user)):
    try:
        with get_connection() as conn:
            row = conn.execute("DELETE FROM departments WHERE id = %s RETURNING id",
                               (department_id,)).fetchone()
            if row:
                log(conn, user["username"], "department_deleted", department_id)
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(409, "This department still has employees or documents")
    if row is None:
        raise HTTPException(404, "Department not found")


USERS = (
    "SELECT u.id, u.username, r.name, d.id, d.name, d.name_ar FROM users u "
    "JOIN roles r ON r.id = u.role_id LEFT JOIN departments d ON d.id = u.department_id "
)


def account(row):
    return {"id": row[0], "username": row[1], "role": row[2], "department": department(*row[3:])}


@router.get("/users")
def list_users(user=Depends(admin_user)):
    with get_connection() as conn:
        rows = conn.execute(USERS + "ORDER BY u.username").fetchall()
    return [account(r) for r in rows]


@router.patch("/users/{user_id}")
def change_user(user_id: int, data: UserChange, user=Depends(admin_user)):
    try:
        with get_connection() as conn:
            found = conn.execute("UPDATE users SET department_id = %s WHERE id = %s RETURNING id",
                                 (data.department_id, user_id)).fetchone()
            if found:
                log(conn, user["username"], "user_department_changed",
                    f"user {user_id} department {data.department_id}")
                row = conn.execute(USERS + "WHERE u.id = %s", (user_id,)).fetchone()
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(422, "No such department")
    if not found:
        raise HTTPException(404, "User not found")
    return account(row)
