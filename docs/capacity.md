# Capacity sheet (measured on a development laptop)

- Laptop CPU: TO FILL. RAM: TO FILL. GPU: not used by this backend.
- Docker memory limit: 7.6 GiB
- Memory after load test: API 45 MiB, database 22 MiB
- Components: Python 3.12, FastAPI, PostgreSQL 17 with pgvector, Tesseract (ara, eng), Poppler
- AI models and external APIs: none in the backend yet
- Load test: 3 users, 120 requests, 0 errors, p50 38 ms, p95 46 ms
  (keyword search, very small test dataset)
- Database size: 8302 kB for 7 documents
