# Departments in the database

## Relationships
- `departments` (id, name). Names are unique, ignoring case.
- `users.department_id` and `documents.department_id` point to `departments`. Both may be empty.
- `chunks.department_id` is copied from its document by triggers. The embeddings are in `chunks`,
  so the vector data carries the department too.
- A department id that doesn't exist is refused. A department in use can't be deleted.
  Renaming one is safe, because rows point to its id.
- Deleting a user never deletes a department. A user who owns documents can't be deleted.
- `documents.department` (text) is the old label, kept and used to place new documents.

## Existing data
The migrations add tables and columns; they delete no users, documents or chunks.
A document gets a department only from its finance or HR permissions, or its old label.
Otherwise it stays empty and only admins read it, unless it is shared company-wide.

## Running
    sh scripts/backup.sh
    sh scripts/setup.sh
Each migration runs once, in one transaction. Index creation briefly blocks writes,
so on a large live database run it at a quiet time.

## Rolling back
    sh scripts/rollback.sh
Backs up, stops the API and undoes the newest migration. Repeat for earlier ones.
Run all the rollbacks you need before switching to older code, which lacks this script.

- Code from before departments filters by role only, so people will see more documents.
- Undoing 001 loses department assignments, admin flags and sharing settings.

## What the API returns
- `GET /me`: id, username, role_id, role, is_admin, department.
- `GET /documents?q=`: id, title, status, department, is_shared. `q` searches titles.
- `department` is `{id, name_en, name_ar}`, or null.
