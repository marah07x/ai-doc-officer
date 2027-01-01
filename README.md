# AI Documentation Officer (backend)

## Requirements
Docker with Compose, Git, openssl. Internet is needed for the first build.

## Setup
    sh scripts/setup.sh
API: http://localhost:8000 (interactive page: /docs)
Test users: sami (staff), mona (manager), fadi (finance), huda (hr). Password: DEMO_PASSWORD in .env

## Upgrading an existing database
    sh scripts/backup.sh
    sh scripts/setup.sh
This runs the new files in db/migrations/ once each and shows how many documents each department got.
Then choose an admin: `sh scripts/make_admin.sh <username>`.

## Sharing with everyone
    sh scripts/share.sh on <document id>
    sh scripts/share.sh off <document id>
Sharing covers all versions of a document and stays after reloading the files.

## Frontend address
Browsers may call the API from http://localhost:3000 and http://localhost:5173. For other addresses set
CORS_ORIGINS in .env (comma separated, no spaces), then run `sh scripts/setup.sh`.

## AI key
Create a free key at aistudio.google.com and put it in .env: GEMINI_API_KEY=...
Then run `sh scripts/setup.sh` again. Never put .env in Git.

## Load the practice documents
Unzip cavt_practice_data into data/ (so that data/cavt_practice_data/documents_list.csv exists), then:

    . ./.env
    docker compose run --rm -e ADMIN_DB_PASSWORD="$POSTGRES_PASSWORD" \
      -v "$PWD/data:/data:ro" api python ingest_list.py /data/cavt_practice_data

The first run downloads the AI model (over 2 GB). Do NOT load these documents with ingest.py:
it gives every file in a folder the same permissions, so restricted ones would leak.

## Add other documents (PDF, DOCX)
    . ./.env
    docker compose run --rm -e ADMIN_DB_PASSWORD="$POSTGRES_PASSWORD" \
      -v "$PWD/data:/data:ro" api python ingest.py /data/shared shared manager,staff
Arguments: folder, source (shared or diwan), roles allowed to read.

## Endpoints
POST /login, GET /me, GET /documents, GET /documents/{id}, POST /ask,
GET /pending, GET /follow-up, POST /documents/{id}/suggest-folder, POST /approvals, POST /approvals/{id}/decide
GET and POST /departments, PATCH and DELETE /departments/{id}, GET /users, PATCH /users/{id}, PATCH /documents/{id}, POST /documents, DELETE /documents/{id} for uploaded ones (changes are admin only)

## Security
- After 5 failed logins, that username is blocked for 5 minutes (HTTP 429). Restarting the API clears this.
- Every document query, AI search included, is filtered in the database by the user's role and department.
  A user reads their own department's documents and company-wide ones. Admins read all that aren't retired.
  Without a department a user reads company-wide documents only.
- Assign users with `sh scripts/assign.sh <username> "<department>"`; check with `sh scripts/access_report.sh`.
- The API uses a limited database account.
- Source files are mounted read-only. Writes are simulated.
- Logins, questions, document opens and approval actions are logged.

Database changes and rollback: see docs/database.md.

## Backup
    sh scripts/backup.sh
Saves the database and uploaded files, not data/ or .env. Test the newest backup with `sh scripts/restore_test.sh`.

## Limitations
- Documents added with ingest.py have status "unknown", so /ask does not use them.
- The free Gemini plan allows about 15 questions a minute. Google may use free-plan data, so use made-up documents only.
- OCR tested only on one clean, computer-made Arabic page.
- Word tables are not read. A changed file with the same path is skipped.
- /pending needs "Ref:" and "Reply to:" lines.
- No third connector yet.

## Training documents (Excel plans, skills booklet)
Put the files in data/training, then:

    . ./.env
    docker compose run --rm -e ADMIN_DB_PASSWORD="$POSTGRES_PASSWORD" \
      -v "$PWD/data:/data:ro" api python load_training.py /data/training --status approved --roles manager,staff

## Tests
They use a separate database (docofficer_test) and fake the two AI models.

    . ./.env
    docker compose run --rm --build -e ADMIN_DB_PASSWORD="$POSTGRES_PASSWORD" -e HOME=/tmp \
      -v "$PWD:/work:ro" -w /work api sh -c \
      "pip install --user -q -r requirements-dev.txt && python -m pytest -q -p no:cacheprovider tests"

Library versions are pinned in api/requirements.txt and api/constraints.txt.
