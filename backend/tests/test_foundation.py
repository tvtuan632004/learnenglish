from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.config import BACKEND_DIR, get_settings
from app.database import create_database_engine
from app.main import app


def test_sqlite_url_and_directory(tmp_path):
    path = tmp_path / "nested" / "workspace.sqlite3"
    engine = create_database_engine(path)
    try:
        with engine.connect() as connection:
            assert connection.execute(text("SELECT 1")).scalar_one() == 1
        assert path.parent.exists()
    finally:
        engine.dispose()


def test_health_requires_migration_and_demo_is_labeled(tmp_path, monkeypatch):
    database = tmp_path / "data" / "workspace.sqlite3"
    monkeypatch.setenv("EW_DATABASE_PATH", str(database))
    get_settings.cache_clear()
    client = TestClient(app)
    missing = client.get("/api/health")
    assert missing.status_code == 503
    assert missing.json()["database"] == "unavailable"
    assert not database.parent.exists(), "health must not create a missing database"

    engine = create_database_engine(database)
    with engine.connect():
        pass  # creates the empty, unmigrated database file
    engine.dispose()
    pending = client.get("/api/health")
    assert pending.status_code == 503
    assert pending.json() == {"status": "degraded", "database": "connected", "migration": "pending"}

    config = Config(str(BACKEND_DIR / "alembic.ini"))
    command.upgrade(config, "head")
    after = client.get("/api/health")
    assert after.status_code == 200
    assert after.json() == {"status": "ok", "database": "connected", "migration": "current"}
    assert client.get("/api/demo").json()["label"] == "Demo Content"
    get_settings.cache_clear()
