# Tasks: English Workspace Foundation V0.1

**Input**: [spec.md](spec.md), [plan.md](plan.md), [contracts/api.md](contracts/api.md)

## Phase 1: Setup

- [X] T001 Verify workspace shell, Git ownership guard, Specify CLI, and paths; update `docs/PHASE_00.md` with evidence.
- [X] T002 Create reproducible backend and frontend dependency manifests and Windows scripts in `backend/`, `frontend/`, and `scripts/`.

## Phase 2: Foundation

- [X] T003 Implement environment settings, SQLite engine, and Alembic baseline in `backend/app/` and `backend/alembic/`.
- [X] T004 Implement real health and labeled demo APIs with error handling and logging in `backend/app/`.
- [X] T005 Add backend unit, integration and migration tests in `backend/tests/`.

## Phase 3: User Story 1 - Local learning workspace

- [X] T006 Implement responsive editorial layout, navigation, theme and representative routes in `frontend/src/`.

## Phase 4: User Story 2 - Live service status

- [X] T007 Connect the frontend API client and Home states to `/api/health` and `/api/demo` in `frontend/src/`.

## Phase 5: User Story 3 - Start and verify

- [X] T008 Complete startup and environment instructions in `README.md`, `scripts/`, and `specs/001-foundation/quickstart.md`.
- [X] T009 Run backend tests, migrations, frontend lint/type/build, API and UI smoke; repair failures.
- [X] T010 Run Spec Kit Analyze and Converge, anti-bloat audit, and report remaining decisions.

## Phase 6: Constitution compliance (2026-12-11)

- [X] T011 Review Foundation against constitution v1.0.0. Health no longer creates a missing database, the main sidebar has six entries with admin moved under Settings, and a focus-visible style was added. Tests and smoke were updated and passed; the review is recorded in `plan.md`.
