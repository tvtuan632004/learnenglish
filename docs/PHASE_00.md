# Phase 00 — environment and governance audit

## Update: 2026-12-11 (Asia/Bangkok)

The Product Owner's development directive authorizes independent Foundation V0.1 work while the Master Specification remains unavailable. A fresh recursive search under `C:\Setup` did not find `ENGLISH_WORKSPACE_MASTER_SPEC_V0.5.md`; constitution ratification remains open. No business rules or final content schema were inferred.

The current `exec_command` PowerShell launcher executed workspace reads and a temporary write/read/remove check successfully. This is a change from the earlier launcher failure; no further cause can be assigned from the generic historical `helper_unknown_error`. Plain Git status still fails due the `.git` ownership mismatch; `git -c safe.directory=C:/Setup/EnglishWorkspace status --short --branch` works without global configuration. Specify CLI 1.5.0 is present at `.tools/bin/specify.exe`; `specify integration status` returned OK with no modified or missing managed files. Python, uv, Node and `npm.cmd` executed. The prior Python version finding was for the Specify tool environment; the currently resolved `python` command reports 3.14.6. The frontend and backend use their own declared version requirements.

Foundation artifacts are under `specs/001-foundation/`. The canonical constitution remains the generated template, pending the full Master Specification. Environment and migration verification for the new app are tracked in the foundation tests and final implementation report.

Foundation execution evidence: `scripts/setup.ps1` completed, `pytest` passed 2 tests, Alembic reported `0001_foundation (head)`, and frontend lint, TypeScript checking, and production build passed. `scripts/smoke.py --browser` verified API health, SQLite migration status, CORS, demo data, the Vite page and module, 13 rendered route/viewport cases, and an offline-backend error state with Retry. Edge saved actual screenshots under `docs/screenshots/`. Long-running servers started in separate sandbox shell sessions could not be reached from another session's localhost namespace; the same-process smoke succeeded. The ordinary Windows startup script is included, but persistent detached process behavior was not observed after a sandbox tool call returned.

Date: 2026-12-10 (Asia/Bangkok). This is an evidence log for the initial execution, not a feature acceptance report.

## Recheck — 2026-12-11 (Asia/Bangkok)

**Still blocked for governance and product decisions:** `ENGLISH_WORKSPACE_MASTER_SPEC_V0.5.md` is absent from the workspace root and a recursive search under `C:\Setup` found no copy. The canonical constitution remains unratified. Do not treat the Foundation V0.1 prototype as approval of business rules, official content, storage locations, or UI direction. A separate attachment outside the workspace could not be read because automatic approval review rejected that access; the user must place any relevant specification in the workspace or explicitly authorize that attachment.

**Foundation technical recheck:** `specify integration status` is OK. `uv sync --project backend --group dev --python 3.13` and `npm.cmd --prefix frontend install --no-audit --no-fund` succeeded. From `backend/`, `uv run --group dev pytest -q --basetemp=.pytest-tmp` passed 2 tests. The Alembic upgrade, frontend lint, typecheck, and production build passed. `scripts/start.ps1` started both services; `/api/health` returned `ok` with connected database and current migration, `/api/demo` returned labeled Demo Content, and `/` plus `/grammar` returned HTTP 200 from the frontend. The smoke-test processes were stopped afterward. Visual browser review and narrow-viewport testing remain open.

**Environment workarounds needed in this recheck:** The default sandbox shell launcher failed before commands started with `helper_unknown_error: setup refresh had errors`; approved per-command escalated shell calls worked. Plain Git commands hit the repository ownership guard; use the per-command `git -c safe.directory=C:/Setup/EnglishWorkspace` exception. A default pytest run used an inaccessible system temp directory; `--basetemp=.pytest-tmp` inside the workspace passed. Running pytest from the repository root also failed to import `app`; run it from `backend/` as above. These are invocation/environment issues, not failures in the passing test run.

The historical 2026-12-10 findings below describe the state before Foundation V0.1 files and dependencies were added.

## Status

**BLOCKED for completion.** The Master Specification was not visible at the latest check. Spec Kit initialization and Codex integration passed, while Constitution ratification and Master Specification review remain open.

The attempt to ratify `.specify/memory/constitution.md` before reading the Master Specification was rejected by automatic approval review because it would violate the stated prerequisite and could persist incorrect governance rules. The file remains the generated template. No alternate write path was used.

## Verified environment

| Item | Finding | Status |
| --- | --- | --- |
| Windows | Windows NT 10.0.26300, AMD64; OS edition query denied | Available, edition unverified |
| PowerShell | 5.1.26100.10248 | Available |
| WSL | `wsl --status` reports not installed | Optional |
| Git | 2.55.0.windows.3; repository initialized in this folder; `git -c safe.directory=C:/Setup/EnglishWorkspace status --short --branch` succeeded | Available with per-command ownership exception |
| Python | 3.13.15 | Available |
| uv | 0.12.11 | Available |
| Node.js | 24.19.0 | Available |
| npm | 11.17.0 via `npm.cmd`; `npm.ps1` blocked by PowerShell execution policy | Available via `npm.cmd` |
| VS Code | 1.149.0 | Available |
| Codex CLI | 0.176.0-alpha.10 | Available |
| Specify CLI | 1.5.0, installed to workspace-local `.tools/`; project initialization completed | Available |
| Volumes | C: fixed, 998 GB total, 495 GB free; D: fixed, 4.00 TB total, 3.92 TB free | Available |
| Network | Direct TCP to github.com:443 failed in sandbox; workspace-local PyPI install succeeded only with sandbox escalation | Restricted |
| Workspace | `C:\Setup\EnglishWorkspace` exists and accepted local writes | Available |
| Ports | `netstat` showed listeners including 22, 135, 445, 5040, 5357, 7680 and several localhost ports; no app port selected | Observed |

