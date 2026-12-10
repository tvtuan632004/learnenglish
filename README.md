# English Workspace

Personal English-learning website. The approved stack is React, TypeScript and Tailwind CSS for the frontend; Python, FastAPI, SQLite, SQLAlchemy, Alembic and FTS5 for the backend.

## Current state

Foundation V0.1 provides a local frontend, API, SQLite migration infrastructure and a small, clearly marked demo fixture. It does not contain an official knowledge base, assessments, accounts or content editing. The complete Master Specification remains unavailable; its review and constitution ratification are open gates. See [the foundation specification](specs/001-foundation/spec.md) and [Phase 00 evidence](docs/PHASE_00.md).

## Start on Windows

From PowerShell in this directory:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

Open [the local site](http://127.0.0.1:5173). The health endpoint is [here](http://127.0.0.1:8000/api/health). The start script runs both processes locally and writes logs under `backend/runtime/`.

Optional configuration: copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`. Database and media paths are relative to `backend/` unless absolute. Configure verified SSD and HDD locations as needed; no drive letters are baked into source.

## Checks

```powershell
$env:UV_CACHE_DIR = Join-Path (Get-Location) '.uv-cache'
Push-Location backend
uv run --group dev pytest -q --basetemp=.pytest-tmp
Pop-Location
uv run --project backend alembic -c backend/alembic.ini upgrade head
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run typecheck
npm.cmd --prefix frontend run build
python .\scripts\smoke.py
```

## Local tools

The Specify CLI was installed into `.tools/` using `uv`; this directory is excluded from Git. From PowerShell in the repository root:

```powershell
& '.\.tools\bin\specify.exe' version
```

The CLI reported version 1.5.0. To reproduce the workspace-local installation, set `UV_TOOL_DIR`, `UV_TOOL_BIN_DIR` and `UV_CACHE_DIR` to `.tools`, `.tools\bin` and `.uv-cache` under this repository, then run `uv tool install specify-cli==1.5.0`. Spec Kit is initialized in place with the Codex integration and Python scripts. Its nine skills are installed under `.agents/skills/`; use `$speckit-...` in Codex chat. The project constitution still needs reconciliation with the Master Specification.

The design sample uses a small API fixture labeled Demo Content. Official lesson content and its final storage schema require Product Owner review.
