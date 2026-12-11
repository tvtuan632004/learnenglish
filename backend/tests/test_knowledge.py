"""Knowledge package v0.2 → validation → needs_review import → admin-only API."""

import json
import os
import sqlite3
import subprocess
import sys
import zipfile
from contextlib import closing

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient

from app.backup import BackupManager
from app.config import BACKEND_DIR, get_settings
from app.content_import import import_demo, import_knowledge, preview_knowledge
from app.demo_content import ROOT, ContentValidationError
from app.knowledge_package import parse_package
from app.main import app

PACKAGE = ROOT / "content" / "packages" / "english_knowledge_v0_2.json"


@pytest.fixture
def settings(tmp_path, monkeypatch):
    monkeypatch.setenv("EW_DATABASE_PATH", str(tmp_path / "ssd" / "kb.sqlite3"))
    monkeypatch.setenv("EW_BACKUP_PATH", str(tmp_path / "hdd" / "backups"))
    get_settings.cache_clear()
    command.upgrade(Config(str(BACKEND_DIR / "alembic.ini")), "head")
    yield get_settings()
    get_settings.cache_clear()


def _rows(settings, sql):
    with closing(sqlite3.connect(settings.resolved_database_path())) as connection:
        return connection.execute(sql).fetchall()


def test_package_validation_keeps_ids_tree_aliases_and_sources():
    package = parse_package(PACKAGE)
    assert package.counts() == {"category": 10, "example": 34, "formula": 106, "question": 13, "source": 2, "topic": 159}
    assert {item.status for item in package.items.values()} == {"needs_review"}
    relations = [link.relation for link in package.links]
    assert relations.count("parent") == 51 and relations.count("source_topic") + relations.count("source_context") == 179
    assert dict(package.aliases) == {"K21": "S02.03", "K22": "S02.04", "K23": "S04", "O01": "S01.05"}
    assert package.items["T13"].payload["title_en"] == "Near Future / Be going to"
    assert package.items["Q013"].payload["accepted_answers"] == ["Near Future / Be going to", "Near Future", "Be going to"]
    assert package.items["T01"].payload["review_notes"][0]["id"] == "V01"


def test_package_rejects_published_status_unknown_category_and_bad_zip_sqlite(tmp_path):
    data = json.loads(PACKAGE.read_text(encoding="utf-8"))
    data["knowledge"][0]["status"] = "published"
    bad = tmp_path / "published.json"
    bad.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    with pytest.raises(ContentValidationError, match="needs_review"):
        parse_package(bad)
    data["knowledge"][0]["status"] = "needs_review"
    data["knowledge"][0]["category"] = "unknown"
    bad.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    with pytest.raises(ContentValidationError, match="taxonomy"):
        parse_package(bad)
    database = tmp_path / "knowledge.sqlite3"
    with closing(sqlite3.connect(database)) as connection:
        connection.execute("CREATE TABLE knowledge(id TEXT PRIMARY KEY)")
    archive = tmp_path / "package.zip"
    with zipfile.ZipFile(archive, "w") as bundle:
        bundle.write(PACKAGE, "knowledge.json")
        bundle.write(database, "knowledge.sqlite3")
    with pytest.raises((ContentValidationError, sqlite3.Error)):
        parse_package(archive)


def test_import_is_backed_up_idempotent_and_keeps_demo_and_accounts(settings):
    import_demo(settings)
    preview = preview_knowledge(settings, PACKAGE)
    assert len(preview.new) == 324 and not preview.conflicts and preview.new_aliases == 4
    assert any(entry.startswith("T01 ") and "G06-PRESENT-SIMPLE" in entry for entry in preview.overlaps)
    first = import_knowledge(settings, PACKAGE)
    assert first.backup_id and first.backup_id.startswith("pre-import-")
    assert BackupManager(settings).validate_backup(first.backup_id).kind == "pre-import"
    second = import_knowledge(settings, PACKAGE)
    assert not second.new and len(second.unchanged) == 324 and second.new_links == 0 and second.backup_id is None
    assert _rows(settings, "SELECT status, COUNT(*) FROM content_items GROUP BY status ORDER BY status") == [("demo", 26), ("needs_review", 324)]
    assert _rows(settings, "SELECT COUNT(*) FROM content_links")[0][0] == 40 + 542
    assert _rows(settings, "SELECT COUNT(*) FROM content_aliases")[0][0] == 4
    assert _rows(settings, "PRAGMA foreign_key_check") == []
    assert _rows(settings, "SELECT name FROM sqlite_master WHERE name = 'ix_content_links_target'")

    data = json.loads(PACKAGE.read_text(encoding="utf-8"))
    data["formulas"][0]["pattern"] = "S + V"
    changed = settings.resolved_database_path().parent / "changed.json"
    changed.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    with pytest.raises(ContentValidationError, match="F001"):
        import_knowledge(settings, changed)
    assert _rows(settings, "SELECT COUNT(*) FROM content_items")[0][0] == 350


