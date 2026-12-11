# Feature Specification: Storage, Backup & Restore

**Feature**: 003 | **Created**: 2026-12-11 | **Status**: D2 approved by Product Owner

## User stories

### US1 — Configure local storage (P1)

The operator sets SSD database and HDD media/backup paths in `backend/.env`; the app reports missing paths instead of creating a replacement database.

**Acceptance**: startup rejects a missing configured database; explicit new-install initialization is separate from normal start; an unavailable backup path is visible to Admin.

### US2 — Preserve the database (P1)

The app makes one automatic, consistent SQLite backup every 24 hours while running, and catches up on startup if due. Admin can make a manual backup. Each backup has a checksum and passes SQLite integrity validation. The latest 14 automatic copies are retained; manual and safety copies are not automatically removed.

**Acceptance**: live writes can occur during backup without corrupting the backup; startup catches a missed backup; retention leaves 14 automatic copies and all manual copies.

### US3 — Migrate and recover safely (P1)

Before every pending migration of an existing database, a validated pre-migration backup is required. A local restore command validates the selected backup, creates a pre-restore backup when a live database exists, and restores the database only after the app is stopped. An explicit restore can recover a missing database; there is no pre-restore source to back up in that case.

**Acceptance**: invalid checksum/integrity blocks restore without changing the live database; pre-restore copy exists on successful restore; missing backup target blocks migration; an explicit restore recovers a missing DB; normal startup never creates it.

## Requirements

- **FR-001**: Database, media and backup paths MUST be environment-configurable without hardcoded drive letters. Default paths are local development defaults, not claims about SSD/HDD media type.
- **FR-002**: Backup MUST use SQLite's online backup API, a temporary file, integrity check and SHA-256 manifest before publication.
- **FR-003**: Automatic backup MUST run when due at startup and while the app runs; due means 24 hours since the last automatic backup. Retain the newest 14 automatic copies only.
- **FR-004**: Admin MUST be able to list and create manual backups through protected API. Manual and safety backups MUST not be removed by automatic retention.
- **FR-005**: A pending migration of an existing DB MUST be preceded by a validated safety backup; failed safety backup MUST stop migration. Explicit new-install initialization is the only route that creates an empty DB.
- **FR-006**: Local restore MUST validate manifest checksum, SQLite integrity and schema revision before changing the live DB; it MUST create a safety backup if a live DB exists. Restore MUST revoke restored sessions.
- **FR-007**: Normal start and health MUST report a missing DB, never replace it silently.
- **FR-008**: Backup/restore/recovery, retention, catch-up and authorization MUST have executable tests.

## Success criteria

- **SC-001**: Tests demonstrate a consistent backup and round-trip restore of database records, including a live-write scenario.
- **SC-002**: Tests demonstrate 14 automatic copies retained, manual/safety copies retained, startup catch-up and no backup before due.
- **SC-003**: Tests show corrupted backup rejection, pre-restore safety copy, explicit missing-DB recovery and pre-migration failure halting migration.
- **SC-004**: Learner cannot list or create backups; Admin can, with CSRF protection.

## Clarification record and boundary

D2 answers backup frequency, catch-up and retention. The true SSD/HDD mount paths remain environment-specific and are intentionally not guessed. The current database contains accounts only; no approved media/content schema exists, so this feature backs up SQLite and configures media storage without claiming asset-file recovery. An explicit restore from backup when the DB is missing is necessary for recovery, and the pre-restore-backup step is impossible in that case. All other restores require it. No question blocks implementation.
