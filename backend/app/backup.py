"""Consistent SQLite snapshots, validation, retention and explicit recovery."""

import hashlib
import hmac
import json
import logging
import msvcrt
import os
import re
import secrets
import shutil
import sqlite3
from contextlib import closing, contextmanager
from dataclasses import asdict, dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from threading import Event, RLock, Thread
from typing import Iterator

from alembic.config import Config
from alembic.script import ScriptDirectory

from app.config import BACKEND_DIR, Settings

logger = logging.getLogger("english_workspace.backup")
_backup_lock = RLock()
_KINDS = {"automatic", "manual", "pre-migration", "pre-restore", "pre-import"}
_ID_PATTERN = re.compile(r"^[a-z-]+-[0-9TZ]+-[0-9a-f]{8}$")


class BackupValidationError(ValueError):
    pass


@dataclass(frozen=True)
class BackupInfo:
    id: str
    kind: str
    created_at: str
    size: int
    revision: str
    sha256: str

    def public(self) -> dict:
        return {key: value for key, value in asdict(self).items() if key != "sha256"}


def _sqlite_readonly(path: Path) -> sqlite3.Connection:
    return sqlite3.connect(f"file:{path.as_posix()}?mode=ro", uri=True)


def _checksum(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _revision(path: Path) -> str:
    try:
        with closing(_sqlite_readonly(path)) as connection:
            if connection.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise BackupValidationError("SQLite integrity check failed")
            if connection.execute("PRAGMA foreign_key_check").fetchone() is not None:
                raise BackupValidationError("SQLite foreign key check failed")
            row = connection.execute("SELECT version_num FROM alembic_version").fetchone()
            if row is None:
                raise BackupValidationError("Missing database revision")
            return row[0]
    except sqlite3.DatabaseError as error:
        raise BackupValidationError("Backup is not a valid SQLite database") from error


def code_revision() -> str:
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    return ScriptDirectory.from_config(config).get_current_head() or ""


@contextmanager
def app_run_lock(settings: Settings) -> Iterator[None]:
    """A Windows file lock held by the server; restore and migration require it free."""
    lock_path = settings.resolved_database_path().with_suffix(".app.lock")
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    with lock_path.open("a+b") as handle:
        if lock_path.stat().st_size == 0:
            handle.write(b"0")
            handle.flush()
        handle.seek(0)
        try:
            msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
        except OSError as error:
            raise RuntimeError("Stop the app before migration or restore") from error
        try:
            yield
        finally:
            handle.seek(0)
            msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)


