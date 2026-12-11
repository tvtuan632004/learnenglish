# Handoff

Updated: 2026-12-11 (Asia/Bangkok). The active feature's `tasks.md` is the progress record; `docs/roadmap.md` holds the feature order and decisions.

## Active checkpoint

- **Content reality:** the running app has no approved knowledge library, content schema, CMS import or published lessons. Its learning screens use only hardcoded `backend/app/demo.py` fixture data. `content/foundation-sample.md` is an unpublished manuscript, not application content. Do not describe Features 002–004 as completing the learning product.
- **Import request (2026-12-11):** Product Owner asked to import knowledge. A fresh workspace scan found no V0.6 Draft or raw source package; only the unpublished four-lesson sample is available. `backend/app/models.py` has account/session tables only. Source choice was requested; D3 (approved source/taxonomy) and D4 (content schema/package/version policy) remain open. No import or publication has occurred. Resume with the Product Owner's source answer, then present a concrete schema/package for approval before starting Feature 005.
- Features 002 and 003 are complete. Feature 004 Editorial UI Baseline implementation is verified; `specs/004-editorial-ui/tasks.md` is complete through T008. Analyze/Converge found no implementation gap. Product Owner screenshot review is the next step and final UI acceptance is pending. Stop here; do not start Feature 005.
- Baseline: Foundation V0.1 and constitution v1.0.0 are complete on `master`. Product Owner approved D1/D2 and ordered 002 → 003 → 004, stopping after 004 for UI review.
- Auth: local first-Admin/reset CLI, Argon2id, seven-day revocable cookie sessions, CSRF, login throttling, backend Admin/Learner authorization, login/account/logout UI. No public registration.
- Verification on 2026-12-11: backend pytest 10 passed; migration, restore, retention and permissions covered; frontend lint, typecheck and build passed; HTTP and interactive Edge smoke passed login, 12 routes, selected sample pages, error/Retry, Admin backup, Learner denial, theme, visible keyboard focus, narrow menu and overflow checks. `git diff --check` passed. Desktop, dark and 500 px screenshots were inspected; ignored copies are under `backend/runtime/screenshots/`.
- Actual SSD/HDD deployment paths in `backend/.env` still need confirmation for that machine; development tests use temporary paths.
- Knowledge Engineering Batch 00/01 is independently in progress: `content/knowledge-audit.md` inventories checked sources and candidate taxonomy, and `content/foundation-sample.md` contains four original draft lessons, nine shared examples, four vocabulary senses, one tip and eight questions. A read-only Python structural check passed on 2026-12-11 (IDs, references, table widths and prerequisite cycles). Human content review, D3/D4, the V0.6 Draft and Product Owner raw materials remain open; nothing is published or imported into the app.

## Operational notes

- Use per-command `git -c safe.directory=C:/Setup/EnglishWorkspace`; use local `Codex <codex@local>` identity for agent commits. Do not change global Git security settings.
- Use workspace-local `UV_CACHE_DIR`, `npm.cmd`, and pytest `--basetemp=.pytest-tmp`.
- Feature 003 prevents a missing database from being silently created by `start.ps1` and adds backup safety before migration and restore.
- Do not start Features 005–011 without approved content schema and business rules. IELTS remains P1.
- Knowledge next step: reconcile the V0.6 Draft and supplied materials with V0.5, review the foundation sample with a qualified reviewer, then specify the smallest CMS-compatible content schema. Do not treat this sample as an approved package.
