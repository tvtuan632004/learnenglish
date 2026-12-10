# Implementation Plan: English Workspace Foundation V0.1

**Branch**: `master` (current unborn branch) | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

## Summary

Build one local FastAPI service and one React client. The API verifies SQLite and Alembic readiness and serves a tiny, labeled demo fixture. The client uses real API calls for status and illustrative content while routing among representative screens.

## Technical Context

**Language/Version**: Python 3.13+ for the uv environment; TypeScript on Node 24.  
**Primary Dependencies**: FastAPI, SQLAlchemy, Alembic, pydantic-settings, React, React Router, Vite, Tailwind CSS.  
**Storage**: SQLite path and media path from environment settings. No official content tables.  
**Testing**: pytest, FastAPI TestClient, migration smoke, ESLint, TypeScript, Vite build, browser smoke.  
**Target Platform**: Windows local machine.  
**Project Type**: Web application with modular monolith backend.  
**Constraints**: No paid runtime services, no unapproved learning or account policies, no hardcoded drive letters.  
**Scale/Scope**: Single learner foundation with representative demo screens.

## Constitution Check

Reviewed on 2026-12-11 against constitution v1.0.0 (ratified from Master Specification V0.5).

| Principle | Result |
| --- | --- |
| I Simple by default | PASS: one FastAPI service, five runtime Python dependencies, about 500 source lines. |
| II Spec first / scope | PASS: no business rules, knowledge base or IELTS beyond Coming Soon; demo data is labelled. |
| III Verified evidence | PASS: pytest, migration, lint, type, build and browser smoke are executed. |
| IV Zero paid API | PASS: no external calls at runtime. |
| V Data integrity | FIXED: health created an empty SQLite file when the database was missing. It now opens existing databases only (`mode=rw`), and a test covers this. |
| VI Progression | N/A: no lessons or progress yet. |
| VII Content separate | PASS: the demo fixture is isolated in `app/demo.py`. |
| VIII Security | N/A: no accounts yet; CORS is limited to the local frontend origin with GET only. |
| IX Learner experience | FIXED: Account, CMS and Storage moved from a second sidebar group into Settings (six-item main sidebar), and a visible `:focus-visible` style was added. OPEN: the UI baseline gate (P02). |

## Complexity Tracking

Deferred to the UI baseline feature (not fixed here, to avoid churn before the design gate):

- `frontend/src/styles.css` is a single 14 KB minified line, and Tailwind is installed but almost unused.
- `App.tsx` has very long JSX lines and keeps every screen in one file.

Restructure both into tokens, Tailwind and per-screen components when Editorial V4 is finalized.

## Project Structure

```text
backend/
  app/             # settings, database, API, demo fixture
  alembic/         # migration infrastructure
  tests/           # API and migration checks
frontend/
  src/             # routed UI, components, API client
specs/001-foundation/
  spec.md plan.md research.md data-model.md quickstart.md tasks.md
  contracts/api.md
```

**Structure Decision**: Keep backend and frontend separate for independent development processes; backend modules remain a single deployable service.

## Delivery Sequence

1. Verify shell, repository ownership guard, tool integration and paths.
2. Implement settings, SQLite connection, Alembic migration and health API.
3. Implement routed responsive frontend and connect health/demo calls.
4. Run tests, migrations, lint, type check, build and live connectivity smoke.
5. Analyze and converge the feature against its artifacts; document remaining decisions.

## Knowledge Integration After V0.1

1. Receive the Master Specification and the Product Owner's approved source materials.
2. Agree on stable content IDs, a reviewed Grammar/Vocabulary schema, and a package format before adding learning tables.
3. Add Alembic migrations and validated import tools in a later bounded feature, keeping source packages on the configured media path and the SQLite database on the configured database path.
4. Replace the isolated demo fixture only after the official content can be read through the API and its tests pass. Define progress and assessment rules before storing learner history.
