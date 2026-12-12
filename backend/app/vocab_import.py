"""Import the owner-supplied vocabulary transcription without changing the source file."""

import argparse
import hashlib
import json
import re
import unicodedata
from pathlib import Path

from sqlalchemy import text

from app.backup import BackupManager, app_run_lock, code_revision
from app.config import get_settings
from app.database import open_existing_database

HEADING = re.compile(r"^\d+\. (.+?) \((.+)\)$")


def clean(value):
    return " ".join(unicodedata.normalize("NFC", value).split())


def search_key(value):
    return "".join(char for char in unicodedata.normalize("NFD", value.casefold().replace("đ", "d")) if not unicodedata.combining(char))


def stable_id(prefix, *fields):
    key = json.dumps(fields, ensure_ascii=False).encode()
    return prefix + hashlib.sha256(key).hexdigest()[:32]


def parse_source(path):
    topics, entries, memberships = {}, {}, {}
    category = None
    rows = 0
    for number, line in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), 1):
        match = HEADING.fullmatch(line.strip())
        if match:
            english, vietnamese = map(clean, match.groups())
            category = stable_id("vt-", english.casefold())
            topics[category] = dict(id=category, english=english, vietnamese=vietnamese)
            continue
        fields = line.split("\t")
        if len(fields) != 3 or clean(fields[0]) == "Từ vựng":
            continue
        english, ipa, vietnamese = map(clean, fields)
        if not category or not english or not ipa.startswith("/") or not vietnamese:
            raise ValueError(f"Invalid vocabulary row {number}")
        rows += 1
        entry = stable_id("vw-", english.casefold(), ipa, vietnamese.casefold())
        entries.setdefault(entry, dict(id=entry, english=english, ipa=ipa, vietnamese=vietnamese,
                                       search_key=search_key(f"{english} {vietnamese}")))
        memberships.setdefault((category, entry), dict(topic_id=category, entry_id=entry, source=path.name, source_line=number))
    if not entries or {key for key, _ in memberships} != set(topics):
        raise ValueError("Source has no vocabulary or contains a topic without entries")
    return topics, entries, memberships, rows


def import_vocab(path, preview=False):
    topics, entries, memberships, rows = parse_source(path)
    stats = dict(source_rows=rows, topics=len(topics), entries=len(entries), memberships=len(memberships),
                 repeated_entry_rows=rows - len(entries), repeated_memberships=rows - len(memberships))
    if preview:
        return stats
    settings = get_settings()
    engine = open_existing_database(settings.resolved_database_path())
    try:
        with app_run_lock(settings):
            with engine.connect() as db:
                if db.execute(text("SELECT version_num FROM alembic_version")).scalar_one() != code_revision():
                    raise ValueError("Run the safe database migration first")
            backup = BackupManager(settings).create_backup("pre-import")
            BackupManager(settings).validate_backup(backup.id)
            with engine.begin() as db:
                db.execute(text("""INSERT INTO vocab_topics VALUES (:id,:english,:vietnamese)
                    ON CONFLICT(id) DO UPDATE SET english=excluded.english,vietnamese=excluded.vietnamese"""), list(topics.values()))
                db.execute(text("""INSERT INTO vocab_entries(id,english,ipa,vietnamese,search_key,status)
                    VALUES (:id,:english,:ipa,:vietnamese,:search_key,'needs_review')
                    ON CONFLICT(id) DO UPDATE SET english=excluded.english,ipa=excluded.ipa,
                        vietnamese=excluded.vietnamese,search_key=excluded.search_key"""), list(entries.values()))
                db.execute(text("""INSERT INTO vocab_memberships VALUES (:topic_id,:entry_id,:source,:source_line)
                    ON CONFLICT(topic_id,entry_id) DO UPDATE SET source=excluded.source,source_line=excluded.source_line"""), list(memberships.values()))
            return {**stats, "backup": backup.id}
    finally:
        engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("--preview", action="store_true")
    args = parser.parse_args()
    print(json.dumps(import_vocab(args.source, args.preview)))
