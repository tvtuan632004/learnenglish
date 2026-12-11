"""Regression check for scripts/start.ps1 and scripts/stop.ps1 on the real local ports.

Runs three start/stop cycles. The first stops immediately, while the API is still starting and
not yet listening (the case that used to leave uvicorn running and break the next start).
Each cycle checks that stop frees both ports, that a second stop is a harmless no-op, and that
start refuses to run twice. The database must keep its revision and accounts throughout.
Leaves the app stopped. Usage: backend\\.venv\\Scripts\\python.exe scripts\\lifecycle_check.py
"""

import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.request import ProxyHandler, build_opener

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
from app.config import get_settings  # noqa: E402

opener = build_opener(ProxyHandler({}))


def script(name: str) -> tuple[int, str]:
    # Output goes to a file: the servers inherit the handles, so a pipe would never close.
    with tempfile.TemporaryFile() as log:
        code = subprocess.run(
            ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(ROOT / "scripts" / name)],
            cwd=ROOT, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, timeout=180,
        ).returncode
        log.seek(0)
        return code, log.read().decode("utf-8", errors="replace")


def port_free(port: int) -> bool:
    with socket.socket() as probe:
        try:
            probe.bind(("127.0.0.1", port))
            return True
        except OSError:
            return False


def wait_ready(url: str, seconds: int = 60) -> None:
    deadline = time.time() + seconds
    while time.time() < deadline:
        try:
            with opener.open(url, timeout=2) as response:
                if response.status == 200:
                    return
        except OSError:
            time.sleep(0.5)
    raise AssertionError(f"{url} did not become ready")


def database_state() -> tuple:
    path = get_settings().resolved_database_path()
    with sqlite3.connect(f"file:{path.as_posix()}?mode=ro", uri=True) as connection:
        return (connection.execute("SELECT version_num FROM alembic_version").fetchone()[0],
                connection.execute("SELECT id, username, password_hash FROM users ORDER BY id").fetchall())


def stop_and_verify(cycle: int, graceful: bool = False) -> None:
    code, output = script("stop.ps1")
    assert code == 0, f"cycle {cycle}: stop failed: {output}"
    assert not graceful or "0 forced" in output, f"cycle {cycle}: running servers were not stopped gracefully: {output}"
    assert port_free(8000) and port_free(5173), f"cycle {cycle}: ports still busy after stop: {output}"
    code, again = script("stop.ps1")
    assert code == 0 and "not running" in again, f"cycle {cycle}: second stop found leftovers: {again}"
    print(f"cycle {cycle}: {output.strip()}")


def main() -> None:
    code, output = script("stop.ps1")
    assert code == 0, f"initial stop failed: {output}"
    if not get_settings().resolved_database_path().is_file():
        raise SystemExit("Database is missing; run scripts/setup.ps1 first. This check never creates one.")
    code, output = script("start.ps1")  # applies any pending migration before the baseline
    assert code == 0, f"initial start failed: {output}"
    stop_and_verify(0)
    before = database_state()
    for cycle in (1, 2, 3):
        code, output = script("start.ps1")
        assert code == 0, f"cycle {cycle}: start failed: {output}"
        if cycle > 1:
            wait_ready("http://127.0.0.1:8000/api/health")
            wait_ready("http://127.0.0.1:5173/")
            code, output = script("start.ps1")
            assert code != 0 and "already in use" in output, f"cycle {cycle}: second start was not refused: {output}"
        stop_and_verify(cycle, graceful=cycle > 1)
    assert database_state() == before, "database revision or accounts changed"
    print("PASS: 3 start/stop cycles (one stopped mid-startup, two graceful), repeated stop, duplicate start refused, database intact")


if __name__ == "__main__":
    try:
        main()
    except AssertionError as error:
        print(f"FAIL: {error}", file=sys.stderr)
        raise SystemExit(1)
