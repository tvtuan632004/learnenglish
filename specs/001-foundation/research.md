# Foundation decisions

- Keep the SQLite database under a configurable runtime directory. The current volume capacities do not prove physical media types, so no drive letter is embedded.
- Use a migration with no learning tables. Alembic's revision table is enough to verify migration infrastructure without freezing a content schema.
- Serve a tiny static demo fixture from a dedicated module and mark all learning examples Demo Content. It can be replaced when approved knowledge arrives.
- Defer authentication, authorization and CMS write actions because provisioning, recovery, roles and content schema have not been approved.
- Use local CORS for the Vite development origin only, configurable via environment settings.
