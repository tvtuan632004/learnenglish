"""Explicit local database initialization, safe migration, backup and recovery."""

import argparse
import sys

from alembic import command
from alembic.config import Config

from app.backup import BackupManager, app_run_lock, code_revision
from app.config import BACKEND_DIR, Settings, get_settings
from app.database import open_existing_database
from sqlalchemy import text


def _alembic_config() -> Config:
    return Config(str(BACKEND_DIR / "alembic.ini"))


def initialize_new(settings: Settings) -> None:
    path = settings.resolved_database_path()
    if path.exists():
        raise FileExistsError("Configured database already exists; use migrate")
    with app_run_lock(settings):
        path.parent.mkdir(parents=True, exist_ok=True)
        command.upgrade(_alembic_config(), "head")


def migrate_existing(settings: Settings) -> None:
    path = settings.resolved_database_path()
    if not path.is_file():
        raise FileNotFoundError("Configured database is missing; restore it or explicitly initialize a new installation")
    with app_run_lock(settings):
        engine = open_existing_database(path)
        try:
            with engine.connect() as connection:
                row = connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
        finally:
            engine.dispose()
        if row != code_revision():
            BackupManager(settings).create_backup("pre-migration")
            command.upgrade(_alembic_config(), "head")


def main() -> int:
    parser = argparse.ArgumentParser(description="Local English Workspace storage operations")
    sub = parser.add_subparsers(dest="action", required=True)
    for action in ("initialize", "migrate", "backup", "list"):
        sub.add_parser(action)
    restore = sub.add_parser("restore")
    restore.add_argument("--id", required=True, help="Backup ID from list, not a filesystem path")
    args = parser.parse_args()
    settings = get_settings()
    try:
        if args.action == "initialize":
            initialize_new(settings)
            print("New database initialized")
        elif args.action == "migrate":
            migrate_existing(settings)
            print("Database migration current")
        elif args.action == "backup":
            print(BackupManager(settings).create_backup("manual").id)
        elif args.action == "list":
            for item in BackupManager(settings).list_backups():
                print(f"{item.id}\t{item.kind}\t{item.created_at}\t{item.size} bytes")
        else:
            print(f"Restored {BackupManager(settings).restore(args.id)}; all sessions revoked")
        return 0
    except (OSError, ValueError, RuntimeError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
