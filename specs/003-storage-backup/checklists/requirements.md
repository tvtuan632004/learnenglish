# 003 requirement checklist

- [x] Consistent SQLite snapshot, validation, checksum and atomic publication are specified.
- [x] Automatic due/catch-up and 14-copy retention exclude manual/safety copies.
- [x] Pre-migration and pre-restore copies are specified, including the missing-DB recovery exception.
- [x] Missing database is reported and explicit new-install initialization is separate.
- [x] Admin role and CSRF protect backup APIs.
- [ ] Reviewer confirms actual SSD/HDD `.env` paths for their machine.
