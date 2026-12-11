# Handoff

Updated: 2026-12-11 (Asia/Bangkok). The active feature's `tasks.md` is the progress record; `docs/roadmap.md` holds the feature order and decisions.

## Active checkpoint

- Features 002 and 003 are complete. Feature 003 implements configurable storage, consistent SQLite backups, daily catch-up, 14-copy automatic retention, safety-first migration/restore and protected Admin API/UI. `specs/003-storage-backup/tasks.md` is checked through T009.
- Baseline: Foundation V0.1 and constitution v1.0.0 are complete on `master`. Product Owner approved D1/D2 and ordered 002 → 003 → 004, stopping after 004 for UI review.
- Auth: local first-Admin/reset CLI, Argon2id, seven-day revocable cookie sessions, CSRF, login throttling, backend Admin/Learner authorization, login/account/logout UI. No public registration.
- Verification on 2026-12-11: backend pytest 10 passed; migration, restore, retention and permissions covered; frontend lint, typecheck and build passed; HTTP and interactive Edge smoke passed login, reload, 12 routes, Admin provisioning, manual backup, Learner view and logout. Analyze/Converge found no code-scope gaps; `git diff --check` passed. Screenshots are ignored under `backend/runtime/screenshots/`.
- Next product feature: 004 Editorial UI baseline; stop after 004 for Product Owner review. Actual SSD/HDD deployment paths in `backend/.env` still need confirmation for that machine; development tests use temporary paths.
- Knowledge Engineering Batch 00/01 is independently in progress: `content/knowledge-audit.md` inventories checked sources and candidate taxonomy, and `content/foundation-sample.md` contains four original draft lessons, nine shared examples, four vocabulary senses, one tip and eight questions. A read-only Python structural check passed on 2026-12-11 (IDs, references, table widths and prerequisite cycles). Human content review, D3/D4, the V0.6 Draft and Product Owner raw materials remain open; nothing is published or imported into the app.

## Operational notes

- Use per-command `git -c safe.directory=C:/Setup/EnglishWorkspace`; use local `Codex <codex@local>` identity for agent commits. Do not change global Git security settings.
- Use workspace-local `UV_CACHE_DIR`, `npm.cmd`, and pytest `--basetemp=.pytest-tmp`.
- Feature 003 prevents a missing database from being silently created by `start.ps1` and adds backup safety before migration and restore.
- Do not start Features 005–011 without approved content schema and business rules. IELTS remains P1.
- Knowledge next step: reconcile the V0.6 Draft and supplied materials with V0.5, review the foundation sample with a qualified reviewer, then specify the smallest CMS-compatible content schema. Do not treat this sample as an approved package.
