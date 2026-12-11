# Auth data model

`users`: integer primary key; normalized unique username (3–32 ASCII letters, numbers, underscore or hyphen); Argon2id password hash; role `admin|learner`; creation timestamp. Password is never returned by API.

`auth_sessions`: integer primary key; user foreign key; unique SHA-256 hash of 32 random token bytes; random CSRF token; created, expires and optional revoked timestamps. The raw session token exists only in the browser cookie. Expiry is seven days from creation; logout revokes one row; reset revokes all rows for that user.

Canonical field constraints for the migration and model task:

- `users.id`: integer primary key.
- `users.username`: 3–32 normalized ASCII characters, unique and required.
- `users.password_hash`: required Argon2id hash, never returned by API.
- `users.role`: required `admin|learner` value.
- `users.created_at`: required UTC timestamp.
- `auth_sessions.id`: integer primary key.
- `auth_sessions.user_id`: required foreign key to `users.id`.
- `auth_sessions.token_hash`: required unique SHA-256 hash.
- `auth_sessions.csrf_token`: required random token.
- `auth_sessions.created_at`: required UTC timestamp.
- `auth_sessions.expires_at`: required UTC timestamp, seven days after creation.
- `auth_sessions.revoked_at`: nullable UTC timestamp.
