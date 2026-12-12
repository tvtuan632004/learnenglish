"""Transactional, idempotent content import: the demo manuscript and needs_review knowledge packages."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.backup import BackupManager, code_revision
from app.config import Settings
from app.database import open_existing_database
from app.demo_content import DEFAULT_SOURCE, ContentValidationError, DemoPackage, parse_manuscript
from app.knowledge_package import parse_package
from app.models import ContentAlias, ContentItem, ContentLink, utc_now


@dataclass(frozen=True)
class ImportPreview:
    counts: dict[str, int]
    new: tuple[str, ...]
    unchanged: tuple[str, ...]
    conflicts: tuple[str, ...]
    new_links: int
    new_aliases: int = 0
    overlaps: tuple[str, ...] = ()
    backup_id: str | None = None
    updated: tuple[str, ...] = ()

    def public(self) -> dict:
        return {"counts": self.counts, "new": list(self.new), "unchanged": list(self.unchanged), "conflicts": list(self.conflicts),
                "new_links": self.new_links, "new_aliases": self.new_aliases, "possible_overlaps": list(self.overlaps), "backup_id": self.backup_id, "updated": list(self.updated)}

    @property
    def changes(self) -> bool:
        return bool(self.new or self.updated or self.new_links or self.new_aliases)


def _existing_database(settings: Settings):
    path = settings.resolved_database_path()
    if not path.is_file():
        raise FileNotFoundError(f"Configured database is missing: {path}")
    engine = open_existing_database(path)
    try:
        with engine.connect() as connection:
            revision = connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
        if revision != code_revision():
            raise ContentValidationError("Database migration is pending; run the safe migration command first")
    except Exception:
        engine.dispose()
        raise
    return engine


def _words(value: str) -> str:
    return " ".join(re.findall(r"[a-z]+", value.casefold()))


def _overlaps(db: Session, package: DemoPackage) -> tuple[str, ...]:
    """Report, without merging, package topics that cover the same subject as existing demo items."""
    lessons = {item.id: _words(json.loads(item.payload_json)["title"].split(" / ")[0]) for item in db.scalars(select(ContentItem).where(ContentItem.kind == "lesson"))}
    examples = {_words(json.loads(item.payload_json)["english"]): item.id for item in db.scalars(select(ContentItem).where(ContentItem.kind == "example", ContentItem.status == "demo"))}
    parents = {link.source_id for link in package.links if link.relation == "parent"}
    found = []
    for item in package.items.values():
        if item.kind == "topic" and item.id not in parents:
            title = _words(item.payload["title_en"])
            found += [f"{item.id} ({item.payload['title_en']}) ~ {lesson} (topic)" for lesson, words in lessons.items() if title and f" {title} " in f" {words} "]
        elif item.kind == "example" and _words(item.payload["english"]) in examples:
            found.append(f"{item.id} ~ {examples[_words(item.payload['english'])]} (same example sentence)")
    return tuple(found)


def _compare(db: Session, package: DemoPackage, upsert: bool = False) -> ImportPreview:
    rows = {item.id: item for item in db.scalars(select(ContentItem).where(ContentItem.id.in_(package.items))).all()}
    new, unchanged, conflicts, updated = [], [], [], []
    for identifier, item in package.items.items():
        current = rows.get(identifier)
        if current is None:
            new.append(identifier)
        elif current.status == item.status and current.kind == item.kind and current.content_hash == item.content_hash:
            unchanged.append(identifier)
        elif upsert and current.status == item.status == "needs_review" and current.kind == item.kind:
            updated.append(identifier)
        else:
            conflicts.append(identifier)
    existing_links = {(link.source_id, link.target_id, link.relation): link.ordinal for link in db.scalars(select(ContentLink).where(ContentLink.source_id.in_(package.items))).all()}
    wanted_links = {(link.source_id, link.target_id, link.relation): link.ordinal for link in package.links}
    for key, ordinal in existing_links.items():
        if key not in wanted_links or wanted_links[key] != ordinal:
            label = f"link:{key[0]}:{key[2]}:{key[1]}"
            if upsert and key in wanted_links and rows[key[0]].status == "needs_review":
                updated.append(label)
            else:
                conflicts.append(label)
    existing_aliases = {row.alias_id: row.item_id for row in db.scalars(select(ContentAlias).where(ContentAlias.alias_id.in_([alias for alias, _ in package.aliases])))}
    conflicts += [f"alias:{alias}" for alias, target in package.aliases if existing_aliases.get(alias, target) != target]
    conflicts += [f"alias-collides-with-item:{alias}" for alias, _ in package.aliases if db.get(ContentItem, alias) is not None]
    return ImportPreview(package.counts(), tuple(new), tuple(unchanged), tuple(conflicts), len(wanted_links.keys() - existing_links.keys()),
                         len([alias for alias, _ in package.aliases if alias not in existing_aliases]), _overlaps(db, package), updated=tuple(updated))


def _preview(settings: Settings, package: DemoPackage, upsert: bool = False) -> ImportPreview:
    engine = _existing_database(settings)
    try:
        with Session(engine) as db:
            return _compare(db, package, upsert)
    finally:
        engine.dispose()


def _apply(settings: Settings, package: DemoPackage, backup_kind: str | None, upsert: bool = False) -> ImportPreview:
    engine = _existing_database(settings)
    try:
        with Session(engine) as db:
            planned = _compare(db, package, upsert)
        if planned.conflicts:
            raise ContentValidationError(f"Changed or incompatible IDs: {', '.join(planned.conflicts)}")
        backup_id = BackupManager(settings).create_backup(backup_kind).id if backup_kind and planned.changes else None
        with Session(engine) as db, db.begin():
            db.execute(text("BEGIN IMMEDIATE"))
            result = _compare(db, package, upsert)
            if result.conflicts:
                raise ContentValidationError(f"Changed or incompatible IDs: {', '.join(result.conflicts)}")
            for identifier in result.new:
                item = package.items[identifier]
                db.add(ContentItem(id=item.id, kind=item.kind, status=item.status, payload_json=json.dumps(item.payload, ensure_ascii=False, sort_keys=True), content_hash=item.content_hash, source_hash=package.source_hash, created_at=utc_now()))
            for identifier in result.updated:
                if identifier in package.items:
                    item = package.items[identifier]
                    row = db.get(ContentItem, identifier)
                    row.payload_json = json.dumps(item.payload, ensure_ascii=False, sort_keys=True)
                    row.content_hash = item.content_hash
                    row.source_hash = package.source_hash
            db.flush()
            existing_links = {(link.source_id, link.target_id, link.relation): link for link in db.scalars(select(ContentLink).where(ContentLink.source_id.in_(package.items))).all()}
            for link in package.links:
                current = existing_links.get((link.source_id, link.target_id, link.relation))
                if current is None:
                    db.add(ContentLink(source_id=link.source_id, target_id=link.target_id, relation=link.relation, ordinal=link.ordinal))
                elif upsert:
                    current.ordinal = link.ordinal
            for alias, target in package.aliases:
                if db.get(ContentAlias, alias) is None:
                    db.add(ContentAlias(alias_id=alias, item_id=target))
            return ImportPreview(result.counts, result.new, result.unchanged, result.conflicts, result.new_links, result.new_aliases, result.overlaps, backup_id, result.updated)
    except IntegrityError as error:
        raise ContentValidationError("Import conflict; database was not changed") from error
    finally:
        engine.dispose()


def preview(settings: Settings, source: Path = DEFAULT_SOURCE) -> ImportPreview:
    return _preview(settings, parse_manuscript(source))


def import_demo(settings: Settings, source: Path = DEFAULT_SOURCE) -> ImportPreview:
    if source.resolve() != DEFAULT_SOURCE.resolve():
        raise ContentValidationError("Only the Product Owner-approved development manuscript may be imported")
    return _apply(settings, parse_manuscript(source), None)


def preview_knowledge(settings: Settings, package: Path, upsert: bool = False) -> ImportPreview:
    return _preview(settings, parse_package(package), upsert)


def import_knowledge(settings: Settings, package: Path, upsert: bool = False) -> ImportPreview:
    """Import as needs_review only, after a validated pre-import backup when anything changes."""
    return _apply(settings, parse_package(package), "pre-import", upsert)
