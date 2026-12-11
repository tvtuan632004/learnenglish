# Handoff

Updated: 2026-12-11 (Asia/Bangkok). Keep this file short. The active feature's `tasks.md` is the progress record. The feature order and Product Owner decisions are in `docs/roadmap.md`.

## Active checkpoint: Feature 002

The Product Owner approved D1 and D2 and ordered 002 → 003 → 004, stopping for UI review after 004. `specs/002-account-auth` is active. T001 is complete: spec, plan, data model, API contract and checklist record the approved D1. Baseline backend tests (2) and frontend lint/typecheck passed before changes. Next: write auth tests (T002), then implement backend. Do not start 005–011.

| Item | State |
| --- | --- |
| Current phase | Governance is complete: Master Spec V0.5 is in `docs/MASTER_SPEC.md` and the constitution v1.0.0 is ratified. Foundation V0.1 is done and compliant. |
| Foundation baseline | `09aab9c` (kept unchanged as the baseline). Compliance fixes are in `d834bf5`. |
| Last successful checkpoint | The latest `master` commit: "docs: P0 roadmap, handoff, start/stop" (`git -c safe.directory=C:/Setup/EnglishWorkspace log -1`) |
| Active feature | `specs/001-foundation` is complete (T001–T011). No new feature has been created yet. |
| In progress | None |
| Next feature | 002 Account & Authentication, waiting for decision D1. 003 Storage & Backup and 004 UI baseline can start alongside it (see the roadmap). |

## Changes this session

- `docs/MASTER_SPEC.md` was added. The constitution was ratified, and `docs/CONSTITUTION_DRAFT.md` was removed because the ratified constitution replaces it.
- Foundation review fixes:
  - Health no longer creates a missing database.
  - The main sidebar has six entries, with Account, CMS and Storage reached from Settings.
  - A visible focus style was added.
  - The review is recorded in `specs/001-foundation/plan.md`.
- `docs/roadmap.md` holds the P0 dependency analysis, the 002–011 backlog and decisions D1–D9. `docs/PHASE_00.md` was trimmed to environment evidence only.
- Smoke screenshots moved to the git-ignored `backend/runtime/screenshots/`, because committing them on every run would bloat the history. `scripts/stop.ps1` was added.

## Test results (2026-12-11, final state)

- Backend pytest: 2 passed. One test covers the missing-database, pending and current health states.
- Frontend: lint, typecheck and build passed.
- Smoke with `--browser`: passed. It covered the API, CORS, demo data, 13 route and viewport cases, the six-item sidebar check and the offline Retry state.
- `scripts/start.ps1` was tested: `/api/health` returned `ok` and `/` returned 200. `scripts/stop.ps1` stopped both listeners and freed the ports.

## Known issues

- Git: use `git -c safe.directory=C:/Setup/EnglishWorkspace` with every command. No global identity is configured, so commits pass `-c user.name=... -c user.email=...`.
- Run pytest from `backend/` with `--basetemp=.pytest-tmp`, and use `npm.cmd` instead of `npm`.
- `start.ps1` runs the migration on every start, so a wrong database path would get a new empty database. This is fixed in feature 003.
- Complexity debt for feature 004:
  - `styles.css` is one 14 KB line, and Tailwind is barely used.
  - `App.tsx` holds every screen.

## Blockers

None for the next step itself. Features 005–011 need the source materials and the content schema (Knowledge Base) plus decisions D3–D7. Do not start the Knowledge Base or IELTS.

## Next action

1. Get Product Owner answers on D1 (auth) and D2 (storage paths and backup), or approval of the proposed defaults in `docs/roadmap.md`.
2. Then run `$speckit-specify` for 002 Account & Authentication and continue through the Spec Kit gates.

## Decisions requiring Product Owner approval

D1–D9 in `docs/roadmap.md`. D1 and D2 are needed first. D3 (the source materials) unlocks the Knowledge Base work.
