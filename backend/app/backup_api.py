"""Protected local storage status and manual backup endpoints."""

import sqlite3

from fastapi import APIRouter, Depends, HTTPException

from app.auth import Identity
from app.auth_api import admin_identity, admin_read_identity
from app.backup import BackupManager, BackupValidationError
from app.config import get_settings

router = APIRouter(prefix="/api/admin")


@router.get("/storage")
def storage_status(_admin: Identity = Depends(admin_read_identity)) -> dict:
    settings = get_settings()
    manager = BackupManager(settings)
    latest = next((item for item in manager.list_backups() if item.kind == "automatic"), None)
    return {
        "database_path": str(settings.resolved_database_path()),
        "media_path": str(settings.resolved_media_path()),
        "backup_path": str(settings.resolved_backup_path()),
        "database_available": settings.resolved_database_path().is_file(),
        "backup_available": settings.resolved_backup_path().is_dir(),
        "automatic_due": manager.automatic_due(),
        "last_automatic": latest.created_at if latest else None,
    }


@router.get("/backups")
def list_backups(_admin: Identity = Depends(admin_read_identity)) -> dict:
    return {"items": [item.public() for item in BackupManager(get_settings()).list_backups()]}


@router.post("/backups", status_code=201)
def manual_backup(_admin: Identity = Depends(admin_identity)) -> dict:
    try:
        return BackupManager(get_settings()).create_backup("manual").public()
    except (OSError, sqlite3.Error, BackupValidationError) as error:
        raise HTTPException(status_code=503, detail="Backup storage unavailable") from error
