"""D2 storage safety, recovery and Admin authorization checks."""

import json
import os
import sqlite3
from contextlib import closing
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from threading import Event, Thread
from time import sleep

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient

from app.backup import BackupManager, BackupValidationError
from app.config import BACKEND_DIR, Settings, get_settings
from app.main import app
from app.storage_cli import migrate_existing


@pytest.fixture
def storage(tmp_path, monkeypatch):
    database = tmp_path / "ssd" / "workspace.sqlite3"
    backup_dir = tmp_path / "hdd" / "backups"
    monkeypatch.setenv("EW_DATABASE_PATH", str(database))
    monkeypatch.setenv("EW_BACKUP_PATH", str(backup_dir))
    monkeypatch.setenv("EW_MEDIA_PATH", str(tmp_path / "hdd" / "media"))
    get_settings.cache_clear()
    command.upgrade(Config(str(BACKEND_DIR / "alembic.ini")), "head")
    settings = get_settings()
    yield settings
    get_settings.cache_clear()


def bootstrap(settings: Settings, password: str = "Strong passphrase 123!"):
    env = {**os.environ, "EW_DATABASE_PATH": str(settings.resolved_database_path())}
    result = subprocess.run(
        [sys.executable, "-m", "app.cli", "create-admin", "--username", "owner", "--password-stdin"],
        cwd=BACKEND_DIR, env=env, input=password + "\n", capture_output=True, text=True,
    )
    assert result.returncode == 0, result.stderr


def test_backup_restore_and_corruption_rejection(storage):
    bootstrap(storage)
    manager = BackupManager(storage)
    manual = manager.create_backup("manual")
    assert manual.kind == "manual"
    assert manager.validate_backup(manual.id).id == manual.id

    database = storage.resolved_database_path()
    with closing(sqlite3.connect(database)) as connection, connection:
        connection.execute("INSERT INTO users(username,password_hash,role,created_at) VALUES(?,?,?,?)", ("later", "test-hash", "learner", datetime.now(timezone.utc).isoformat()))
    assert manager.restore(manual.id) == manual.id
    with closing(sqlite3.connect(database)) as connection:
        assert connection.execute("SELECT COUNT(*) FROM users WHERE username='later'").fetchone()[0] == 0
        assert connection.execute("SELECT COUNT(*) FROM auth_sessions WHERE revoked_at IS NULL").fetchone()[0] == 0
    assert any(item.kind == "pre-restore" for item in manager.list_backups())

    corrupt = manager.create_backup("manual")
    (storage.resolved_backup_path() / f"{corrupt.id}.sqlite3").write_bytes(b"not a database")
    with pytest.raises(BackupValidationError):
        manager.restore(corrupt.id)
    with closing(sqlite3.connect(database)) as connection:
        assert connection.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 1


def test_missing_database_requires_explicit_restore(storage):
    bootstrap(storage)
    manager = BackupManager(storage)
    backup = manager.create_backup("manual")
    database = storage.resolved_database_path()
    database.rename(database.with_suffix(".missing"))
    assert not database.exists()
    with pytest.raises(FileNotFoundError):
        migrate_existing(storage)
    assert not database.exists(), "normal migration must not create a replacement database"
    assert manager.restore(backup.id) == backup.id
    with closing(sqlite3.connect(database)) as connection:
        assert connection.execute("SELECT username FROM users").fetchone()[0] == "owner"
    assert not any(item.kind == "pre-restore" for item in manager.list_backups())


def test_automatic_due_and_retention(storage):
    manager = BackupManager(storage)
    first = manager.backup_if_due()
    assert first is not None and first.kind == "automatic"
    assert manager.backup_if_due() is None
    manual = manager.create_backup("manual")
    safety = manager.create_backup("pre-migration")
    for _ in range(16):
        manager.create_backup("automatic")
    copies = manager.list_backups()
    assert len([item for item in copies if item.kind == "automatic"]) == 14
    assert manual.id in {item.id for item in copies}
    assert safety.id in {item.id for item in copies}
    assert manager.automatic_due(datetime.now(timezone.utc) + timedelta(hours=25))


