# Feature Specification: Account & Authentication

**Feature**: 002 | **Created**: 2026-12-11 | **Status**: D1 approved by Product Owner

## Scope and user stories

### US1 — Local bootstrap and recovery (P1)

A local operator creates the first Admin and resets an account password using a CLI that never accepts passwords in command arguments. No public registration exists.

**Acceptance**: bootstrap succeeds once; a second bootstrap is rejected; reset changes the password and revokes every older session.

### US2 — Sign in and out (P1)

Admin and Learner sign in through the local website, receive a seven-day session, inspect their account and sign out. Logout revokes only the current session. Expired/revoked sessions cannot be reused.

**Acceptance**: invalid credentials create no session; repeated failures are rate limited; a valid login sets an HttpOnly, SameSite cookie; logout and expiry yield 401 on the same cookie.

### US3 — Backend authorization (P1)

An Admin can provision Learner accounts. A Learner cannot call Admin endpoints, including by direct HTTP request. State-changing cookie requests require a session-specific CSRF header.

**Acceptance**: Admin creation returns a Learner account; Learner receives 403; missing or wrong CSRF yields 403; no registration endpoint is exposed.

## Requirements

- **FR-001**: Store users and revocable sessions in SQLite through SQLAlchemy and Alembic. Passwords MUST use Argon2id hashes, with no plaintext persisted or logged.
- **FR-002**: First Admin creation and password reset MUST be local CLI operations. Bootstrap MUST fail when any user already exists; passwords MUST not be command-line arguments.
- **FR-003**: Sessions MUST expire seven days after login, be individually revocable, and be revoked on logout; password reset MUST revoke all existing sessions for that user.
- **FR-004**: Backend MUST require an authenticated session for account routes and Admin role for user provisioning. No public registration, OAuth, OTP or email verification.
- **FR-005**: Cookie authentication MUST use HttpOnly, SameSite=Strict cookies and CSRF protection for mutations. Login failures MUST be rate limited.
- **FR-006**: The local start script MUST bind API and frontend to `127.0.0.1` by default. Credentials and tokens MUST not be hardcoded.
- **FR-007**: The frontend MUST provide login, account and logout flows with loading and error states and preserve the session across reload.

## Success criteria

- **SC-001**: AC-01 is demonstrated by API tests for failed login, logout and Learner denial from Admin API.
- **SC-002**: API tests verify seven-day expiry, single-session logout, all-session reset, CSRF and throttling.
- **SC-003**: Browser smoke verifies login UI, authenticated session and logout flow.

## Boundaries and clarification record

D1 is fully answered in the Product Owner message. The CLI creates the first Admin and resets passwords. Admin provisioning creates Learners only; a second Admin provisioning policy is outside 002. No learner progress tables exist yet, so AC-12 data isolation is a later feature test. Local HTTP cookies use `Secure=false`; any future HTTPS or non-local exposure needs a separate security review. No remaining clarification blocks this feature.