class BackupManager:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.database = settings.resolved_database_path()
        self.directory = settings.resolved_backup_path()

    def _paths(self, backup_id: str) -> tuple[Path, Path]:
        if not _ID_PATTERN.fullmatch(backup_id):
            raise BackupValidationError("Invalid backup ID")
        return self.directory / f"{backup_id}.sqlite3", self.directory / f"{backup_id}.json"

    def list_backups(self) -> list[BackupInfo]:
        if not self.directory.is_dir():
            return []
        result = []
        for manifest in self.directory.glob("*.json"):
            try:
                data = json.loads(manifest.read_text(encoding="utf-8"))
                info = BackupInfo(**data)
                if manifest.stem == info.id and info.kind in _KINDS and self._paths(info.id)[0].is_file():
                    result.append(info)
            except (ValueError, TypeError, OSError):
                logger.warning("Ignoring invalid backup manifest: %s", manifest.name)
        return sorted(result, key=lambda item: item.created_at, reverse=True)

    def validate_backup(self, backup_id: str) -> BackupInfo:
        file, manifest = self._paths(backup_id)
        if not file.is_file() or not manifest.is_file():
            raise BackupValidationError("Backup file or manifest is missing")
        try:
            info = BackupInfo(**json.loads(manifest.read_text(encoding="utf-8")))
            if info.id != backup_id or info.kind not in _KINDS or file.stat().st_size != info.size:
                raise BackupValidationError("Backup manifest does not match file")
            if not hmac.compare_digest(_checksum(file), info.sha256):
                raise BackupValidationError("Backup checksum mismatch")
            if _revision(file) != info.revision:
                raise BackupValidationError("Backup revision mismatch")
            return info
        except (OSError, TypeError, json.JSONDecodeError) as error:
            raise BackupValidationError("Backup manifest is invalid") from error

    def create_backup(self, kind: str) -> BackupInfo:
        if kind not in _KINDS:
            raise ValueError("Unknown backup kind")
        with _backup_lock:
            if not self.database.is_file():
                raise FileNotFoundError(f"Database is missing: {self.database}")
            self.directory.mkdir(parents=True, exist_ok=True)
            now = datetime.now(timezone.utc)
            backup_id = f"{kind}-{now.strftime('%Y%m%dT%H%M%S%fZ')}-{secrets.token_hex(4)}"
            final_db, final_manifest = self._paths(backup_id)
            staging_db = self.directory / f".{backup_id}.part"
            staging_manifest = self.directory / f".{backup_id}.json.part"
            try:
                with closing(_sqlite_readonly(self.database)) as source, closing(sqlite3.connect(staging_db)) as target:
                    source.backup(target)
                revision = _revision(staging_db)
                info = BackupInfo(backup_id, kind, now.isoformat(), staging_db.stat().st_size, revision, _checksum(staging_db))
                with staging_manifest.open("w", encoding="utf-8") as handle:
                    json.dump(asdict(info), handle, separators=(",", ":"))
                    handle.flush()
                    os.fsync(handle.fileno())
                os.replace(staging_db, final_db)
                os.replace(staging_manifest, final_manifest)
                self.validate_backup(backup_id)
                if kind == "automatic":
                    self._retain_automatic()
                return info
            finally:
                staging_db.unlink(missing_ok=True)
                staging_manifest.unlink(missing_ok=True)

    def _retain_automatic(self) -> None:
        automatic = [item for item in self.list_backups() if item.kind == "automatic"]
        for item in automatic[14:]:
            file, manifest = self._paths(item.id)
            file.unlink(missing_ok=True)
            manifest.unlink(missing_ok=True)

    def automatic_due(self, now: datetime | None = None) -> bool:
        now = now or datetime.now(timezone.utc)
        latest = next((item for item in self.list_backups() if item.kind == "automatic"), None)
        return latest is None or now - datetime.fromisoformat(latest.created_at) >= timedelta(days=1)

    def backup_if_due(self, now: datetime | None = None) -> BackupInfo | None:
        with _backup_lock:
            return self.create_backup("automatic") if self.automatic_due(now) else None

    def restore(self, backup_id: str) -> str:
        with _backup_lock, app_run_lock(self.settings):
            info = self.validate_backup(backup_id)
            if info.revision != code_revision():
                raise BackupValidationError("Backup schema revision differs from application head")
            if self.database.is_file():
                self.create_backup("pre-restore")
            self.database.parent.mkdir(parents=True, exist_ok=True)
            source, _ = self._paths(backup_id)
            staging = self.database.with_name(f".{self.database.name}.{secrets.token_hex(4)}.restore")
            try:
                shutil.copyfile(source, staging)
                if _revision(staging) != info.revision or _checksum(staging) != info.sha256:
                    raise BackupValidationError("Staged restore failed validation")
                if self.database.is_file():
                    with closing(sqlite3.connect(self.database)) as connection:
                        connection.execute("PRAGMA wal_checkpoint(TRUNCATE)")
                os.replace(staging, self.database)
                for suffix in ("-wal", "-shm"):
                    Path(str(self.database) + suffix).unlink(missing_ok=True)
                with closing(sqlite3.connect(self.database)) as connection:
                    connection.execute("UPDATE auth_sessions SET revoked_at=? WHERE revoked_at IS NULL", (datetime.now(timezone.utc).isoformat(),))
                    connection.commit()
                return info.id
            finally:
                staging.unlink(missing_ok=True)


class BackupWorker:
    """A single in-process periodic check, with immediate startup catch-up."""

    def __init__(self, settings: Settings):
        self.manager = BackupManager(settings)
        self.stop_event = Event()
        self.thread = Thread(target=self._loop, daemon=True, name="english-workspace-backup")

    def run_once(self) -> None:
        try:
            info = self.manager.backup_if_due()
            if info:
                logger.info("Automatic backup created: %s", info.id)
        except (OSError, sqlite3.Error, BackupValidationError) as error:
            logger.error("Automatic backup unavailable: %s", error)

    def _loop(self) -> None:
        while not self.stop_event.wait(3600):
            self.run_once()

    def start(self) -> None:
        self.run_once()
        self.thread.start()

    def stop(self) -> None:
        self.stop_event.set()
        self.thread.join(timeout=2)
