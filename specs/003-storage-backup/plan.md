# Implementation Plan: Storage, Backup & Restore

**Spec**: [spec.md](spec.md) | **Constitution**: v1.0.0

## Technical design

Use the stdlib `sqlite3.Connection.backup` API from a read-only source connection into a temporary destination. Validate `PRAGMA integrity_check`, `PRAGMA foreign_key_check` and Alembic revision, then atomically publish the SQLite file and a SHA-256 JSON manifest under the configured backup root. Backup IDs are generated, not accepted as paths. An in-process lock serializes backup and restore operations.

An application lifespan worker checks for a backup immediately at startup, then periodically while the process runs. It uses no external scheduler. A protected Admin API lists backups, reports storage state and creates manual copies. Local CLI operations handle explicit new-install initialization, safety-first migration, manual backup and restore; restore is performed while the app is stopped. All pending migrations of an existing DB receive a safety copy, covering data-affecting migrations without trying to infer migration semantics.

Restore first validates the chosen backup, then makes a pre-restore safety copy if a live DB exists. It stages a validated replacement on the database volume, atomically replaces the DB, and revokes sessions from the restored database. A missing DB can only be recreated through explicit restore or explicit new-install initialization.

## Constitution check

I/II: stdlib and existing FastAPI monolith only. III: migration, backup, restore and API tests plus browser smoke. V: no silent DB replacement, validated restore and migrations. VIII: Admin role and CSRF on backup APIs. Technology/storage: configurable paths, no fixed drive. No deviation.

## Files

- `backend/app/config.py`, `backup.py`, `backup_api.py`, `storage_cli.py`, `main.py`
- `backend/tests/test_backup.py`, `backend/.env.example`
- `scripts/setup.ps1`, `scripts/start.ps1`, `README.md`
- `frontend/src/` Storage & Backup interface

## Quality gate

Run backend tests, migration tests, frontend lint/type/build, same-process HTTP/browser smoke, Analyze, Converge, retention/bloat audit, then checkpoint commit before 004.
