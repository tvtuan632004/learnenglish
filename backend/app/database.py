from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine


def sqlite_url(path: Path) -> str:
    return f"sqlite:///{path.as_posix()}"


def create_database_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    return _with_foreign_keys(create_engine(sqlite_url(path), connect_args={"check_same_thread": False}))


def open_existing_database(path: Path) -> Engine:
    """Engine for an existing database only: never creates the file or its folders."""
    return _with_foreign_keys(create_engine(f"sqlite:///file:{path.as_posix()}?mode=rw&uri=true"))


def _with_foreign_keys(engine: Engine) -> Engine:
    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _record) -> None:
        connection.execute("PRAGMA foreign_keys=ON")

    return engine
