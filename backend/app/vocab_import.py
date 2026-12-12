"""Import the owner-supplied vocabulary list (content/sources/vocab.txt) as needs_review entries.

The source is read, never modified. Topic headings look like ``1. Employment (Công việc)`` and rows are
``word<TAB>/ipa/<TAB>Vietnamese meaning``; page text, adverts and table headers are ignored.

One entry is one word with one meaning: the same word and meaning repeated in several topics (even with a
differently written IPA) becomes one entry with several topic memberships, while the same word with a
different meaning stays a separate entry. Upserts are keyed by stable IDs; nothing is deleted, and enrichment
stored in ``details`` by later packages is preserved.

    uv run python -m app.vocab_import --preview
    uv run python -m app.vocab_import [path/to/vocab.txt]
"""

import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

from sqlalchemy import text

from app.backup import BackupManager, code_revision
from app.config import Settings, get_settings
from app.database import open_existing_database
from app.demo_content import ROOT
from app.vocabulary import clean, fold, search_key

SOURCE = ROOT / "content" / "sources" / "vocab.txt"
HEADING = re.compile(r"(\d+)\. (.+?) \((.+)\)")
HEADER_ROW = "từ vựng"


def topic_id(english: str) -> str:
    return "vt-" + re.sub(r"[^a-z0-9]+", "-", english.casefold()).strip("-")


def entry_id(english: str, vietnamese: str) -> str:
    key = json.dumps([fold(english), fold(vietnamese)], ensure_ascii=False).encode()
    return "vw-" + hashlib.sha256(key).hexdigest()[:16]


def parse_source(path: Path) -> dict:
    topics, entries, memberships = {}, {}, {}
    current, rows, header_rows = None, 0, 0
    for number, line in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), 1):
        if match := HEADING.fullmatch(line.strip()):
            ordinal, english, vietnamese = int(match[1]), clean(match[2]), clean(match[3])
            current = topic_id(english)
            if current in topics:
                raise ValueError(f"Line {number}: topic {english!r} appears twice")
            topics[current] = dict(id=current, english=english, vietnamese=vietnamese, ordinal=ordinal)
            continue
        fields = line.split("\t")
        if len(fields) != 3:
            continue
        english, ipa, vietnamese = map(clean, fields)
        if fold(english) == HEADER_ROW:
            header_rows += 1
            continue
        if current is None or not english or not vietnamese or not ipa.startswith("/"):
            raise ValueError(f"Line {number}: not a vocabulary row inside a topic")
        rows += 1
        key = entry_id(english, vietnamese)
        entry = entries.setdefault(key, dict(id=key, english=english, ipa=ipa, vietnamese=vietnamese,
                                              search_key=search_key(f"{english} {vietnamese}"), ipa_variants=[]))
        if ipa != entry["ipa"] and ipa not in entry["ipa_variants"]:
            entry["ipa_variants"].append(ipa)
        memberships.setdefault((current, key), dict(topic_id=current, entry_id=key, source=path.name, source_line=number))
    empty = set(topics) - {topic for topic, _ in memberships}
    if not entries or empty:
        raise ValueError(f"Source has no vocabulary or topics without rows: {sorted(empty)}")
    words = Counter(fold(entry["english"]) for entry in entries.values())
    stats = dict(source_rows=rows, table_headers=header_rows, topics=len(topics), entries=len(entries),
                 memberships=len(memberships), merged_rows=rows - len(entries),
                 repeated_in_same_topic=rows - len(memberships),
                 entries_with_ipa_variants=sum(1 for entry in entries.values() if entry["ipa_variants"]),
                 words_with_several_meanings=sum(1 for count in words.values() if count > 1),
                 distinct_words=len(words))
    return dict(topics=topics, entries=entries, memberships=memberships, stats=stats)


