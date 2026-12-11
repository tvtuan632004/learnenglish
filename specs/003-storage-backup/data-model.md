# Storage data boundary

No new database table is needed. Backup metadata is a sidecar JSON manifest beside each SQLite snapshot, with `id`, `kind` (`automatic`, `manual`, `pre-migration`, `pre-restore`), UTC creation time, SHA-256 checksum, byte size and schema revision. Only generated IDs are accepted for restore. Automatic retention never matches manual or safety kinds.

Configuration fields: `EW_DATABASE_PATH` (SSD database), `EW_MEDIA_PATH` (HDD media root) and `EW_BACKUP_PATH` (HDD backup root). Relative defaults under `backend/runtime` permit a local development run; the operator sets verified physical paths in `backend/.env` for real storage separation.
