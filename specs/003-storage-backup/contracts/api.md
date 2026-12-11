# Storage API contract

All endpoints require an Admin cookie; mutations also require `X-CSRF-Token`.

- `GET /api/admin/storage` → `{database_path, media_path, backup_path, database_available, backup_available, automatic_due, last_automatic}`. Paths are exposed only to Admin.
- `GET /api/admin/backups` → `{items:[{id,kind,created_at,size,revision}]}` sorted newest first. No raw filesystem path is accepted by API.
- `POST /api/admin/backups` → 201 `{id,kind:"manual",created_at,size,revision}`; 503 if storage unavailable.

Restore is a local CLI operation while the app is stopped. This avoids replacing the live database underneath active request connections.
