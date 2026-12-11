# Plan: Demo Grammar Content Flow

**Constitution**: v1.0.0. This is the smallest approved 005 slice: a development demo import and read-only learning display, not the full CMS.

## Design

Parse the existing Markdown manuscript directly, avoiding a duplicate JSON copy. Validate a typed in-memory package, then compute hashes and a preview against SQLite. Add `content_items(id, kind, status, payload_json, content_hash, source_hash)` and `content_links(source_id, target_id, relation, ordinal)` with foreign keys and check constraints. Store all 26 sample entities; link lessons to examples/questions/tips, examples to vocabulary senses, and lessons to prerequisites. Changed IDs are conflicts, not in-place updates. The import uses one transaction and never changes non-demo rows.

The CLI exposes `preview` and `import-demo`, both with a source path defaulting to the approved manuscript. Import requires an existing migrated database. The API exposes authenticated `GET /api/demo/grammar`, `GET /api/demo/grammar/{id}` and CSRF-protected `POST /api/demo/grammar/{id}/questions/{qid}/check`. The GET detail omits accepted answers; the practice POST only compares against explicit sample alternatives and returns an explanation, without grade or persistence. The frontend Grammar library and detail use these APIs; other Foundation demo screens remain as they are.

## Constitution check

I/II: bounded four-lesson demo; no invented unlock or completion rule. III: pytest and browser flow. V: migration via safety backup; no destructive overwrite. VII: content is data with shared links and demo-only status; no official publication. VIII: authenticated read and CSRF on practice POST. IX: existing six-link layout and responsive states retained. No deviation.

## Verification

Run parser/validation and import tests on disposable DB, migration safety, all backend tests, frontend lint/type/build, HTTP and interactive browser smoke, Analyze/Converge and anti-bloat review. Run a local development import only against an explicitly configured disposable database; never infer the Product Owner's production path.
