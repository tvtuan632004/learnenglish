# English Workspace Constitution

English Workspace is a personal, local English-learning website meant for at least a year of
daily use. The website is a tool; learning English is the goal. Product requirements live in
`docs/MASTER_SPEC.md` (Master Specification V0.5). This constitution states how every feature
is specified, built and verified.

## Core Principles

### I. Learning First, Simple by Default

- Every feature MUST serve daily English learning or the operation of approved P0 scope.
  Building the website MUST NOT replace learning as the goal.
- Simple frontend, robust backend: KISS, YAGNI and DRY. The backend is one modular monolith
  (domain, service and repository layers inside one FastAPI service); no microservices,
  message queues or extra servers for a single learner.
- Dependencies, abstractions, tables and screens are added only for a current, approved
  requirement. Speculative features, placeholder modules and dead code are not allowed.

Rationale: Master Spec §1, §12 and the closing principle "Simple Frontend — Robust Backend".

### II. Specification Before Implementation

- Work follows Design First → Specification → Implementation → QC → UAT. Significant features
  pass the Spec Kit gates (specify, clarify, plan, checklist, tasks, analyze, implement,
  converge) before they are marked complete.
- Only approved scope is implemented. P0 is: account, Grammar, Vocabulary, Tips & Tricks,
  shared assessment, CMS and My Learning. IELTS is P1 and MUST NOT be built beyond a Coming
  Soon screen without a separate approval.
- Business rules, assessment thresholds, unlock and retry policies, the vocabulary-cycle
  calendar, storage locations and scope changes are Product Owner decisions. Agents MUST NOT
  invent them. An open decision blocks only the features that depend on it.
- Learning content MUST NOT be fabricated and presented as official. Illustrative data MUST
  be visibly labelled Demo Content and kept apart from the knowledge base.

Rationale: Master Spec §1, §2, §14, §16 and §17.

### III. Verified Evidence

- Nothing is reported as passing until it has been run and the result read. Failures,
  skipped checks and limitations are recorded honestly; commits and test results are never
  invented.
- Each acceptance criterion (AC-01 … AC-20) that a feature claims MUST trace to an executed
  test: pytest for the backend, browser end-to-end checks for user flows.
- Checks for every change: backend tests, migrations, frontend lint, type check, build and the
  smoke test. Backend rules (unlocks, grading, permissions) MUST be tested at the API, not
  only in the UI.

Rationale: Master Spec §15 and §16.

### IV. Zero Paid API Cost, Local First

- The running website MUST NOT call an LLM API, paid API or hosted service. Coding agents and
  external content authoring (for example ChatGPT) are development-time tools only and never
  connect to the website.
- Answers are graded by rules and stored data: accepted answers, confirmed variants, model
  answers or self-assessment. The system MUST NOT claim to grade free text or IELTS bands it
  cannot grade.

Rationale: Master Spec §1, §5.1, §7.2 and §9.

### V. Learning Data Integrity

- Learning history is permanent: attempts, answers, weekly logs and events are append-only
  and are never overwritten by review, retakes, content updates or rollbacks.
- Content uses stable IDs. Questions and answers are versioned, so historical results can be
  reproduced. Content that has learning history is archived, never hard-deleted.
- Adding examples, formulas or exercises MUST NOT reset progress or completion. A change to
  learning requirements needs an approved migration or versioning policy.
- Schema changes go through Alembic migrations. Progress updates, publishing and imports run
  in transactions; invalid data is never partially published, and re-importing the same
  package MUST NOT create duplicates.
- A missing or unreachable database or storage volume MUST be reported, never silently
  replaced by an empty one. Missing media shows as unavailable without deleting metadata.
- Backup and restore are verified by an actual restore test before they are relied on.

Rationale: Master Spec §5, §7.4, §12, §13, §14 and AC-07, AC-08, AC-13, AC-14 and AC-19.

### VI. Strict Progression, Flexible Modules

- The learner chooses any module at any time. Inside a learning path, a lesson opens only
  after its prerequisites are met, and the backend MUST enforce this for every URL and API.
  Hiding a button is not enforcement.
- Completion rules are configured per lesson or activity type. No global pass threshold is
  hard-coded.
- Completed lessons always remain open for review. My Learning, review and search are never
  locked by an artificial sequence, and search results respect permissions and
  prerequisites.
