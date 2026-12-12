# Handoff

Updated: 2026-12-12 (Asia/Bangkok). The active feature's `tasks.md` is the progress record; `docs/roadmap.md` holds the feature order and decisions. Claude took over from Codex (usage limit) on 2026-12-11.

## Active checkpoint

- **2026-12-12 · 009 Vocabulary (active feature, `specs/009-vocabulary/`):** Claude took over Codex's unfinished start.
  - **Import:** `content/sources/vocab.txt` holds 4,064 rows in 33 topics, which become 3,825 word+meaning entries and 4,059 topic memberships. 239 duplicate rows were merged (same word and meaning, with any IPA variant kept). The 148 words with several meanings stay separate entries.
  - **Learning:** migration `0005_vocabulary` adds per-user progress, sessions, attempts, bookmarks and weeks. The UI under `/vocabulary/...` covers recommendations with reasons, topic browse, search and filters, word detail, flexible sessions (7 exercise types; practice and assessment), review, and 7-day weeks with optional goals. There is no locking.
  - **Defaults:** the review intervals and the Mastered stage are configurable defaults awaiting Product Owner approval (spec §Rules).
  - **Access:** Admin-only while `needs_review`.
  - **Verification:** backend pytest 26 passed; frontend lint, typecheck and build passed; Edge smoke PASS with the vocabulary flows.
  - **Live dev DB:** migrated 0004 → 0005 after backup `pre-migration-20261212T151659765075Z-59e8dac3`, then imported after backup `pre-import-20261212T151708906997Z-bb76dc43`. A reimport left everything unchanged and took no backup. The 1 account, 4 sessions, 26 demo items and 1,495 knowledge items were preserved.
  - **Next:** Product Owner review (T010).

- Knowledge V0.5 was upserted into the application database after validated backup `pre-import-20261212T144154821608Z-9baf7cfc`. All 167 coverage rows matched. Second import left 1,495 review items unchanged. Prior IDs, links, aliases, demo data and accounts/sessions were preserved. Required content gaps: 0 of 136 lessons; depth gap: 110; empty E01–E10 entries: 0. Backend 18 tests, frontend lint/build and Edge V0.5 smoke passed.

- Guided Grammar lesson controls now show one primary action at each step. Sources and lesson navigation appear on the overview. Edge V0.4 smoke, lint and build passed.

- Grammar knowledge topic pages now start with a short preview and guide readers through theory, formulas, one example at a time, and one practice question at a time. Practice advances after checking an answer, with no passing threshold or saved learner progress. Edge V0.4 smoke verified the preview, sequence and practice gate. Frontend lint and build passed.

- Grammar category pages now show responsive topic cards using the overview grid. Edge with V0.4 verified 11 word-class cards, search filtering and lesson navigation. Frontend lint and build passed.

- **2026-12-12 · Grammar navigation:** Admin overview shows seven category cards. Each category has its own route, bilingual search and CEFR when available. Existing lesson URLs, aliases and prerequisite ordering remain available. Edge verified V0.4 overview → category → lesson, the separate learning path, and the category/overview at 390 px in dark mode. Backend tests passed (18); frontend lint and build passed. No database changes.

- **2026-12-12 · Knowledge V0.4 checkpoint:** imported the Product Owner ZIP into the existing app SQLite with `import-knowledge --upsert`. Validated backup `pre-import-20261212T135003900266Z-76f48fd0`. First pass inserted 677 items, updated 312 items/link orders and added 800 links. Second pass left all 1,001 review items unchanged. All 167 per-topic coverage counts and 74 prerequisite edges matched. One user, three sessions and all 26 demo items were preserved. No progress table exists in this database. Edge passed the V0.4 upgrade smoke, including Vietnamese explanations, practice, prerequisite order and the Learner review gate. The package is partial and remains `needs_review`.

