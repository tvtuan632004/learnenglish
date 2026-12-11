"""Send Ctrl+Break to the hidden console of one English Workspace server tree (used by stop.ps1).

Windows console servers cannot be asked to exit politely with taskkill. uvicorn treats
Ctrl+Break like Ctrl+C and shuts down cleanly. Ctrl+Break is used because a process tree can
inherit "ignore Ctrl+C" from whatever launched it, while Ctrl+Break cannot be disabled that way.
Run this in a separate process: it detaches from its own console, attaches to the target's
console and signals every process attached to it.
"""

import ctypes
import sys

CTRL_BREAK_EVENT = 1


def main() -> int:
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel32.FreeConsole()
    if not kernel32.AttachConsole(int(sys.argv[1])):
        return 2
    kernel32.SetConsoleCtrlHandler(None, True)  # do not stop this helper itself
    sent = kernel32.GenerateConsoleCtrlEvent(CTRL_BREAK_EVENT, 0)
    kernel32.FreeConsole()
    return 0 if sent else 3


if __name__ == "__main__":
    raise SystemExit(main())
