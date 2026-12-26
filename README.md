# AI Documentation Officer (backend)

## Requirements
Docker with Compose, Git, openssl. Internet is needed for the first build.

## Setup
    sh scripts/setup.sh
API: http://localhost:8000 (interactive page: /docs)
Test users: sami (staff), mona (manager). Password: DEMO_PASSWORD in .env

## Add documents (PDF, DOCX)
    . ./.env
    docker compose run --rm -e ADMIN_DB_PASSWORD="$POSTGRES_PASSWORD" \
      -v "$PWD/data:/data:ro" api python ingest.py /data/shared shared manager,staff
Arguments: folder, source (shared or diwan), roles allowed to read.

## Endpoints
POST /login, GET /me, GET /documents, GET /documents/{id}, POST /ask,
GET /pending, POST /approvals, POST /approvals/{id}/decide

## Security
- Document queries are filtered by the user's role in the database query.
- The API uses a limited database account.
- Source files are mounted read-only. Writes are simulated.
- Logins, questions, document opens and approval actions are logged.

## Backup
    sh scripts/backup.sh
Covers the database only, not source files. Restore has not been tested.

## Limitations
- /ask is keyword search; no AI model, cross-language search or version preference yet.
- OCR tested only on one clean, computer-made Arabic page.
- Word tables are not read. A changed file with the same path is skipped.
- Reply linking needs "Ref:" and "Reply to:" lines.
- No filing recommender or third connector yet.