def test_migration_downgrade_keeps_demo_content(settings):
    import_demo(settings)
    import_knowledge(settings, PACKAGE)
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    command.downgrade(config, "0003_demo_content")
    assert _rows(settings, "SELECT status, COUNT(*) FROM content_items GROUP BY status") == [("demo", 26)]
    command.upgrade(config, "head")
    assert len(import_knowledge(settings, PACKAGE).new) == 324


def test_knowledge_api_is_admin_only_and_complete(settings):
    import_demo(settings)
    import_knowledge(settings, PACKAGE)
    environment = {**os.environ, "EW_DATABASE_PATH": str(settings.resolved_database_path())}
    result = subprocess.run([sys.executable, "-m", "app.cli", "create-admin", "--username", "kb_admin", "--password-stdin"], cwd=BACKEND_DIR, env=environment, input="Strong passphrase 123!\n", capture_output=True, text=True)
    assert result.returncode == 0, result.stderr
    client = TestClient(app)
    assert client.get("/api/knowledge").status_code == 401
    csrf = client.post("/api/auth/login", json={"username": "kb_admin", "password": "Strong passphrase 123!"}).json()["csrf_token"]
    assert client.post("/api/admin/users", json={"username": "kb_learner", "password": "Learner passphrase 123!"}, headers={"X-CSRF-Token": csrf}).status_code in (200, 201)

    grammar = client.get("/api/knowledge").json()
    assert [group["code"] for group in grammar["groups"]] == ["word_classes", "foundations", "tenses", "comparison", "other_structures", "sentence_structures", "relative_clauses"]
    tips = client.get("/api/knowledge?area=tips").json()
    assert [group["code"] for group in tips["groups"]] == ["learning_methods", "memory_methods", "exercise_types"]
    assert grammar["total"] + tips["total"] == 159
    tenses = next(group for group in grammar["groups"] if group["code"] == "tenses")
    assert tenses["topics"][0] == {"id": "T01", "title_en": "Present Simple", "title_vi": "Hiện tại đơn", "origin": "synthesis", "has_content": True, "formulas": 6, "examples": 1, "exercises": 1, "children": 0, "parent_id": None}

    t01 = client.get("/api/knowledge/T01").json()
    assert t01["status"] == "needs_review" and t01["formulas"][0] == {"id": "F001", "kind": "affirmative", "pattern": "S + V(s/es)"}
    assert t01["examples"][0]["vietnamese"] == "Tôi học tiếng Anh mỗi ngày." and t01["review_notes"][0]["id"] == "V01"
    assert all("accepted_answers" not in question for question in t01["questions"])
    assert {source["relation"] for source in t01["sources"]} == {"source_topic"} and t01["next"]["id"] == "T02"
    s02 = client.get("/api/knowledge/S02").json()
    assert [child["id"] for child in s02["children"]] == ["S02.01", "S02.02", "S02.03", "S02.04", "S02.05"]
    alias = client.get("/api/knowledge/K21").json()
    assert alias["id"] == "S02.03" and alias["resolved_from"] == "K21" and alias["parent"]["id"] == "S02" and "K21" in alias["aliases"]
    assert client.get("/api/knowledge/G05-BE").status_code == 404  # demo lessons stay in their own API

    url = "/api/knowledge/T13/questions/Q013/check"
    assert client.post(url, json={"answer": "be going to"}).status_code == 403
    assert client.post(url, json={"answer": "be going to"}, headers={"X-CSRF-Token": csrf}).json()["matches_sample_answer"] is True
    assert client.post(url, json={"answer": "Future Simple"}, headers={"X-CSRF-Token": csrf}).json()["matches_sample_answer"] is False
    assert client.post("/api/knowledge/T01/questions/Q013/check", json={"answer": "x"}, headers={"X-CSRF-Token": csrf}).status_code == 404

    client.post("/api/auth/logout", headers={"X-CSRF-Token": csrf})
    client.post("/api/auth/login", json={"username": "kb_learner", "password": "Learner passphrase 123!"})
    assert client.get("/api/knowledge").status_code == 403 and client.get("/api/knowledge/T01").status_code == 403
