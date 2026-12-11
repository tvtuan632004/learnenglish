# English Workspace

Personal English-learning website. The approved stack is React, TypeScript and Tailwind CSS for the frontend; Python, FastAPI, SQLite, SQLAlchemy, Alembic and FTS5 for the backend.

## Current state

Foundation V0.1 and Features 002–004 provide a local frontend, API, SQLite migrations, Admin/Learner accounts, verified database backup/restore and the Editorial UI baseline. The Feature 005 demo slice imports four Product Owner-approved demo Grammar lessons from `content/foundation-sample.md` into SQLite and shows them in Grammar with Vietnamese theory, formulas, bilingual examples and self-check practice. Vocabulary, Tips and Home still use a small fixture labelled Demo Content. There is no official knowledge base, assessment engine, progress tracking or content editor yet. Product requirements are in [the Master Specification](docs/MASTER_SPEC.md), principles in [the constitution](.specify/memory/constitution.md), and the next features and open decisions in [the roadmap](docs/roadmap.md). Session state is in [the handoff](docs/handoff.md).

## Start on Windows

From PowerShell in this directory:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start.ps1
```

For a genuinely new installation with no database, add `-NewInstallation` to the setup command. Normal setup/start refuse a missing database. A pending migration of an existing database creates a validated `pre-migration` backup first; configure `EW_BACKUP_PATH` to the verified HDD location in `backend/.env` before relying on it.

Create the first Admin locally after setup. The CLI prompts for a password without placing it in command arguments or shell history:

```powershell
Push-Location backend
uv run python -m app.cli create-admin --username yourname
Pop-Location
```

For local password recovery, run `uv run python -m app.cli reset-password --username yourname` from `backend/`. Reset revokes all existing sessions for that account. Admins can create Learner accounts from Account; public registration is disabled.

Open [the local site](http://127.0.0.1:5173). The health endpoint is [here](http://127.0.0.1:8000/api/health). `start.ps1` migrates safely, imports the demo Grammar lessons if they are missing (re-running changes nothing), then runs both processes in the background and writes logs under `backend/runtime/`. To stop them:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\stop.ps1
```

`stop.ps1` finds this project's server process trees (uv/npm launchers included) by their paths, asks them to shut down with Ctrl+Break, force-stops only what is left after 10 seconds, and reports success only when both ports are free. It is safe to run repeatedly and never touches other Python or Node programs. `start.ps1` refuses to start while either port is in use.

Optional configuration: copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`. Database and media paths are relative to `backend/` unless absolute. Configure verified SSD and HDD locations as needed; no drive letters are baked into source.

## Checks

```powershell
$env:UV_CACHE_DIR = Join-Path (Get-Location) '.uv-cache'
Push-Location backend
uv run --group dev pytest -q --basetemp=.pytest-tmp
uv run python -m app.content_cli preview   # validate the manuscript and diff it against the DB
uv run python -m app.content_cli preview-knowledge --package ..\content\packages\english_knowledge_v0_2.json   # validate and diff a knowledge package
uv run python -m app.content_cli import-knowledge --package ..\content\packages\english_knowledge_v0_2.json    # back up, then import as needs_review
Pop-Location
uv run --project backend alembic -c backend/alembic.ini upgrade head
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run typecheck
npm.cmd --prefix frontend run build
backend\.venv\Scripts\python.exe .\scripts\smoke.py --browser   # screenshots go to backend/runtime/screenshots
backend\.venv\Scripts\python.exe .\scripts\lifecycle_check.py   # real start/stop on ports 8000/5173; leaves the app stopped
```

## Local tools

The Specify CLI was installed into `.tools/` using `uv`; this directory is excluded from Git. From PowerShell in the repository root:

```powershell
& '.\.tools\bin\specify.exe' version
```

The CLI reported version 1.5.0. To reproduce the workspace-local installation, set `UV_TOOL_DIR`, `UV_TOOL_BIN_DIR` and `UV_CACHE_DIR` to `.tools`, `.tools\bin` and `.uv-cache` under this repository, then run `uv tool install specify-cli==1.5.0`. Spec Kit is initialized in place with the Codex integration and Python scripts. Its nine skills are installed under `.agents/skills/`; use `$speckit-...` in Codex chat.

The design sample uses a small API fixture labeled Demo Content. Official lesson content and its final storage schema require Product Owner review.