def _plan(db, parsed: dict) -> dict:
    """Rows to insert or update; existing rows absent from the source are kept and only counted."""
    old_topics = {row.id: row for row in db.execute(text("SELECT * FROM vocab_topics"))}
    old_entries = {row.id: row for row in db.execute(text("SELECT * FROM vocab_entries"))}
    old_links = {(row.topic_id, row.entry_id): row for row in db.execute(text("SELECT * FROM vocab_memberships"))}
    topics = [topic for topic in parsed["topics"].values() if topic["id"] not in old_topics
              or (old_topics[topic["id"]].english, old_topics[topic["id"]].vietnamese, old_topics[topic["id"]].ordinal) != (topic["english"], topic["vietnamese"], topic["ordinal"])]
    entries = []
    for entry in parsed["entries"].values():
        old = old_entries.get(entry["id"])
        details = json.loads(old.details) if old else {}
        merged = {**details, "ipa_variants": entry["ipa_variants"]} if entry["ipa_variants"] else {k: v for k, v in details.items() if k != "ipa_variants"}
        if old and (old.english, old.ipa, old.vietnamese, old.search_key) == (entry["english"], entry["ipa"], entry["vietnamese"], entry["search_key"]) and merged == details:
            continue
        entries.append({**{key: entry[key] for key in ("id", "english", "ipa", "vietnamese", "search_key")}, "details": json.dumps(merged, ensure_ascii=False)})
    links = [link for key, link in parsed["memberships"].items() if key not in old_links
             or (old_links[key].source, old_links[key].source_line) != (link["source"], link["source_line"])]
    return dict(topics=topics, entries=entries, links=links,
                new_entries=sum(1 for entry in entries if entry["id"] not in old_entries),
                kept_outside_source=len(set(old_entries) - set(parsed["entries"])))


def import_vocab(settings: Settings, path: Path = SOURCE, preview: bool = False) -> dict:
    parsed = parse_source(path)
    engine = open_existing_database(settings.resolved_database_path())
    try:
        with engine.connect() as db:
            if db.execute(text("SELECT version_num FROM alembic_version")).scalar_one() != code_revision():
                raise ValueError("Run the safe database migration first")
            plan = _plan(db, parsed)
        summary = {**parsed["stats"], "changed_topics": len(plan["topics"]), "new_entries": plan["new_entries"],
                   "updated_entries": len(plan["entries"]) - plan["new_entries"], "changed_memberships": len(plan["links"]),
                   "kept_outside_source": plan["kept_outside_source"], "backup": None}
        if preview or not (plan["topics"] or plan["entries"] or plan["links"]):
            return summary
        manager = BackupManager(settings)
        backup = manager.create_backup("pre-import")
        manager.validate_backup(backup.id)
        with engine.begin() as db:
            if plan["topics"]:
                db.execute(text("""INSERT INTO vocab_topics VALUES (:id,:english,:vietnamese,:ordinal) ON CONFLICT(id) DO UPDATE
                    SET english=excluded.english, vietnamese=excluded.vietnamese, ordinal=excluded.ordinal"""), plan["topics"])
            if plan["entries"]:
                db.execute(text("""INSERT INTO vocab_entries(id,english,ipa,vietnamese,search_key,status,details)
                    VALUES (:id,:english,:ipa,:vietnamese,:search_key,'needs_review',:details) ON CONFLICT(id) DO UPDATE
                    SET english=excluded.english, ipa=excluded.ipa, vietnamese=excluded.vietnamese,
                        search_key=excluded.search_key, details=excluded.details"""), plan["entries"])
            if plan["links"]:
                db.execute(text("""INSERT INTO vocab_memberships VALUES (:topic_id,:entry_id,:source,:source_line)
                    ON CONFLICT(topic_id,entry_id) DO UPDATE SET source=excluded.source, source_line=excluded.source_line"""), plan["links"])
        return {**summary, "backup": backup.id}
    finally:
        engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Import vocab.txt as needs_review vocabulary")
    parser.add_argument("source", type=Path, nargs="?", default=SOURCE)
    parser.add_argument("--preview", action="store_true", help="Report counts and planned changes without writing")
    args = parser.parse_args()
    print(json.dumps(import_vocab(get_settings(), args.source, args.preview), ensure_ascii=False))
