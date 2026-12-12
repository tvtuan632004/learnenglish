"""Start disposable local services, verify integration, then shut them down."""

import argparse
import json
import os
import secrets
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.error import URLError
from urllib.request import ProxyHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
PYTHON = BACKEND / ".venv" / "Scripts" / "python.exe"
VITE = ROOT / "frontend" / "node_modules" / "vite" / "bin" / "vite.js"
opener = build_opener(ProxyHandler({}))


def free_port() -> int:
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        return listener.getsockname()[1]


def get(url: str, origin: str | None = None):
    headers = {"Origin": origin} if origin else {}
    return opener.open(Request(url, headers=headers), timeout=2)


def wait_for(url: str, process: subprocess.Popen) -> None:
    for _ in range(40):
        if process.poll() is not None:
            detail = process.stderr.read().decode(errors="replace")[-600:] if process.stderr else ""
            raise RuntimeError(f"Service exited early: {url} (code {process.returncode}): {detail}")
        try:
            with get(url) as response:
                if response.status == 200:
                    return
        except (URLError, TimeoutError):
            time.sleep(0.25)
    raise RuntimeError(f"Service did not become ready: {url}")


def main(with_browser: bool, upgrade_package: Path | None = None) -> None:
    if not PYTHON.exists() or not VITE.exists():
        raise RuntimeError("Run scripts/setup.ps1 before the smoke check")
    runtime = BACKEND / "runtime"
    runtime.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=runtime, ignore_cleanup_errors=True) as temporary:
        database = Path(temporary) / "smoke.sqlite3"
        api_port, web_port = free_port(), free_port()
        api_url = f"http://127.0.0.1:{api_port}"
        web_url = f"http://127.0.0.1:{web_port}"
        password = secrets.token_urlsafe(24) + "aA1!"
        learner_password = secrets.token_urlsafe(24) + "aA1!"
        env = {**os.environ, "EW_DATABASE_PATH": str(database), "EW_BACKUP_PATH": str(Path(temporary) / "backups"), "EW_MEDIA_PATH": str(Path(temporary) / "media"), "EW_CORS_ORIGIN": web_url, "EW_API_TARGET": api_url}
        smoke_env = ROOT / "frontend" / ".env.smoke"
        if smoke_env.exists():
            raise RuntimeError("frontend/.env.smoke already exists; refusing to overwrite it")
        smoke_env.write_text(f"EW_API_TARGET={api_url}\n", encoding="utf-8")
        subprocess.run(
            [str(PYTHON), "-m", "alembic", "-c", "backend/alembic.ini", "upgrade", "head"],
            cwd=ROOT, env=env, check=True, capture_output=True,
        )
        subprocess.run([str(PYTHON), "-m", "app.content_cli", "import-demo"], cwd=BACKEND, env=env, check=True, capture_output=True)
        package = ROOT / "content" / "packages" / "english_knowledge_v0_2.json"
        subprocess.run([str(PYTHON), "-m", "app.content_cli", "import-knowledge", "--package", str(package)], cwd=BACKEND, env=env, check=True, capture_output=True)
        subprocess.run([str(PYTHON), "-m", "app.vocab_import"], cwd=BACKEND, env=env, check=True, capture_output=True)
        if upgrade_package:
            for attempt in range(2):
                upgrade = subprocess.run(
                    [str(PYTHON), "-m", "app.content_cli", "import-knowledge", "--upsert", "--package", str(upgrade_package)],
                    cwd=BACKEND, env=env, check=True, capture_output=True,
                )
                result = json.loads(upgrade.stdout)
                assert not result["conflicts"]
                if attempt:
                    assert not (result["new"] or result["updated"] or result["new_links"] or result["new_aliases"] or result["backup_id"])
        subprocess.run(
            [str(PYTHON), "-m", "app.cli", "create-admin", "--username", "smoke_admin", "--password-stdin"],
            cwd=BACKEND, env=env, input=password + "\n", text=True, check=True, capture_output=True,
        )
        api_log = open(runtime / "smoke-api.err.log", "wb")
        api = subprocess.Popen(
            [str(PYTHON), "-m", "uvicorn", "app.main:app", "--app-dir", "backend", "--host", "127.0.0.1", "--port", str(api_port)],
            cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=api_log,
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
        api_log.close()
        web_log = open(runtime / "smoke-web.err.log", "wb")
        web = subprocess.Popen(
            ["node", str(VITE), "--host", "127.0.0.1", "--port", str(web_port), "--strictPort", "--mode", "smoke"],
            cwd=ROOT / "frontend", stdout=subprocess.DEVNULL, stderr=web_log,
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
        web_log.close()
        try:
            wait_for(f"{api_url}/api/health", api)
            wait_for(f"{web_url}/", web)
            with get(f"{api_url}/api/health", web_url) as response:
                assert json.load(response) == {"status": "ok", "database": "connected", "migration": "current"}
                assert response.headers["Access-Control-Allow-Origin"] == web_url
                assert response.headers["Access-Control-Allow-Credentials"] == "true"
            with get(f"{api_url}/api/demo") as response:
                assert json.load(response)["label"] == "Demo Content"
            with get(f"{web_url}/") as response:
                assert b"English Workspace" in response.read()
            print("PASS: API health, migration, credentialed CORS, demo fixture and Vite page")
            if with_browser:
                browser_env = {
                    **env, "EW_SMOKE_WEB_URL": web_url, "EW_SMOKE_PROFILE_DIR": str(Path(temporary) / "edge-profile"),
                    "EW_SMOKE_CDP_PORT": str(free_port()),
                    "EW_SMOKE_USERNAME": "smoke_admin", "EW_SMOKE_PASSWORD": password,
                    "EW_SMOKE_LEARNER_PASSWORD": learner_password,
                    "EW_SMOKE_KNOWLEDGE_UPGRADE": upgrade_package.name if upgrade_package else "",
                }
                result = subprocess.run(
                    ["node", "scripts/browser-smoke.mjs"], cwd=ROOT / "frontend", env=browser_env,
                    capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=90,
                )
                if result.returncode:
                    raise RuntimeError(f"Browser flow failed: {result.stderr[-3000:]}")
                print(result.stdout.strip())
        finally:
            for process in (web, api):
                process.terminate()
            for process in (web, api):
                try:
                    process.communicate(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.communicate(timeout=5)
            smoke_env.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser", action="store_true", help="Verify interactive flows in local Edge")
    parser.add_argument("--upgrade-package", type=Path, help="Import a knowledge checkpoint over the baseline in the smoke database")
    arguments = parser.parse_args()
    try:
        main(arguments.browser, arguments.upgrade_package.resolve() if arguments.upgrade_package else None)
    except Exception as error:
        print(f"FAIL: {error}", file=sys.stderr)
        raise SystemExit(1)
