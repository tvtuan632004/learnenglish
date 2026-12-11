"""Cookie session endpoints with backend role and CSRF enforcement."""

import hmac
from collections.abc import Iterator

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import (
    SESSION_COOKIE, SESSION_LIFETIME, Identity, clear_failures, create_session,
    create_user, find_identity, normalize_username, rate_limited, record_failure,
    verify_password,
)
from app.config import get_settings
from app.database import open_existing_database
from app.models import User, utc_now

router = APIRouter(prefix="/api")


class Credentials(BaseModel):
    username: str
    password: str


class PublicUser(BaseModel):
    id: int
    username: str
    role: str


def db_session() -> Iterator[Session]:
    engine = open_existing_database(get_settings().resolved_database_path())
    try:
        with Session(engine) as db:
            yield db
    finally:
        engine.dispose()


def current_identity(request: Request, db: Session = Depends(db_session)) -> Identity:
    identity = find_identity(db, request.cookies.get(SESSION_COOKIE))
    if identity is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    return identity


def require_csrf(identity: Identity = Depends(current_identity), x_csrf_token: str | None = Header(default=None)) -> Identity:
    if not x_csrf_token or not hmac.compare_digest(x_csrf_token, identity.session.csrf_token):
        raise HTTPException(status_code=403, detail="Invalid CSRF token")
    return identity


def admin_identity(identity: Identity = Depends(require_csrf)) -> Identity:
    if identity.user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return identity


def admin_read_identity(identity: Identity = Depends(current_identity)) -> Identity:
    if identity.user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return identity


def identity_payload(identity: Identity) -> dict:
    return {"user": PublicUser.model_validate(identity.user, from_attributes=True).model_dump(), "csrf_token": identity.session.csrf_token}


@router.post("/auth/login")
def login(credentials: Credentials, request: Request, response: Response, db: Session = Depends(db_session)) -> dict:
    username = credentials.username.strip().lower()
    key = f"{request.client.host if request.client else 'local'}:{username}"
    if rate_limited(key):
        raise HTTPException(status_code=429, detail="Too many attempts. Try again later.")
    user = db.scalar(select(User).where(User.username == username))
    if user is None or not verify_password(user.password_hash, credentials.password):
        record_failure(key)
        raise HTTPException(status_code=401, detail="Invalid credentials")
    clear_failures(key)
    raw, session = create_session(db, user)
    db.commit()
    response.set_cookie(
        SESSION_COOKIE, raw, max_age=int(SESSION_LIFETIME.total_seconds()),
        httponly=True, samesite="strict", secure=False, path="/api",
    )
    return identity_payload(Identity(user, session))


@router.get("/auth/me")
def me(identity: Identity = Depends(current_identity)) -> dict:
    return identity_payload(identity)


@router.post("/auth/logout", status_code=204)
def logout(response: Response, identity: Identity = Depends(require_csrf), db: Session = Depends(db_session)) -> None:
    identity.session.revoked_at = utc_now()
    db.commit()
    response.delete_cookie(SESSION_COOKIE, path="/api", samesite="strict")


@router.post("/admin/users", status_code=201, response_model=PublicUser)
def create_learner(credentials: Credentials, _admin: Identity = Depends(admin_identity), db: Session = Depends(db_session)) -> User:
    try:
        username = normalize_username(credentials.username)
        if db.scalar(select(User.id).where(User.username == username)) is not None:
            raise HTTPException(status_code=409, detail="Username already exists")
        user = create_user(db, username, credentials.password, "learner")
        db.commit()
        return user
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="Username already exists") from error
