# UI verification

With existing dependencies installed, run `backend/.venv/Scripts/python.exe -m pytest backend/tests -q --basetemp=.pytest-tmp`, then `npm run lint`, `npm run typecheck` and `npm run build` in `frontend/`. From the repository root run `backend/.venv/Scripts/python.exe scripts/smoke.py --browser`. The smoke flow uses disposable credentials, database and local ports; screenshots are placed in ignored `backend/runtime/screenshots/`.

Review `auth-login.png`, `home.png`, `grammar.png`, `vocabulary.png`, `storage.png`, `home-dark.png`, `home-narrow.png` and `storage-narrow.png`. Verify the primary navigation has six entries, demo labels are visible, the narrow menu closes, dark mode and focus are readable, and no screen scrolls horizontally. The Product Owner review remains open until they inspect the screenshots.
