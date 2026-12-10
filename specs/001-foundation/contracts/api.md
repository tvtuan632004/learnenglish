# Local API contract

## GET /api/health

- `200`: `{ "status": "ok", "database": "connected", "migration": "current" }`
- `503`: `{ "status": "degraded", "database": "unavailable|connected", "migration": "unknown|pending" }`

The endpoint tests the configured SQLite connection and compares the applied Alembic revision with the code head.

## GET /api/demo

- `200`: `{ "label": "Demo Content", "grammar": [...], "vocabulary": [...], "tip": {...} }`

The demo response is illustrative and carries no stable content schema guarantee.
