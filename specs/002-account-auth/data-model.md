# Auth data model

`users`: integer primary key; normalized unique username (3–32 ASCII letters, numbers, underscore or hyphen); Argon2id password hash; role `admin|learner`; creation timestamp. Password is never returned by API.

`auth_sessions`: integer primary key; user foreign key; unique SHA-256 hash of 32 random token bytes; random CSRF token; created, expires and optional revoked timestamps. The raw session token exists only in the browser cookie. Expiry is seven days from creation; logout revokes one row; reset revokes all rows for that user.