- Analytics reports real records only: no fake figures, no imposed KPIs, streaks or
  deadlines, and no double counting of unique words.

Rationale: Master Spec §1, §5, §10.1 and AC-03, AC-04, AC-11 and AC-18.

### VII. Expandable Knowledge, Content Separate From Code

- Formulas, examples, tips, exercises, words and tests are data. They are added or changed
  through the CMS or validated import packages, without source-code changes or restarts.
- Imports follow inventory → schema → staging → validation → preview diff → approval →
  transactional publish. Unapproved content is never visible to learners.
- Examples are shared through relations, not copied, so Grammar, Vocabulary and Tips can
  reuse them.
- The content schema and package format are fixed only after the Product Owner's source
  materials are audited.

Rationale: Master Spec §2, §6, §14 and §14.1.

### VIII. Secure and Private by Default

- Authentication and authorization happen in the backend. Admin endpoints and each user's
  data are protected, so one account cannot read or change another account's progress.
- Passwords are hashed with Argon2id or bcrypt and never stored in plain text. Sessions
  expire and can be revoked. Repeated password guessing is limited, and cookie sessions need
  CSRF protection.
- Passwords, tokens and personal data never appear in logs or Git. Secrets live in local
  `.env` files that are not committed.

Rationale: Master Spec §11 and AC-01 and AC-12.

### IX. Calm, Accessible Learner Experience

- The UI follows the Editorial Workspace V4 direction, which is approved only provisionally
  (7/10) and is not the final UI. It uses open layouts and few cards, and avoids admin-style
  dashboard clutter.
- The main sidebar has exactly six entries: Home, Grammar, Vocabulary, Tips & Tricks, IELTS
  and My Learning. Account, Settings and administration stay out of the main navigation.
- Every screen has clear loading, empty, error, locked and success states. Screens MUST be
  responsive, support light and dark modes, work with a keyboard, show a visible focus and
  keep readable contrast for English and Vietnamese text.
- The final UI baseline is approved by the Product Owner. A prototype score is not UAT.

Rationale: Master Spec §4, §4.1 and AC-15 and AC-20.

## Technology and Storage Constraints

- Frontend: React, TypeScript, Vite and Tailwind CSS. Backend: Python, FastAPI, SQLAlchemy and
  Alembic. Database: one SQLite file with FTS5 for English and Vietnamese search, tested with
  Vietnamese diacritics. OpenAPI is the API contract. Python dependencies are managed with uv.
- Storage roles: the SSD holds the application, runtime, database, index and cache; the HDD
  holds source documents, media, import packages and backups. Paths come from environment
  configuration. Drive letters MUST NOT be hard-coded, and the database stores relative paths
  or asset IDs with checksums.
- The application targets local Windows use on a single machine. Docker, LAN or Internet
  exposure needs approval.
- Large media, databases, generated builds, caches and secrets are excluded from Git.

## Development Workflow and Quality Gates

- `AGENTS.md` defines how agents work: resume procedure, continuous checkpoints, a single
  `docs/handoff.md`, and Git commits at stable points. The active feature's `tasks.md`
  records progress.
- A feature is done only when its tasks are verified, the analyze and converge gates are
  clean, its acceptance tests pass, and handoff and checkpoint are recorded.
- Every quality gate includes a complexity and bloat review covering unused dependencies,
  duplicate documents, duplicate logic and oversized files.
- Documentation has one source of truth per subject. `docs/MASTER_SPEC.md` holds product
  requirements, this constitution holds principles, `specs/NNN-*/` holds feature design, and
  `docs/handoff.md` holds session state. New documents are created only when no existing one
  covers the subject.

## Governance

- This constitution overrides conflicting practices. When it conflicts with the Master
  Specification, the conflict goes to the Product Owner. The Master Specification's
  approved decisions take precedence for product scope and business rules.
- Amendments go through `$speckit-constitution`, state their reason and need Product Owner
  approval for any principle that changes scope, data safety or business rules.
- Versioning follows semantic versioning. MAJOR removes or redefines a principle, MINOR adds a
  principle or section, and PATCH clarifies wording.
- Every plan's Constitution Check and every analyze gate verifies compliance. Any deviation
  is recorded with a justification in the plan's Complexity Tracking section.

**Version**: 1.0.0 | **Ratified**: 2026-12-11 | **Last Amended**: 2026-12-11
