"""What a user may reach. The rule is may_read() in db/migrations/004_enforce_departments.sql.

Queries read from readable_documents(user id) instead of the documents table.
"""

READABLE_IDS = "SELECT id FROM readable_documents(%s)"


def readable_ids(conn, user_id):
    return {r[0] for r in conn.execute(READABLE_IDS, (user_id,))}


def is_reviewer(conn, user_id):
    """Managers and admins decide on filing suggestions, for documents they can read."""
    return conn.execute(
        "SELECT 1 FROM users u JOIN roles r ON r.id = u.role_id "
        "WHERE u.id = %s AND (u.is_admin OR r.name = 'manager')", (user_id,)).fetchone() is not None


def pending_approval(conn, document_id):
    """The id of the document's pending filing request, or None. Locks the document until the
    transaction ends, so two requests at the same moment can't both create one."""
    conn.execute("SELECT pg_advisory_xact_lock(1, %s)", (document_id,))
    row = conn.execute("SELECT id FROM approvals WHERE document_id = %s AND status = 'pending' ORDER BY id LIMIT 1",
                       (document_id,)).fetchone()
    return row[0] if row else None
