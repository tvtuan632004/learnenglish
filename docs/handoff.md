# Handoff

Updated: 2026-12-11 (Asia/Bangkok). Keep this file short. The active feature's `tasks.md` is the progress record; this file holds only what a new session needs to take over.

| Item | State |
| --- | --- |
| Current phase | Foundation V0.1 is complete and verified. Phase 00 governance remains open. |
| Active feature | `specs/001-foundation` (see `.specify/feature.json`) |
| Last successful checkpoint | Git commit "Foundation V0.1 checkpoint" on `master` (`git -c safe.directory=C:/Setup/EnglishWorkspace log -1`) |
| Completed tasks | T001–T010 in `specs/001-foundation/tasks.md`, re-verified on 2026-12-11 |
| In progress | None |
| Pending tasks | None inside the approved Foundation V0.1 scope |

## Test results (2026-12-11 re-run)

- From `backend/`: `uv run --group dev pytest -q --basetemp=.pytest-tmp` passed 2 tests. The only warning is Starlette's notice about the `httpx` test client.
- `alembic upgrade head` ran, and `alembic current` reports `0001_foundation (head)`.
- `npm.cmd run lint`, `typecheck` and `build` in `frontend/` all passed.
- `backend/.venv/Scripts/python.exe scripts/smoke.py --browser` passed the API, CORS, demo-content and Vite checks. Edge rendered 13 route/viewport cases and showed the offline-backend Retry state. The screenshots in `docs/screenshots/` were refreshed and visually reviewed at desktop and narrow widths.

## Known issues

- Plain `git` fails the ownership check because `.git` is owned by `CodexSandboxOffline`. Use `git -c safe.directory=C:/Setup/EnglishWorkspace ...`. No global configuration change was made.
- Run pytest from `backend/` with `--basetemp=.pytest-tmp`, because the system temp folder may be inaccessible from the sandbox.
- `npm.ps1` is blocked by the PowerShell execution policy, so use `npm.cmd`.

## Blockers

- `ENGLISH_WORKSPACE_MASTER_SPEC_V0.5.md` is still missing from `C:\Setup`. No work beyond Foundation V0.1 can be specified until it is present.
- `.specify/memory/constitution.md` is still the unfilled template. Ratifying it requires the Master Specification.

## Next action

Place the Master Specification in the repository root. Then read it, reconcile `docs/CONSTITUTION_DRAFT.md` with it, and ratify the constitution through `$speckit-constitution`. After that, split the P0 scope into features in the order given in `docs/PHASE_00.md`. Do not start the Knowledge Base or IELTS before then.

## Decisions requiring Product Owner approval

See "Source and requirement gaps" in `docs/PHASE_00.md`. They cover the Master Specification, learning materials, vocabulary-cycle rules, authentication, the content schema and import format, the UI baseline approval, and the storage locations.
