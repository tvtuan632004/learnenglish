"""AC-01 and D1: real API, migration and local CLI authentication checks."""

import os
import subprocess
import sys
from datetime import datetime, timedelta, timezone

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.config import BACKEND_DIR, get_settings
from app.database import open_existing_database
from app.main import app


@pytest.fixture
def auth_db(tmp_path, monkeypatch):
    path = tmp_path / "accounts.sqlite3"
    monkeypatch.setenv("EW_DATABASE_PATH", str(path))
    get_settings.cache_clear()
    command.upgrade(Config(str(BACKEND_DIR / "alembic.ini")), "head")
    yield path
    get_settings.cache_clear()


def cli(path, action: str, username: str, password: str):
    env = {**os.environ, "EW_DATABASE_PATH": str(path)}
    return subprocess.run(
        [sys.executable, "-m", "app.cli", action, "--username", username, "--password-stdin"],
        cwd=BACKEND_DIR, env=env, input=password + "\n", capture_output=True, text=True,
    )


def login(client: TestClient, username: str, password: str):
    return client.post("/api/auth/login", json={"username": username, "password": password})


def test_cli_bootstrap_login_logout_and_password_storage(auth_db):
    assert cli(auth_db, "create-admin", "owner", "Strong passphrase 123!").returncode == 0
    assert cli(auth_db, "create-admin", "other", "Strong passphrase 123!").returncode != 0

    with TestClient(app) as client:
        bad = login(client, "owner", "wrong password")
        assert bad.status_code == 401
        good = login(client, "owner", "Strong passphrase 123!")
        assert good.status_code == 200
        assert good.json()["user"]["role"] == "admin"
        assert "HttpOnly" in good.headers["set-cookie"]
        assert "SameSite=strict" in good.headers["set-cookie"]
        assert client.get("/api/auth/me").status_code == 200
        assert client.post("/api/auth/logout").status_code == 403
        csrf = good.json()["csrf_token"]
        assert client.post("/api/auth/logout", headers={"X-CSRF-Token": csrf}).status_code == 204
        assert client.get("/api/auth/me").status_code == 401
        assert client.post("/api/auth/register", json={"username": "x"}).status_code == 404

    engine = open_existing_database(auth_db)
    with engine.connect() as connection:
        stored = connection.execute(text("SELECT password_hash FROM users WHERE username='owner'")).scalar_one()
        assert stored.startswith("$argon2id$")
        assert "Strong passphrase 123!" not in stored
        assert connection.execute(text("SELECT COUNT(*) FROM auth_sessions")).scalar_one() == 1
        lifetime = connection.execute(text("SELECT created_at, expires_at FROM auth_sessions")).one()
        assert datetime.fromisoformat(lifetime.expires_at) - datetime.fromisoformat(lifetime.created_at) == timedelta(days=7)
    engine.dispose()


def test_admin_learner_csrf_and_session_revocation(auth_db):
    assert cli(auth_db, "create-admin", "owner", "Strong passphrase 123!").returncode == 0
    first = TestClient(app)
    second = TestClient(app)
    learner = TestClient(app)
    csrf1 = login(first, "owner", "Strong passphrase 123!").json()["csrf_token"]
    csrf2 = login(second, "owner", "Strong passphrase 123!").json()["csrf_token"]
    create = first.post("/api/admin/users", json={"username": "student", "password": "Learner passphrase 123!"}, headers={"X-CSRF-Token": csrf1})
    assert create.status_code == 201
    assert create.json()["role"] == "learner"
    assert first.post("/api/admin/users", json={"username": "nope", "password": "Learner passphrase 123!"}).status_code == 403
    learner_csrf = login(learner, "student", "Learner passphrase 123!").json()["csrf_token"]
    assert learner.post("/api/admin/users", json={"username": "nope", "password": "Learner passphrase 123!"}, headers={"X-CSRF-Token": learner_csrf}).status_code == 403
    assert first.post("/api/auth/logout", headers={"X-CSRF-Token": csrf1}).status_code == 204
    assert second.get("/api/auth/me").status_code == 200
    assert cli(auth_db, "reset-password", "owner", "New strong passphrase 456!").returncode == 0
    assert second.get("/api/auth/me").status_code == 401
    assert login(second, "owner", "Strong passphrase 123!").status_code == 401
    assert login(second, "owner", "New strong passphrase 456!").status_code == 200
    assert csrf2 != csrf1


def test_expiry_and_login_throttling(auth_db):
    assert cli(auth_db, "create-admin", "owner", "Strong passphrase 123!").returncode == 0
    client = TestClient(app)
    assert login(client, "owner", "Strong passphrase 123!").status_code == 200
    engine = open_existing_database(auth_db)
    with engine.begin() as connection:
        connection.execute(text("UPDATE auth_sessions SET expires_at=:expired"), {"expired": datetime.now(timezone.utc) - timedelta(seconds=1)})
    engine.dispose()
    assert client.get("/api/auth/me").status_code == 401
    for _ in range(5):
        assert login(client, "not_a_user", "wrong").status_code == 401
    assert login(client, "not_a_user", "wrong").status_code == 429
