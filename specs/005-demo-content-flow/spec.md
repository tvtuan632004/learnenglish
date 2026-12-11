# Feature Specification: Demo Grammar Content Flow

**Feature**: 005 demo slice | **Created**: 2026-12-11 | **Status**: Product Owner approved four-lesson dataset for development demo only

## User scenarios

1. An operator previews the four-lesson manuscript before import. Validation reports duplicate or missing IDs and references, and a diff of new/unchanged/conflicting items. A bad package changes no database rows.
2. The operator imports the validated sample into a configured development SQLite database. Reimporting the same source changes nothing; a changed item with the same ID is reported as a conflict rather than overwritten silently.
3. A signed-in user opens Grammar, chooses any of the four demo lessons, reads theory, formulas, bilingual examples and Vietnamese analysis from SQLite, then checks a sample practice answer. The screen and API clearly label this as demo, with no score, history, unlock or official publication.

## Requirements

- **FR-001**: Use the existing `content/foundation-sample.md` as the only approved source for this demo slice. Preserve its stable IDs and shared example relationships. Correct confirmed content errors in that source before import.
- **FR-002**: A minimal schema MUST store typed demo content items and explicit links, with foreign keys and a migration. A missing database MUST never be silently created.
- **FR-003**: Preview MUST validate required fields, unique IDs, references and prerequisite cycles and show new/unchanged/conflicting records without writing.
- **FR-004**: Import MUST be transactional, idempotent, demo-only and refuse changed IDs until a later versioning policy is approved. Use the existing safety-first migration path.
- **FR-005**: Authenticated demo Grammar list/detail API MUST read SQLite and exclude answer keys from lesson GET responses. A separate CSRF-protected practice check may return the sample answer and explanation; it MUST NOT store a grade or unlock anything.
- **FR-006**: The frontend MUST show all four demo lessons and their database-backed theory, formulas, bilingual examples, Vietnamese explanations and exercises. Loading, missing and error states are required.
- **FR-007**: Tests MUST cover manuscript validation, migration, preview, import/reimport, API authorization and content, and an interactive browser route from library to practice.

## Success criteria

- **SC-001**: Preview reports 4 lessons, 9 shared examples, 4 vocabulary senses, 1 tip and 8 questions; invalid input leaves the DB unchanged.
- **SC-002**: The import results in 26 demo items; a second import reports all unchanged and no duplicate rows.
- **SC-003**: Browser verification opens each lesson and renders its database content; sample answers appear only after the user submits a practice response.
- **SC-004**: The Product Owner can start the local website and explore Grammar without relying on a paid or hosted service.

## Boundary and clarification

This approval covers a development demo dataset, not an official knowledge publication or final CMS/package format. The broader D3/D4 decisions remain open for official content. No assessment scoring, progress tracking, prerequisite enforcement or vocabulary cycle is introduced here; those require later business-rule approval. The demo permits visiting all four lessons directly. The importer accepts this manuscript format for this bounded slice, not arbitrary third-party source files.

## Increment: knowledge package v0.2 (Product Owner request, 2026-12-11)

The Product Owner allowed importing `english_knowledge_v0_2.zip` (159 entries, 106 formulas, 34 examples, 13 exercises, 2 sources, 4 aliases, 14 validation notes) into the development DB for review. Copy in `content/packages/`.

- **FR-008**: Reuse the 005 importer and tables (migration `0004_knowledge_package`). Keep the package IDs, `parent_id`, aliases and source references. Verify the zip's SQLite copy against the JSON; never use it as the app DB. Back up the DB before any changing import. Report overlaps with the demo lessons instead of merging them.
- **FR-009**: Every package item stays `needs_review`; other statuses are refused. Knowledge API and UI are Admin-only (constitution VII); learners see a pending-review notice.
- **FR-010**: Show the whole catalog grouped by `content/knowledge-taxonomy.json` (a proposed order, not CEFR), with learning methods and exercise types under Tips rather than Grammar. Topic pages show the theory, formulas, examples, children, practice, review notes and sources that exist, and label every missing part "Cần bổ sung". Nothing is invented.
