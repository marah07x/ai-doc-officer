#!/bin/sh
# Start the project and ask one question, so the demo starts warm
set -e
cd "$(dirname "$0")/.."
. ./.env
docker compose up -d
until curl -sf http://localhost:8000/health > /dev/null; do sleep 3; done
T=$(curl -s -X POST http://localhost:8000/login -H "Content-Type: application/json" -d "{\"username\":\"sami\",\"password\":\"$DEMO_PASSWORD\"}" | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")
curl -s -X POST http://localhost:8000/ask -H "Authorization: Bearer $T" -H "Content-Type: application/json" -d '{"question":"What was agreed with Partner X?"}' | python3 -c "import sys,json; r=json.load(sys.stdin); print('READY' if r['found'] else 'CHECK: ' + r['answer'])"
