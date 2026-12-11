"""Approved demo manuscript → validated import → SQLite → authenticated API."""

import json
import os
import subprocess
import sys
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import BACKEND_DIR, get_settings
from app.content_import import import_demo, preview
from app.database import open_existing_database
from app.demo_content import DEFAULT_SOURCE, ContentValidationError, parse_manuscript
from app.main import app
from app.models import ContentItem, ContentLink


@pytest.fixture
def content_settings(tmp_path, monkeypatch):
    monkeypatch.setenv("EW_DATABASE_PATH", str(tmp_path / "ssd" / "content.sqlite3"))
    monkeypatch.setenv("EW_BACKUP_PATH", str(tmp_path / "hdd" / "backups"))
    get_settings.cache_clear()
    command.upgrade(Config(str(BACKEND_DIR / "alembic.ini")), "head")
    yield get_settings()
    get_settings.cache_clear()


def test_manuscript_validation_and_import_idempotency(content_settings, tmp_path):
    package = parse_manuscript()
    assert package.counts() == {"lesson": 4, "example": 9, "vocabulary": 4, "tip": 1, "question": 8}
    assert len(package.links) >= 35
    first = preview(content_settings)
    assert len(first.new) == 26 and not first.unchanged and not first.conflicts
    assert len(import_demo(content_settings).new) == 26
    second = import_demo(content_settings)
    assert len(second.unchanged) == 26 and not second.new and second.new_links == 0

    engine = open_existing_database(content_settings.resolved_database_path())
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(ContentItem)) == 26
        assert db.scalar(select(func.count()).select_from(ContentLink)) == len(package.links)
        assert set(db.scalars(select(ContentItem.status)).all()) == {"demo"}
        row = db.get(ContentItem, "G01-POS")
        assert "danh từ" in json.loads(row.payload_json)["theory"]
    engine.dispose()

    invalid = tmp_path / "invalid.md"
    invalid.write_text(DEFAULT_SOURCE.read_text(encoding="utf-8").replace("**Prerequisite:** G01-POS", "**Prerequisite:** G99-MISSING", 1), encoding="utf-8")
    with pytest.raises(ContentValidationError):
        parse_manuscript(invalid)
    with pytest.raises(ContentValidationError):
        import_demo(content_settings, invalid)
    engine = open_existing_database(content_settings.resolved_database_path())
    with Session(engine) as db:
        row = db.get(ContentItem, "EX-01")
        row.content_hash = "changed"
        db.commit()
    engine.dispose()
    with pytest.raises(ContentValidationError):
        import_demo(content_settings)
    engine = open_existing_database(content_settings.resolved_database_path())
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(ContentItem)) == 26
    engine.dispose()


def test_demo_grammar_api_and_practice(content_settings):
    import_demo(content_settings)
    password = "Strong passphrase 123!"
    environment = {**os.environ, "EW_DATABASE_PATH": str(content_settings.resolved_database_path())}
    created = subprocess.run(
        [sys.executable, "-m", "app.cli", "create-admin", "--username", "demo_owner", "--password-stdin"],
        cwd=BACKEND_DIR, env=environment, input=password + "\n", capture_output=True, text=True,
    )
    assert created.returncode == 0, created.stderr
    client = TestClient(app)
    assert client.get("/api/demo/grammar").status_code == 401
    csrf = client.post("/api/auth/login", json={"username": "demo_owner", "password": password}).json()["csrf_token"]
    library = client.get("/api/demo/grammar")
    assert library.status_code == 200 and len(library.json()["items"]) == 4
    lesson = client.get("/api/demo/grammar/G05-BE")
    assert lesson.status_code == 200
    data = lesson.json()
    assert data["label"] == "Demo Content" and len(data["examples"]) == 3
    assert any("sẵn sàng" in example["vietnamese"] for example in data["examples"])
    assert data["formulas"][0] == {"label": "Khẳng định", "pattern": "S + am/is/are + C", "note_vi": "chọn dạng *be* theo chủ ngữ."}
    assert data["prerequisite"] == {"id": "G02-SENTENCE", "title": "Sentence Foundations / Nền tảng câu"}
    assert data["next"]["id"] == "G06-PRESENT-SIMPLE" and data["tips"][0]["id"] == "TIP-01"
    ready = next(example for example in data["examples"] if example["id"] == "EX-05")["vocabulary"][0]
    assert ready["lemma"] == "ready" and ready["ipa"] == "UK/US /ˈred.i/" and ready["meaning_vi"] == "sẵn sàng"
    assert all("accepted_answers" not in question and "explanation_vi" not in question for question in data["questions"])
    first = client.get("/api/demo/grammar/G01-POS").json()
    assert first["prerequisite"] is None and [option["key"] for option in first["questions"][0]["options"]] == ["A", "B", "C"]
    sentence = client.get("/api/demo/grammar/G02-SENTENCE").json()
    assert "không phải tân ngữ" in sentence["formulas"][2]["note_vi"]
    present = client.get("/api/demo/grammar/G06-PRESENT-SIMPLE").json()
    assert "EX-03" in [example["id"] for example in present["examples"]] and present["next"] is None
    curly = client.post("/api/demo/grammar/G06-PRESENT-SIMPLE/questions/Q-06/check", json={"answer": "Doesn’t"}, headers={"X-CSRF-Token": csrf})
    assert curly.json()["matches_sample_answer"] is True
    url = "/api/demo/grammar/G05-BE/questions/Q-03/check"
    assert client.post(url, json={"answer": "is"}).status_code == 403
    correct = client.post(url, json={"answer": " is "}, headers={"X-CSRF-Token": csrf})
    assert correct.status_code == 200 and correct.json()["matches_sample_answer"] is True
    wrong = client.post(url, json={"answer": "are"}, headers={"X-CSRF-Token": csrf})
    assert wrong.status_code == 200 and wrong.json()["matches_sample_answer"] is False
    assert client.get("/api/demo/grammar/UNKNOWN").status_code == 404
    assert client.post("/api/demo/grammar/G01-POS/questions/Q-03/check", json={"answer": "is"}, headers={"X-CSRF-Token": csrf}).status_code == 404


def test_import_refuses_missing_database(tmp_path):
    from app.config import Settings
    settings = Settings(database_path=tmp_path / "missing.sqlite3", backup_path=tmp_path / "backups")
    with pytest.raises(FileNotFoundError):
        import_demo(settings)
    assert not settings.resolved_database_path().exists()
