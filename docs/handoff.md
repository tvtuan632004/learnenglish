# Handoff

Updated: 2026-12-11 (Asia/Bangkok). The active feature's `tasks.md` is the progress record; `docs/roadmap.md` holds the feature order and decisions. Claude took over from Codex (usage limit) on 2026-12-11.

## Active checkpoint

- **Feature status (verified against code and tests):** 001 Foundation, 002 Account & Auth and 003 Storage/Backup are verified. 004 Editorial UI is implemented and verified; final Product Owner UI acceptance (D8) is pending. 005 is verified as a **demo slice only** (`specs/005-demo-content-flow/`, T001–T007 done). 006–011 are not started: they need D3/D4 (official content schema and package) and D5–D7 (completion rules, weekly cycle, analytics). IELTS remains P1.
- **005 demo slice:** `content/foundation-sample.md` (four lessons that the Product Owner approved as development demo data) → `app.content_cli preview|import-demo` → `content_items`/`content_links` (migration `0003_demo_content`, status `demo` only) → authenticated `GET /api/demo/grammar[/{id}]` and CSRF-protected practice check → Grammar library and lesson pages. Answers are hidden until submission; no score, history or unlock is stored. Vocabulary, Tips and Home cards still use the small `backend/app/demo.py` fixture.
- **Fixed during takeover:** Codex's uncommitted 005 parser failed on a prose/table mismatch for EX-03 (G06); multi-line formulas were truncated; the `Wh-word + be` formula was wrong for `Where is she?`; Georgia broke Vietnamese letters such as ế/ề/ố in headings (fixed with a unicode-range fallback); curly apostrophes failed answer matching; the storage browser-smoke assertion was flaky.
- **Verification 2026-12-11:** backend pytest 13 passed; frontend lint, typecheck and build passed; browser smoke passed 5/5 consecutive runs after the flaky-assertion fix, and again after G02 was added (13 routes, library → lesson → wrong/right practice → next lesson, MC practice, 404, narrow lesson view; dark mode checked on Home). The safe migration and import were tested on a copy of the real dev DB: a pre-migration backup was created, then 26 items and 40 links were imported, a reimport reported 26 unchanged with no conflicts, and the existing account was kept. Screenshots are in the ignored `backend/runtime/screenshots/`.
- **Not yet applied to the live dev DB:** the Product Owner's servers were running during the session, and migration requires them to stop. Run `scripts/stop.ps1` and then `scripts/start.ps1`: start migrates (with a safety backup) and imports the demo lessons.

- **Startup/shutdown fix (2026-12-11):** the old `stop.ps1` killed only the process listening on a port. If it ran while the API was still starting, the uv → uvicorn → python tree survived, kept the DB lock and made the next `start.ps1` fail at the migration guard. The new `stop.ps1` matches project trees by path and arguments, sends a graceful Ctrl+Break through `scripts/console_break.py`, force-stops leftovers, verifies that the ports are free and is idempotent. `start.ps1` refuses to start when a port is busy. `scripts/lifecycle_check.py` passed: 3 start/stop cycles (one stopped mid-startup), every stop graceful, repeated stop a no-op, duplicate start refused, DB revision and accounts unchanged. Manually verified: the forced fallback, a foreign port holder (reported, not killed) and a project uvicorn on another port (left alone).

## Next

1. Product Owner: restart the app, review Grammar and the Editorial UI (D8), and decide D3/D4 for official content and D5 for completion/pass rules.
2. After D3/D4: specify the official 005 content schema. Promote formulas and question versions to tables, add a versioning policy for changed IDs, and build a CMS import UI. Then build 006 assessment, which needs D5.
3. Content: an independent linguistic review of the four demo lessons is still required before any official publication.

## Operational notes

- Use per-command `git -c safe.directory=C:/Setup/EnglishWorkspace`; agent commits use a local identity (`-c user.name=... -c user.email=...@local`). Do not change global Git security settings.
- Use workspace-local `UV_CACHE_DIR`, `npm.cmd`, and pytest `--basetemp=.pytest-tmp`.
- Migration and restore refuse to run while the app holds its lock; `start.ps1` never creates a missing database.
- A changed manuscript item with the same ID is reported as a conflict and not imported, because no content versioning policy is approved. On a disposable dev DB, restore a backup or start fresh, then reimport.
- Actual SSD/HDD paths in `backend/.env` are still unconfirmed; the dev DB uses the default `backend/runtime/`.