- **Feature status (verified against code and tests):** 001 Foundation, 002 Account & Auth and 003 Storage/Backup are verified. 004 Editorial UI is implemented and verified; final Product Owner UI acceptance (D8) is pending. 005 is verified as a **demo slice only** (`specs/005-demo-content-flow/`, T001–T010 done, including the knowledge package v0.2 increment). 006–011 are not started: they need D3/D4 (official content schema and package) and D5–D7 (completion rules, weekly cycle, analytics). IELTS remains P1.
- **005 demo slice:** `content/foundation-sample.md` (four lessons that the Product Owner approved as development demo data) → `app.content_cli preview|import-demo` → `content_items`/`content_links` (migration `0003_demo_content`, status `demo` only) → authenticated `GET /api/demo/grammar[/{id}]` and CSRF-protected practice check → Grammar library and lesson pages. Answers are hidden until submission; no score, history or unlock is stored. Home cards still use the small `backend/app/demo.py` fixture; Vocabulary now reads the imported catalog (009).
- **Fixed during takeover:** Codex's uncommitted 005 parser failed on a prose/table mismatch for EX-03 (G06); multi-line formulas were truncated; the `Wh-word + be` formula was wrong for `Where is she?`; Georgia broke Vietnamese letters such as ế/ề/ố in headings (fixed with a unicode-range fallback); curly apostrophes failed answer matching; the storage browser-smoke assertion was flaky.
- **Verification 2026-12-11:** backend pytest 13 passed; frontend lint, typecheck and build passed; browser smoke passed 5/5 consecutive runs after the flaky-assertion fix, and again after G02 was added (13 routes, library → lesson → wrong/right practice → next lesson, MC practice, 404, narrow lesson view; dark mode checked on Home). The safe migration and import were tested on a copy of the real dev DB: a pre-migration backup was created, then 26 items and 40 links were imported, a reimport reported 26 unchanged with no conflicts, and the existing account was kept. Screenshots are in the ignored `backend/runtime/screenshots/`.
- **Startup/shutdown fix (2026-12-11):** the old `stop.ps1` killed only the process listening on a port. If it ran while the API was still starting, the uv → uvicorn → python tree survived, kept the DB lock and made the next `start.ps1` fail at the migration guard. The new `stop.ps1` matches project trees by path and arguments, sends a graceful Ctrl+Break through `scripts/console_break.py`, force-stops leftovers, verifies that the ports are free and is idempotent. `start.ps1` refuses to start when a port is busy. `scripts/lifecycle_check.py` passed: 3 start/stop cycles (one stopped mid-startup), every stop graceful, repeated stop a no-op, duplicate start refused, DB revision and accounts unchanged. Manually verified: the forced fallback, a foreign port holder (reported, not killed) and a project uvicorn on another port (left alone).

- **Knowledge package v0.2 (2026-12-11):** the Product Owner's `english_knowledge_v0_2.zip` is copied to `content/packages/english_knowledge_v0_2.json`. Use `app.content_cli preview-knowledge|import-knowledge --package <zip|json>`; a zip's SQLite copy is checked against the JSON. Migration `0004_knowledge_package` adds the kinds topic, formula, category and source, the status `needs_review`, the relations parent, formula, category, source_topic and source_context, and the `content_aliases` table. The import takes a `pre-import` backup only when something changes. All 324 items stay `needs_review`. `/api/knowledge` and its UI are Admin-only; learners see a pending-review notice. Grammar shows 135 topics in 7 groups and Tips shows 24 topics in 3 groups, ordered by `content/knowledge-taxonomy.json`. That order is **a proposal, not CEFR**. Topic pages label missing theory, formulas, examples or exercises as "Cần bổ sung"; E01–E10 have no content at all.
- **Live dev DB (2026-12-11):** migrated 0003 → 0004 with a `pre-migration` backup, then imported with a `pre-import` backup. Result: 26 demo plus 324 needs_review items, 582 links, 4 aliases, FK and integrity checks clean, 1 account and its sessions kept. A reimport from the repo copy reported everything unchanged, with no backup taken.
- **Verification (knowledge):** backend pytest 18 passed (validation; bad status, category or SQLite rejected; import, reimport and conflict; downgrade to 0003; API auth, CSRF, alias and learner 403). Frontend lint, typecheck and build passed. Browser smoke passed: library, T01 topic and practice, K21 alias redirect, S07 children, Tips gaps, learner gate, narrow view.

## Next

0. Product Owner: try Vocabulary at http://127.0.0.1:5173/vocabulary and confirm or adjust the review intervals (1/3/7/14/30/60 days), the Mastered stage (4), the stale threshold (21 days), the duplicate policy and the Admin-only gate (`specs/009-vocabulary/tasks.md` T010).
1. Product Owner: review the knowledge library at http://127.0.0.1:5173/grammar and /tips. Decisions needed:
   - Approve or reorder the taxonomy proposal.
   - Decide how to merge the overlaps T01 ~ G06-PRESENT-SIMPLE and K02 ~ G05-BE. Both are currently kept separate.
   - Review the 14 validation notes and the `needs_review` content.
2. Content: supply the missing parts flagged "Cần bổ sung" (most W, K, C, R and S topics lack formulas, examples or exercises; E01–E10 are empty). Ship them as a new package version; a changed ID is reported as a conflict until D4 defines a versioning policy.
3. Also pending: D8 UI acceptance, D3/D4 for official publication and the CMS import UI, then 006 assessment (needs D5).

## Operational notes

- Use per-command `git -c safe.directory=C:/Setup/EnglishWorkspace`; agent commits use a local identity (`-c user.name=... -c user.email=...@local`). Do not change global Git security settings.
- Use workspace-local `UV_CACHE_DIR`, `npm.cmd`, and pytest `--basetemp=.pytest-tmp`.
- Migration and restore refuse to run while the app holds its lock; `start.ps1` never creates a missing database.
- A changed manuscript item with the same ID is reported as a conflict and not imported, because no content versioning policy is approved. On a disposable dev DB, restore a backup or start fresh, then reimport.
- Actual SSD/HDD paths in `backend/.env` are still unconfirmed; the dev DB uses the default `backend/runtime/`.
