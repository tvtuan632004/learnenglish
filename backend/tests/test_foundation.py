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
    before = client.get("/api/health")
    assert before.status_code == 503
    assert before.json()["migration"] == "pending"

    config = Config(str(BACKEND_DIR / "alembic.ini"))
    command.upgrade(config, "head")
    after = client.get("/api/health")
    assert after.status_code == 200
    assert after.json() == {"status": "ok", "database": "connected", "migration": "current"}
    assert client.get("/api/demo").json()["label"] == "Demo Content"
    get_settings.cache_clear()
