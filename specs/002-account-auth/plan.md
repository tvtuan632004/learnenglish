# Implementation Plan: Account & Authentication

**Spec**: [spec.md](spec.md) | **Constitution**: v1.0.0

## Architecture

Use two small SQLAlchemy tables: `users` and `auth_sessions`. Session cookie contains a random opaque token; only its SHA-256 hash is stored. The session row stores expiry, revocation and a random CSRF token. Browser mutation requests send the CSRF token in a header. Session lookup rejects expired/revoked tokens before role checks. Use Argon2id via `argon2-cffi`, hash-based session lookup and constant-time CSRF comparison. A process-local failed-login limiter protects the local service without a scheduler or extra table.

The CLI prompts locally or reads a password from stdin for automation. The frontend calls `/api/auth/me` on load, shows a login route if unauthenticated, and sends credentials and CSRF on mutations. CORS remains restricted to the configured local Vite origin.

## Constitution check

I, II: one local monolith and D1-only scope. III: API tests trace AC-01; browser flow for login/logout. IV: no hosted API. V: Alembic migration, no recreation of a missing DB. VIII: Argon2id, revocable sessions, CSRF, throttling, no secrets in logs. IX: usable login and account states. No deviation.

## Files

- `backend/app/auth.py`, `auth_api.py`, `models.py`, `cli.py`, `main.py`, `config.py`
- `backend/alembic/versions/0002_accounts.py`, `backend/tests/test_auth.py`
- `frontend/src/api.ts`, `frontend/src/App.tsx` (polished/split in 004)
- `README.md`, `docs/handoff.md`

## Verification

Run migration against a disposable database, pytest, frontend lint/type/build, API and browser smoke, Spec Kit Analyze and Converge, then anti-bloat audit. Commit a stable checkpoint before starting 003.

## Review result (2026-12-11)

Analyze checked 7 FR, 3 SC, 8 tasks and the constrained data fields. All requirements map to completed tasks; no conflict with constitution v1.0.0 remains. Converge found no missing, partial, contradictory or unrequested implementation in this feature. Backend pytest: 5 passed. Migration: `0002_accounts (head)`. Frontend lint, typecheck and build passed. Interactive Edge smoke covered login, reload, 12 routes, Admin provisioning, Learner view and logout. The start script rejected a missing database without creating one. The only new runtime dependency is Argon2id; `playwright-core` is used only for browser smoke. Large App/CSS cleanup is assigned to 004.
