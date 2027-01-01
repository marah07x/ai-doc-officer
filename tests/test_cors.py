"""A browser on the frontend's address may call the API; one on any other may not."""
import importlib

import pytest


@pytest.fixture
def web(db, monkeypatch):
    from fastapi.testclient import TestClient
    import main
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:3000, http://localhost:5173/")
    yield TestClient(importlib.reload(main).app)


def preflight(client, origin):
    return client.options("/documents", headers={
        "Origin": origin, "Access-Control-Request-Method": "PATCH",
        "Access-Control-Request-Headers": "authorization,content-type"})


@pytest.mark.parametrize("origin", ["http://localhost:3000", "http://localhost:5173"])
def test_the_frontend_is_allowed(web, origin):
    reply = preflight(web, origin)
    assert reply.status_code == 200
    assert reply.headers["access-control-allow-origin"] == origin


def test_other_sites_are_not(web):
    assert "access-control-allow-origin" not in preflight(web, "http://example.com").headers
