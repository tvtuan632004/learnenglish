from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine


def sqlite_url(path: Path) -> str:
    return f"sqlite:///{path.as_posix()}"


def create_database_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    return create_engine(sqlite_url(path), connect_args={"check_same_thread": False})
