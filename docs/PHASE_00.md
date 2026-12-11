# Phase 00 — environment and governance evidence

This file is an evidence log of the verified environment and how to work around its quirks. The feature order and open decisions are in `docs/roadmap.md`, and session state is in `docs/handoff.md`.

## Status (2026-12-11, Asia/Bangkok)

**Phase 00 is complete.** The Master Specification V0.5 is now in the repository as `docs/MASTER_SPEC.md`; the Product Owner supplied it from outside the workspace. The constitution v1.0.0 was ratified from it on 2026-12-11. Foundation V0.1 (`specs/001-foundation`) is complete, verified and reviewed against the constitution.

Earlier blocked states are kept in Git history: the specification was missing, and an attempt to ratify the constitution without it was rejected. No business rules were inferred while the specification was missing.

## Verified environment

| Item | Finding | Status |
| --- | --- | --- |
| Windows | Windows NT 10.0.26300, AMD64 | Available |
| PowerShell | 5.1.26100.10248; `npm.ps1` blocked by the execution policy | Use `npm.cmd` |
| WSL | Not installed | Not needed |
| Git | 2.55.0.windows.3. `.git` is owned by `CodexSandboxOffline`, so plain `git` fails the ownership check, and no global identity is configured. | Use `git -c safe.directory=C:/Setup/EnglishWorkspace ...` per command. No global configuration was changed. |
| Python / uv | Python 3.13.15 in the backend environment (the `python` on PATH is 3.14.6); uv 0.12.11 | Available |
| Node.js / npm | 24.19.0 / 11.17.0 | Available |
| Specify CLI | 1.5.0 in the workspace-local `.tools/`, with Codex integration and nine `$speckit-*` skills under `.agents/skills/`; `specify integration status` OK | Available |
| Edge | `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`, used headless by `scripts/smoke.py --browser` | Available |
| Volumes | C: 998 GB fixed (495 GB free); D: 4.00 TB fixed (3.92 TB free). The SSD/HDD media type was not verified. | Paths are configured in `.env`, never hard-coded |
| Network | Direct access to github.com:443 failed inside the sandbox; package installs needed sandbox escalation | Restricted |

## Workarounds

- **Codex sandbox:** the default shell launcher once failed with `helper_unknown_error: setup refresh had errors`. Per-command escalated shells worked, and later sessions ran normally. The cause was not identified.
- **pytest:** use a workspace-local `--basetemp=.pytest-tmp` from the repo root or `backend/`, because the system temp folder can be unreachable. The Feature 004 run from the repo root passed 10 tests on 2026-12-11.
- **Background servers:** servers started in one sandbox shell session were not reachable from another session's localhost. `scripts/smoke.py` therefore starts the servers, checks them and stops them within one process.
- **Edge browser smoke:** the same-process script uses CDP and closes Edge before deleting its temporary profile. The Feature 004 interactive run passed 12 routes, role flows, error/Retry, keyboard, theme and narrow layout on 2026-12-11.

## Spec Kit setup record

`specify-cli==1.5.0` was installed with uv into `.tools/` (cache in `.uv-cache/`), and the project was initialized in place with `specify init --here --force --non-interactive --integration codex --script py`. The constitution template was resolved with `.specify/scripts/python/resolve_template.py constitution-template --json`. There is no `.specify/extensions.yml`, so no hooks are registered.

## References

- [Spec Kit repository](https://github.com/github/spec-kit)
- [Codex integration](https://github.github.io/spec-kit/integrations/codex.html)
