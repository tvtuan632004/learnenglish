"""Local account and session rules; no hosted identity provider."""

import hashlib
import re
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from threading import Lock
from time import monotonic

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models import AuthSession, User, utc_now

SESSION_LIFETIME = timedelta(days=7)
SESSION_COOKIE = "ew_session"
PASSWORD_HASHER = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=2)
USERNAME_PATTERN = re.compile(r"^[a-z][a-z0-9_-]{2,31}$")
_failures: dict[str, list[float]] = {}
_failures_lock = Lock()


def normalize_username(value: str) -> str:
    username = value.strip().lower()
    if not USERNAME_PATTERN.fullmatch(username):
        raise ValueError("Username must be 3–32 ASCII letters, digits, _ or -, starting with a letter.")
    return username


def hash_password(password: str) -> str:
    if len(password) < 12 or len(password) > 1024:
        raise ValueError("Password must be between 12 and 1024 characters.")
    return PASSWORD_HASHER.hash(password)


def verify_password(stored: str, candidate: str) -> bool:
    try:
        return PASSWORD_HASHER.verify(stored, candidate)
    except (VerifyMismatchError, ValueError):
        return False


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("ascii")).hexdigest()


def as_utc(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def create_user(db: Session, username: str, password: str, role: str) -> User:
    if role not in ("admin", "learner"):
        raise ValueError("Unsupported role")
    user = User(username=normalize_username(username), password_hash=hash_password(password), role=role)
    db.add(user)
    db.flush()
    return user


def create_session(db: Session, user: User) -> tuple[str, AuthSession]:
    raw = secrets.token_urlsafe(32)
    now = utc_now()
    session = AuthSession(
        user_id=user.id, token_hash=token_hash(raw), csrf_token=secrets.token_urlsafe(32),
        created_at=now, expires_at=now + SESSION_LIFETIME,
    )
    db.add(session)
    db.flush()
    return raw, session


@dataclass
class Identity:
    user: User
    session: AuthSession


def find_identity(db: Session, raw: str | None) -> Identity | None:
    if not raw:
        return None
    session = db.scalar(select(AuthSession).where(AuthSession.token_hash == token_hash(raw)))
    if session is None or session.revoked_at is not None or as_utc(session.expires_at) <= utc_now():
        return None
    user = db.get(User, session.user_id)
    return Identity(user, session) if user else None


def revoke_all_sessions(db: Session, user_id: int) -> None:
    db.execute(update(AuthSession).where(AuthSession.user_id == user_id, AuthSession.revoked_at.is_(None)).values(revoked_at=utc_now()))


def rate_limited(key: str) -> bool:
    now = monotonic()
    with _failures_lock:
        recent = [stamp for stamp in _failures.get(key, []) if now - stamp < 900]
        _failures[key] = recent
        return len(recent) >= 5


def record_failure(key: str) -> None:
    with _failures_lock:
        _failures.setdefault(key, []).append(monotonic())


def clear_failures(key: str) -> None:
    with _failures_lock:
        _failures.pop(key, None)
