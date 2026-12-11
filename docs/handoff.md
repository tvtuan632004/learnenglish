# Handoff

Updated: 2026-12-11 (Asia/Bangkok). The active feature's `tasks.md` is the progress record; `docs/roadmap.md` holds the feature order and decisions.

## Active checkpoint

- Feature 002 is complete at commit `48071c7`. `specs/003-storage-backup` is active (D2 approved); T001 design is complete. Next: write red backup/recovery tests (T002).
- Baseline: Foundation V0.1 and constitution v1.0.0 are complete on `master`. Product Owner approved D1/D2 and ordered 002 → 003 → 004, stopping after 004 for UI review.
- Auth: local first-Admin/reset CLI, Argon2id, seven-day revocable cookie sessions, CSRF, login throttling, backend Admin/Learner authorization, login/account/logout UI. No public registration.
- Verification: backend pytest 5 passed; Alembic `0002_accounts (head)`; frontend lint, typecheck and build passed; interactive Edge smoke passed login, reload, 12 routes, Admin provisioning, Learner view and logout. Screenshots are under ignored `backend/runtime/screenshots/`.
- Next: implement and verify 003 in order, then 004 Editorial UI baseline; stop after 004 for Product Owner review.

## Operational notes

- Git writes require official sandbox escalation and per-command `-c safe.directory=C:/Setup/EnglishWorkspace`; use local `Codex <codex@local>` identity for agent commits.
- Use workspace-local `UV_CACHE_DIR`, `npm.cmd`, and pytest `--basetemp=.pytest-tmp`.
- Feature 003 must prevent a missing database from being silently created by `start.ps1` and add backup safety before data-affecting migrations and restore.
- Do not start Features 005–011 without approved content schema and business rules. IELTS remains P1.
