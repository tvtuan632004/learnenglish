"""Local account bootstrap and recovery. Never accepts password arguments."""

import argparse
import getpass
import sys

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import create_user, hash_password, normalize_username, revoke_all_sessions
from app.config import get_settings
from app.database import open_existing_database
from app.models import User


def read_password(from_stdin: bool) -> str:
    if from_stdin:
        value = sys.stdin.readline().rstrip("\r\n")
    else:
        value = getpass.getpass("Password: ")
        if value != getpass.getpass("Confirm password: "):
            raise ValueError("Passwords do not match")
    return value


def main() -> int:
    parser = argparse.ArgumentParser(description="Local English Workspace account management")
    sub = parser.add_subparsers(dest="action", required=True)
    for action in ("create-admin", "reset-password"):
        command = sub.add_parser(action)
        command.add_argument("--username", required=True)
        command.add_argument("--password-stdin", action="store_true", help="Read one password line from stdin")
    args = parser.parse_args()
    engine = None
    try:
        username = normalize_username(args.username)
        password = read_password(args.password_stdin)
        engine = open_existing_database(get_settings().resolved_database_path())
        with Session(engine) as db, db.begin():
            if args.action == "create-admin":
                if db.scalar(select(func.count()).select_from(User)) != 0:
                    raise ValueError("Initial Admin can only be created before any account exists")
                create_user(db, username, password, "admin")
                print(f"Created Admin {username}")
            else:
                user = db.scalar(select(User).where(User.username == username))
                if user is None:
                    raise ValueError("Account not found")
                user.password_hash = hash_password(password)
                revoke_all_sessions(db, user.id)
                print(f"Password reset for {username}; old sessions revoked")
        return 0
    except (ValueError, OSError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1
    finally:
        if engine is not None:
            engine.dispose()


if __name__ == "__main__":
    raise SystemExit(main())
