# Feature Specification: English Workspace Foundation V0.1

**Feature Branch**: `master` (current unborn branch)  
**Created**: 2026-12-11  
**Status**: Complete and verified; reviewed against constitution v1.0.0 and Master Specification V0.5 on 2026-12-11  
**Input**: Development directive supplied on 2026-12-11.

## User Scenarios & Testing

### User Story 1 - Open a local learning workspace (Priority: P1)

A learner starts the app on Windows and browses a calm, responsive workspace with Home, Grammar, Vocabulary, Tips & Tricks, IELTS, and My Learning navigation.

**Independent Test**: Start the frontend and navigate each route at desktop and narrow viewport widths.

**Acceptance Scenarios**:

1. **Given** the app is running, **When** the learner opens Home, **Then** the navigation and a clear demo label are visible.
2. **Given** the app is running, **When** the learner opens each main and secondary route, **Then** each route renders an appropriate screen without a blank page.
3. **Given** the learner changes appearance, **When** light or dark mode is chosen, **Then** the workspace changes theme.

### User Story 2 - See live service status (Priority: P1)

The learner can tell whether the local backend and database are ready; the app handles an unavailable backend clearly.

**Independent Test**: Run the API and frontend, then stop the API and inspect Home.

**Acceptance Scenarios**:

1. **Given** migrations have run, **When** Home loads, **Then** it displays live backend status from the API and demo content from the backend.
2. **Given** the API is stopped, **When** Home loads, **Then** it displays a useful error state and a retry action.
3. **Given** the database or migration is unavailable, **When** health is requested, **Then** the API does not report healthy.

### User Story 3 - Start and verify the foundation (Priority: P2)

A developer can reproduce dependencies, migrate a local SQLite database, run tests, and start both processes with short Windows commands.

**Independent Test**: Use the documented setup and startup commands from a clean checkout.

**Acceptance Scenarios**:

1. **Given** dependencies are installed, **When** the migration runs, **Then** SQLite records the expected revision.
2. **Given** the API is running, **When** a request reaches the health endpoint, **Then** it checks the actual database connection and revision.

### Edge Cases

- If the backend is unavailable or returns malformed data, the frontend shows an error and retry action.
- If the configured database directory is missing, startup creates its parent path.
- If a migration is pending, health reports degraded rather than success.
- All illustrative learning content is explicitly marked Demo Content.

## Requirements

### Functional Requirements

- **FR-001**: The app MUST run locally on Windows using React, TypeScript, Vite, Tailwind CSS, Python, FastAPI, SQLAlchemy, SQLite, Alembic and uv.
- **FR-002**: The frontend MUST provide the six main navigation destinations. Account, Content Management and Storage & Backup MUST be reached from Settings, not from the main sidebar (Master Spec §4).
- **FR-003**: The frontend MUST provide representative Home, Grammar Library and Lesson, Vocabulary Weekly Cycle and Word Detail, Tips & Tricks, My Learning, CMS, and Settings screens; IELTS MUST say Coming Soon.
- **FR-004**: The frontend MUST fetch real backend health and a small, separately identified demo fixture, with loading, empty and error states.
- **FR-005**: The backend MUST verify SQLite connectivity and applied Alembic revision in its health response.
- **FR-006**: The backend MUST expose basic error handling and logging, local CORS configuration, and configurable database and media paths via environment variables.
- **FR-007**: The foundation MUST have repeatable Windows setup/start commands and executable unit, integration, migration, lint, type, build and smoke checks.
- **FR-008**: The runtime MUST not depend on a paid AI API or hosted service.

### Key Entities

- **Migration revision**: Infrastructure state managed by Alembic; no learning content model is approved yet.
- **Demo fixture**: Static illustrative content in a separate module, never persisted as official learning material.

## Success Criteria

### Measurable Outcomes

- **SC-001**: Both local processes start using documented commands and the frontend displays API supplied demo content.
- **SC-002**: The API reports healthy only when the SQLite connection and migration revision match the code.
- **SC-003**: All named routes render, and the UI remains usable at a narrow viewport.
- **SC-004**: Backend tests, frontend lint, type check and production build complete successfully.

## Assumptions

- The Product Owner's 2026-12-11 directive authorized this foundation before the Master Specification was available. It was later reviewed against V0.5 and the constitution, as recorded in `plan.md`.
- This is a single-machine local foundation. Authentication, assessments, final content schema, import workflows, passing thresholds and retry rules await policy decisions.
- Configurable runtime paths default under the repository; the Product Owner can later select verified SSD and HDD locations.
