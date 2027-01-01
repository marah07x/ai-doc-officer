"""Uploading a document through the API."""
import io

import docx
import pytest

import upload
from conftest import add_document, department


@pytest.fixture
def boss(db, login, tmp_path, monkeypatch):
    monkeypatch.setattr(upload, "UPLOADS", tmp_path)
    db.execute("UPDATE users SET is_admin = true WHERE username = 'mona'")
    return login("mona")


def word(text):
    out, doc = io.BytesIO(), docx.Document()
    doc.add_paragraph(text)
    doc.save(out)
    return out.getvalue()


def send(client, headers, name="leave.docx", data=None, **fields):
    return client.post("/documents", headers=headers, data={"title": "Leave rules", **fields},
                       files={"file": (name, data if data is not None else word("Annual leave is 14 days"))})


def test_uploaded_document_follows_the_department_rule(client, boss, login, db, prompts):
    made = send(client, boss, department_id=department(db, "Finance"))
    assert made.status_code == 201, made.text
    assert (made.json()["status"], made.json()["department"]["name_en"]) == ("draft", "Finance")
    path, sami = f"/documents/{made.json()['id']}", login("sami")
    assert client.get(path + "/file", headers=sami).status_code == 404
    db.execute("UPDATE users SET department_id = %s WHERE username = 'sami'", (department(db, "Finance"),))
    assert client.get(path + "/file", headers=sami).status_code == 200
    reply = client.post("/ask", json={"question": "annual leave days"}, headers=sami).json()
    assert reply["citations"][0]["document_id"] == made.json()["id"]
    assert "draft_source" in reply["warnings"]


def test_shared_upload_is_for_everyone(client, boss, login):
    made = send(client, boss, is_shared="true", status="approved").json()
    assert made["is_shared"] is True and made["department"] is None
    assert client.get(f"/documents/{made['id']}", headers=login("sami")).status_code == 200


@pytest.mark.parametrize("kwargs, code", [
    ({"name": "a.exe"}, 415), ({"data": b"not a word file"}, 422), ({"data": word("")}, 422),
    ({"department_id": 999}, 422), ({"title": "  "}, 422), ({"data": b"x" * (upload.LIMIT + 1)}, 413)])
def test_a_refused_upload_leaves_nothing_behind(client, boss, db, tmp_path, kwargs, code):
    assert send(client, boss, **kwargs).status_code == code
    assert db.execute("SELECT count(*) FROM documents").fetchone()[0] == 0
    assert list(tmp_path.iterdir()) == []


def test_only_an_admin_may_upload(client, boss, login):
    assert send(client, login("sami")).status_code == 403


def test_deleting_an_upload_removes_text_and_file(client, boss, login, db, tmp_path):
    doc = send(client, boss, is_shared="true").json()["id"]
    assert client.delete(f"/documents/{doc}", headers=login("sami")).status_code == 403
    assert client.delete(f"/documents/{doc}", headers=boss).status_code == 204
    assert list(tmp_path.iterdir()) == []
    assert db.execute("SELECT count(*) FROM chunks WHERE document_id = %s", (doc,)).fetchone()[0] == 0
    assert client.delete(f"/documents/{doc}", headers=boss).status_code == 404


def test_loaded_and_approved_for_filing_documents_are_kept(client, boss, db, tmp_path):
    loaded = add_document(db, "Loaded", ["staff"], "text")
    assert client.delete(f"/documents/{loaded}", headers=boss).status_code == 409
    doc = send(client, boss).json()["id"]
    db.execute("INSERT INTO approvals (document_id, suggested_folder) VALUES (%s, 'x')", (doc,))
    assert client.delete(f"/documents/{doc}", headers=boss).status_code == 409
    assert len(list(tmp_path.iterdir())) == 1