def test_startup_catchup_and_live_write_snapshot(storage):
    manager = BackupManager(storage)
    with TestClient(app) as client:
        assert client.get("/api/health").status_code == 200
    assert len([item for item in manager.list_backups() if item.kind == "automatic"]) == 1
    with TestClient(app):
        pass
    assert len([item for item in manager.list_backups() if item.kind == "automatic"]) == 1

    first = next(item for item in manager.list_backups() if item.kind == "automatic")
    manifest = storage.resolved_backup_path() / f"{first.id}.json"
    data = json.loads(manifest.read_text(encoding="utf-8"))
    data["created_at"] = (datetime.now(timezone.utc) - timedelta(hours=25)).isoformat()
    manifest.write_text(json.dumps(data), encoding="utf-8")
    with TestClient(app):
        pass
    assert len([item for item in manager.list_backups() if item.kind == "automatic"]) == 2

    started = Event()
    def writer():
        with closing(sqlite3.connect(storage.resolved_database_path(), timeout=5)) as connection:
            connection.execute("PRAGMA journal_mode=WAL")
            for index in range(30):
                connection.execute("INSERT INTO users(username,password_hash,role,created_at) VALUES(?,?,?,?)", (f"user{index:02d}", "test-hash", "learner", datetime.now(timezone.utc).isoformat()))
                connection.commit()
                started.set()
                sleep(0.002)
    thread = Thread(target=writer)
    thread.start()
    assert started.wait(2)
    snapshot = manager.create_backup("manual")
    thread.join(timeout=5)
    assert not thread.is_alive()
    assert manager.validate_backup(snapshot.id).id == snapshot.id
    with closing(sqlite3.connect(storage.resolved_backup_path() / f"{snapshot.id}.sqlite3")) as connection:
        count = connection.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        assert 1 <= count <= 30


def test_admin_api_and_migration_safety(storage, tmp_path, monkeypatch):
    bootstrap(storage)
    admin = TestClient(app)
    learner = TestClient(app)
    csrf = admin.post("/api/auth/login", json={"username": "owner", "password": "Strong passphrase 123!"}).json()["csrf_token"]
    status = admin.get("/api/admin/storage")
    assert status.status_code == 200 and status.json()["database_available"] is True
    assert admin.post("/api/admin/backups").status_code == 403
    created = admin.post("/api/admin/backups", headers={"X-CSRF-Token": csrf})
    assert created.status_code == 201 and created.json()["kind"] == "manual"
    assert admin.get("/api/admin/backups").json()["items"]
    admin.post("/api/admin/users", json={"username": "student", "password": "Learner passphrase 123!"}, headers={"X-CSRF-Token": csrf})
    learner_csrf = learner.post("/api/auth/login", json={"username": "student", "password": "Learner passphrase 123!"}).json()["csrf_token"]
    assert learner.get("/api/admin/backups").status_code == 403
    assert learner.post("/api/admin/backups", headers={"X-CSRF-Token": learner_csrf}).status_code == 403

    old_database = tmp_path / "old.sqlite3"
    monkeypatch.setenv("EW_DATABASE_PATH", str(old_database))
    get_settings.cache_clear()
    command.upgrade(Config(str(BACKEND_DIR / "alembic.ini")), "0001_foundation")
    old_settings = get_settings()
    def fail_backup(_self, _kind):
        raise OSError("backup drive unavailable")
    with monkeypatch.context() as patcher:
        patcher.setattr(BackupManager, "create_backup", fail_backup)
        with pytest.raises(OSError):
            migrate_existing(old_settings)
    with closing(sqlite3.connect(old_database)) as connection:
        assert connection.execute("SELECT version_num FROM alembic_version").fetchone()[0] == "0001_foundation"
    migrate_existing(old_settings)
    with closing(sqlite3.connect(old_database)) as connection:
        assert connection.execute("SELECT version_num FROM alembic_version").fetchone()[0] == "0004_knowledge_package"
    safety = next(item for item in BackupManager(old_settings).list_backups() if item.kind == "pre-migration")
    assert safety.revision == "0001_foundation"