Windows native is sufficient for current work. No WSL installation or system configuration change is required. System drive and data drive roles are plausible from the measured capacities, but the actual SSD/HDD media types were not verified; do not hardcode drive letters in application code.

## Tooling and repository actions

1. Read the supplied project instructions in full.
2. Looked for `ENGLISH_WORKSPACE_MASTER_SPEC_V0.5.md` under `C:\Setup` and the supplied attachments; no file was found.
3. Checked the current official Spec Kit documentation and Codex integration instructions. The supported integration key is `codex`, with skills under `.agents/skills/` and `$speckit-*` chat invocation. Current CLI setup supports `specify init --here --integration codex`; Python script variants are supported on Windows.
4. Installed `specify-cli==1.5.0` with `uv` into `.tools/`, using `.uv-cache/` within this workspace; `specify version` reported Windows, Python 3.13.15 and CLI 1.5.0.
5. Ran `git init`, which created `.git/`. The workspace owner is `DESKTOP-BHBHV2O\Admin`; `.git` is owned by `DESKTOP-BHBHV2O\CodexSandboxOffline`. Git's ownership guard rejected a plain status call for both identities. `git -c safe.directory=C:/Setup/EnglishWorkspace status --short --branch` succeeded. The exception applies only to that command. A global trust change was rejected by automatic approval review and was not applied.
6. The default sandbox shell launcher still fails before a command starts with `helper_unknown_error: setup refresh had errors`, even for `Get-Location` from `C:\`. Its `setup_error.json` repeats only that generic message. The ownership mismatch began at the same point in time, but the diagnostic does not prove it is the launcher failure's root cause. Authorized per-command escalated shell calls work; no sandbox policy or global security setting was changed.
7. Ran `specify init --here --force --non-interactive --integration codex --script py` with a process-local Git `safe.directory` override. The CLI reported `Project ready` and generated `.specify/` plus `.agents/skills/` without recreating the repository.
8. `specify integration status` reported `OK`, default and installed integration `codex`, zero modified or missing managed files. `specify check` found Codex CLI available. Verified all nine required skill files under `.agents/skills/` with `metadata.version: 1.5.0`.
9. Read `$speckit-constitution`'s generated instructions and resolved `constitution-template` successfully using `.specify/scripts/python/resolve_template.py`. The generated constitution is still the unfilled template; it is not claimed as ratified.
10. Rechecked the exact expected Master Specification path with `Test-Path`; it returned `False`. A fresh root listing contained only `.gitignore`, `AGENTS.md`, `README.md` and an ignored `debug.log` among files.

## Source and requirement gaps

- **Blocking:** Complete Master Specification v0.5 was not present under `C:\Setup\EnglishWorkspace` or `C:\Setup` at the latest check. The Product Owner reports adding it, so verify the exact path or attach it. It may already answer questions listed below. Do not request duplicate decisions until it is read.
- **Blocking for content design:** Original English-learning materials, or a clear statement that they will be supplied later.
- Vocabulary cycle: pass threshold, retry policy, incomplete-week handling, definition of remembered words and exact cycle time boundary.
- Authentication: session strategy, initial account provisioning and password recovery policy.
- Content management: approved content schema and import package format, after the source-material audit.
- UI: design baseline approval after a running Home, Grammar and Vocabulary prototype.
- Storage: verify actual media type and choose configurable paths for app data, raw documents and backups before runtime setup.

The project brief supplies P0/P1 boundaries and the approved stack, but it is not a substitute for the missing Master Specification. No database schema or business logic is finalized here.

## Proposed dependency order

1. Receive and read Master Specification; audit contradictions and assign requirement references.
2. Reconcile the constitution draft with the Master Specification and establish the final constitution through `$speckit-constitution`.
3. Diagnose the default sandbox launcher when more diagnostic detail is available. Continue using only approved, per-command shell access and Git ownership overrides.
4. Split the approved P0 scope into bounded feature specifications; clarify open business policies before planning affected features.
5. Audit real learning material, define taxonomy and content schema, then review logical data and API contracts.
6. Build application foundation and the representative UI prototype; obtain design approval.
7. Implement account/security and content management, then the minimum assessment engine, Grammar, Vocabulary and their shared examples.
8. Add My Learning, analytics, backup/restore and integration verification. IELTS remains P1.

## Quality and anti-bloat review

No product code or test suite was created, so no feature test can be reported as PASS. The only new dependency is the workspace-local Specify CLI and its own tool environment, both excluded from Git. Spec Kit's generated `.specify/` and `.agents/skills/` are required SDD infrastructure. No generated knowledge data, speculative tables or placeholder features were added. `README.md` is the entry point, `AGENTS.md` guides agents, this file holds evidence, and `CONSTITUTION_DRAFT.md` is temporary; remove it after the canonical constitution is ratified to avoid duplication.

## Official references

- [Spec Kit repository](https://github.com/github/spec-kit)
- [Installation guide](https://github.github.io/spec-kit/installation.html)
- [SDD quickstart](https://github.github.io/spec-kit/quickstart.html)
- [Codex integration](https://github.github.io/spec-kit/integrations/codex.html)
