"""Transactional, idempotent import of the approved development-only manuscript."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.backup import code_revision
from app.config import Settings
from app.database import open_existing_database
from app.demo_content import DEFAULT_SOURCE, ContentValidationError, DemoPackage, parse_manuscript
from app.models import ContentItem, ContentLink, utc_now


@dataclass(frozen=True)
class ImportPreview:
    counts: dict[str, int]
    new: tuple[str, ...]
    unchanged: tuple[str, ...]
    conflicts: tuple[str, ...]
    new_links: int

    def public(self) -> dict:
        return {"counts": self.counts, "new": list(self.new), "unchanged": list(self.unchanged), "conflicts": list(self.conflicts), "new_links": self.new_links}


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


def _compare(db: Session, package: DemoPackage) -> ImportPreview:
    rows = {item.id: item for item in db.scalars(select(ContentItem).where(ContentItem.id.in_(package.items))).all()}
    new, unchanged, conflicts = [], [], []
    for identifier, item in package.items.items():
        current = rows.get(identifier)
        if current is None:
            new.append(identifier)
        elif current.status == "demo" and current.kind == item.kind and current.content_hash == item.content_hash:
            unchanged.append(identifier)
        else:
            conflicts.append(identifier)
    existing_links = {(link.source_id, link.target_id, link.relation): link.ordinal for link in db.scalars(select(ContentLink).where(ContentLink.source_id.in_(package.items))).all()}
    wanted_links = {(link.source_id, link.target_id, link.relation): link.ordinal for link in package.links}
    for key, ordinal in existing_links.items():
        if key not in wanted_links or wanted_links[key] != ordinal:
            conflicts.append(f"link:{key[0]}:{key[2]}:{key[1]}")
    return ImportPreview(package.counts(), tuple(new), tuple(unchanged), tuple(conflicts), len(wanted_links.keys() - existing_links.keys()))


def preview(settings: Settings, source: Path = DEFAULT_SOURCE) -> ImportPreview:
    package = parse_manuscript(source)
    engine = _existing_database(settings)
    try:
        with Session(engine) as db:
            return _compare(db, package)
    finally:
        engine.dispose()


def import_demo(settings: Settings, source: Path = DEFAULT_SOURCE) -> ImportPreview:
    if source.resolve() != DEFAULT_SOURCE.resolve():
        raise ContentValidationError("Only the Product Owner-approved development manuscript may be imported")
    package = parse_manuscript(source)
    engine = _existing_database(settings)
    try:
        with Session(engine) as db, db.begin():
            result = _compare(db, package)
            if result.conflicts:
                raise ContentValidationError(f"Changed or incompatible IDs: {', '.join(result.conflicts)}")
            for identifier in result.new:
                item = package.items[identifier]
                db.add(ContentItem(id=item.id, kind=item.kind, status="demo", payload_json=json.dumps(item.payload, ensure_ascii=False, sort_keys=True), content_hash=item.content_hash, source_hash=package.source_hash, created_at=utc_now()))
            db.flush()
            existing_links = {(link.source_id, link.target_id, link.relation) for link in db.scalars(select(ContentLink).where(ContentLink.source_id.in_(package.items))).all()}
            for link in package.links:
                if (link.source_id, link.target_id, link.relation) not in existing_links:
                    db.add(ContentLink(source_id=link.source_id, target_id=link.target_id, relation=link.relation, ordinal=link.ordinal))
            return result
    except IntegrityError as error:
        raise ContentValidationError("Import conflict; database was not changed") from error
    finally:
        engine.dispose()
