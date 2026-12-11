# Tasks: 003 Storage, Backup & Restore

## Phase 1: Design and red tests

- [X] T001 Record approved D2 scope, storage contract, safety rules and constitution check in `specs/003-storage-backup/`.
- [X] T002 Write failing backup, retention, recovery, migration and Admin API tests in `backend/tests/test_backup.py`.

## Phase 2: Core storage

- [X] T003 Add configurable backup path and validation in `backend/app/config.py` and `backend/.env.example`.
- [X] T004 Implement consistent SQLite snapshots, manifest, validation and retention in `backend/app/backup.py`.
- [X] T005 Implement explicit init, safe migration, manual backup and restore CLI in `backend/app/storage_cli.py`; update `scripts/setup.ps1` and `scripts/start.ps1`.
- [X] T006 Implement in-process automatic backup/catch-up and protected Admin storage API in `backend/app/main.py` and `backend/app/backup_api.py`.

## Phase 3: UI and verification

- [X] T007 Connect Storage & Backup screen to real Admin API in `frontend/src/` with loading/error/success states.
- [X] T008 Run backend tests, migration/recovery checks, frontend lint/type/build and browser smoke; repair failures.
- [X] T009 Run Analyze, Converge and anti-bloat audit; update `docs/handoff.md` and commit stable checkpoint.
