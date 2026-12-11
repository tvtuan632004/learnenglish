# Tasks: 002 Account & Authentication

## Phase 1: Design and tests

- [X] T001 Record D1 scope, contract, model and constitution check in `specs/002-account-auth/`.
- [X] T002 Write failing API, migration and CLI auth tests in `backend/tests/test_auth.py`.

## Phase 2: Backend

- [X] T003 Add Argon2id dependency, user/session models and Alembic migration in `backend/`; implement `data-model.md` fields `users.id`, `users.username`, `users.password_hash`, `users.role`, `users.created_at`, `auth_sessions.id`, `auth_sessions.user_id`, `auth_sessions.token_hash`, `auth_sessions.csrf_token`, `auth_sessions.created_at`, `auth_sessions.expires_at`, `auth_sessions.revoked_at`.
- [X] T004 Implement local first-Admin and reset-password CLI in `backend/app/cli.py`.
- [X] T005 Implement login, session lookup, CSRF, logout, throttling and Admin authorization in `backend/app/`.

## Phase 3: Frontend

- [X] T006 Add login/account/logout flow and session-aware API client in `frontend/src/`.

## Phase 4: Verification and checkpoint

- [X] T007 Run migration, backend auth/integration tests, frontend checks and browser flow; repair failures.
- [X] T008 Run Analyze, Converge and anti-bloat audit; update `docs/handoff.md` and commit stable checkpoint.
