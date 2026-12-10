"""Start both local services, verify HTTP integration, then shut them down."""

import json
import argparse
import subprocess
import sys
import time
import tempfile
from pathlib import Path
from urllib.error import URLError
from urllib.request import ProxyHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]
PYTHON = ROOT / "backend" / ".venv" / "Scripts" / "python.exe"
VITE = ROOT / "frontend" / "node_modules" / "vite" / "bin" / "vite.js"
opener = build_opener(ProxyHandler({}))


def get(url: str, origin: str | None = None):
    headers = {"Origin": origin} if origin else {}
    return opener.open(Request(url, headers=headers), timeout=2)


def wait_for(url: str, process: subprocess.Popen) -> None:
    for _ in range(30):
        if process.poll() is not None:
            raise RuntimeError(f"Service exited early: {url} (code {process.returncode})")
        try:
            with get(url) as response:
                if response.status == 200:
                    return
        except (URLError, TimeoutError):
            time.sleep(0.25)
    raise RuntimeError(f"Service did not become ready: {url}")


def browser_check() -> None:
    edge = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
    if not edge.exists():
        raise RuntimeError("Edge is not available for the browser check")
    output = ROOT / "backend" / "runtime" / "screenshots"  # git-ignored: avoids history bloat
    output.mkdir(parents=True, exist_ok=True)
    routes = [
        ("", "A quieter place", "home.png", "1440,900"),
        ("grammar", "Grammar, made clearer", "grammar.png", "1440,900"),
        ("vocabulary", "This week", "vocabulary.png", "1440,900"),
        ("", "A quieter place", "home-narrow.png", "500,844"),
        ("grammar/lesson", "The present simple", None, "1440,900"),
        ("vocabulary/word", "curious", None, "1440,900"),
        ("tips", "SMALL IDEAS", None, "1440,900"),
        ("ielts", "Coming soon", None, "1440,900"),
        ("my-learning", "My Learning", None, "1440,900"),
        ("content-management", "Content Management", None, "1440,900"),
        ("settings", "Content Management", "settings.png", "1440,900"),
        ("storage-backup", "Database connection", None, "1440,900"),
        ("account", "Account", None, "1440,900"),
    ]
    with tempfile.TemporaryDirectory(dir=ROOT / "backend" / "runtime") as profile:
        for route, expected, filename, size in routes:
            screenshot = output / filename if filename else None
            screenshot_args = [f"--screenshot={screenshot}"] if screenshot else []
            result = subprocess.run(
                [str(edge), "--headless=new", "--no-first-run", "--disable-gpu",
                 f"--user-data-dir={profile}", f"--window-size={size}",
                 "--virtual-time-budget=4000", *screenshot_args, "--dump-dom",
                 f"http://127.0.0.1:5173/{route}"],
                capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=30,
            )
            if result.returncode != 0 or expected not in result.stdout or (screenshot and not screenshot.exists()):
                raise RuntimeError(f"Browser check failed for /{route}: {result.stderr[-300:]}")
            if "Local service ready" not in result.stdout:
                raise RuntimeError(f"Browser did not show live API status for /{route}")
            if route == "" and "Content Management" in result.stdout:
                raise RuntimeError("Main sidebar must hold only the six learning destinations")
    print(f"PASS: Edge rendered {len(routes)} route/viewport cases with live API status")
    print(f"Screenshots: {output}")


def browser_error_check() -> None:
    edge = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
    with tempfile.TemporaryDirectory(dir=ROOT / "backend" / "runtime") as profile:
        result = subprocess.run(
            [str(edge), "--headless=new", "--no-first-run", "--disable-gpu",
             f"--user-data-dir={profile}", "--virtual-time-budget=4000", "--dump-dom",
             "http://127.0.0.1:5173/"],
            capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=30,
        )
        if result.returncode != 0 or "Could not reach the local service" not in result.stdout or "Retry" not in result.stdout:
            raise RuntimeError("Browser did not render the backend unavailable state")
    print("PASS: Browser shows unavailable backend state and retry action")


def main(with_browser: bool) -> None:
    if not PYTHON.exists() or not VITE.exists():
        raise RuntimeError("Run scripts/setup.ps1 before the smoke check")
    api = subprocess.Popen(
        [str(PYTHON), "-m", "uvicorn", "app.main:app", "--app-dir", "backend", "--host", "127.0.0.1", "--port", "8000"],
        cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
        creationflags=subprocess.CREATE_NO_WINDOW,
    )
    web = subprocess.Popen(
        ["node", str(VITE), "--host", "127.0.0.1", "--port", "5173"],
        cwd=ROOT / "frontend", stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
        creationflags=subprocess.CREATE_NO_WINDOW,
    )
    try:
        wait_for("http://127.0.0.1:8000/api/health", api)
        wait_for("http://127.0.0.1:5173/", web)
        with get("http://127.0.0.1:8000/api/health", "http://127.0.0.1:5173") as response:
            health = json.load(response)
            assert health == {"status": "ok", "database": "connected", "migration": "current"}
            assert response.headers["Access-Control-Allow-Origin"] == "http://127.0.0.1:5173"
        with get("http://127.0.0.1:8000/api/demo") as response:
            assert json.load(response)["label"] == "Demo Content"
        with get("http://127.0.0.1:5173/") as response:
            assert b"English Workspace" in response.read()
        with get("http://127.0.0.1:5173/src/main.tsx") as response:
            assert b"App" in response.read()
        print("PASS: API health, migration, CORS, demo fixture, Vite page and module")
        if with_browser:
            browser_check()
            api.terminate()
            api.wait(timeout=5)
            browser_error_check()
    finally:
        for process in (web, api):
            process.terminate()
        for process in (web, api):
            try:
                process.communicate(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.communicate(timeout=5)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser", action="store_true", help="Verify rendered routes in Chrome and save screenshots")
    arguments = parser.parse_args()
    try:
        main(arguments.browser)
    except Exception as error:
        print(f"FAIL: {error}", file=sys.stderr)
        raise SystemExit(1)
