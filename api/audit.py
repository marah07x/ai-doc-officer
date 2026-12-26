def log(conn, username, action, detail=""):
    conn.execute(
        "INSERT INTO audit_log (username, action, detail) VALUES (%s, %s, %s)",
        (username, action, str(detail)[:500]),
    )
