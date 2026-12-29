import docx

import load_cavt


def table_document(path, rows):
    document = docx.Document()
    document.add_heading("Levels", level=1)
    table = document.add_table(rows=len(rows), cols=2)
    for cells, values in zip(table.rows, rows):
        cells.cells[0].text, cells.cells[1].text = values
    document.save(path)
    return [content for _, content in load_cavt.chunks("Title", path)]


def test_a_table_that_fits_stays_whole(tmp_path):
    rows = [("Level", "Description")] + [(f"Level{i}", "x" * 300) for i in range(4)]
    chunks = table_document(tmp_path / "a.docx", rows)
    assert len(chunks) == 1 and all(f"Level{i}" in chunks[0] for i in range(4))


def test_a_large_table_repeats_its_headings(tmp_path):
    rows = [("Level", "Description")] + [(f"Level{i}", "x" * 400) for i in range(9)]
    chunks = table_document(tmp_path / "b.docx", rows)
    assert len(chunks) > 1 and all("Level | Description" in c for c in chunks)
    assert all(any(f"Level{i} |" in c for c in chunks) for i in range(9))


def test_reloading_keeps_embeddings_of_unchanged_passages(db, tmp_path):
    path = tmp_path / "c.docx"
    table_document(path, [("a", "b"), ("c", "d")])
    entry = {"short_name": "T", "language": "en", "title": "T", "status": "draft",
             "date": "", "department": "D", "version": "0.1"}
    load_cavt.store(db, path, entry)
    db.execute("UPDATE chunks SET embedding = %s::vector", (str([1.0] + [0.0] * 1023),))
    load_cavt.store(db, path, entry)
    assert db.execute("SELECT count(*) - count(embedding) FROM chunks").fetchone()[0] == 0
