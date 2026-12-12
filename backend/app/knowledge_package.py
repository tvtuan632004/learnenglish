"""Validate an English knowledge package (knowledge.json, or its zip) for needs_review import.

The package keeps its stable IDs, parent tree, aliases and source references. Its SQLite copy,
when present in the zip, is re-checked (integrity, foreign keys) and must match the JSON.
Grouping and order come from content/knowledge-taxonomy.json, which is data, not code.
"""

from __future__ import annotations

import hashlib
import json
import sqlite3
import tempfile
import zipfile
from pathlib import Path

from app.demo_content import ROOT, ContentItem, ContentLink, ContentValidationError, DemoPackage

TAXONOMY = ROOT / "content" / "knowledge-taxonomy.json"
TABLES = ("metadata", "sources", "knowledge", "formulas", "examples", "knowledge_sources", "aliases", "exercises", "validation_notes")
SOURCE_RELATIONS = {"topic_reference": "source_topic", "context_only": "source_context", "reference_index_or_excerpt": "source_context"}
STATUS = "needs_review"


def _read(path: Path) -> tuple[bytes, bytes | None]:
    """Return knowledge.json bytes and, for a zip, its knowledge.sqlite3 bytes."""
    if zipfile.is_zipfile(path):
        with zipfile.ZipFile(path) as archive:
            names = {Path(name).name: name for name in archive.namelist() if not name.endswith("/")}
            if "knowledge.json" not in names:
                raise ContentValidationError("Package zip has no knowledge.json")
            database = archive.read(names["knowledge.sqlite3"]) if "knowledge.sqlite3" in names else None
            return archive.read(names["knowledge.json"]), database
    return path.read_bytes(), None


def _check_sqlite(database: bytes, data: dict) -> None:
    with tempfile.TemporaryDirectory() as folder:
        copy = Path(folder) / "knowledge.sqlite3"
        copy.write_bytes(database)
        connection = sqlite3.connect(f"{copy.as_uri()}?mode=ro", uri=True)
        try:
            if connection.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise ContentValidationError("Package SQLite failed integrity_check")
            if connection.execute("PRAGMA foreign_key_check").fetchall():
                raise ContentValidationError("Package SQLite failed foreign_key_check")
            for table in (*TABLES[1:], *(("knowledge_relationships",) if "knowledge_relationships" in data else ())):
                columns = [row[1] for row in connection.execute(f"PRAGMA table_info({table})")]
                rows = sorted(tuple(row) for row in connection.execute(f"SELECT * FROM {table}"))
                if rows != sorted(tuple(entry.get(column) for column in columns) for entry in data[table]):
                    raise ContentValidationError(f"Package SQLite and JSON disagree on {table}")
        finally:
            connection.close()


def parse_package(path: Path, taxonomy_path: Path = TAXONOMY) -> DemoPackage:
    raw, database = _read(path)
    try:
        data = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise ContentValidationError(f"knowledge.json is not valid UTF-8 JSON: {error}") from error
    if not isinstance(data, dict) or any(not isinstance(data.get(table), list if table != "metadata" else dict) for table in TABLES):
        raise ContentValidationError(f"Package must contain {', '.join(TABLES)}")
    if database is not None:
        _check_sqlite(database, data)
    taxonomy = json.loads(taxonomy_path.read_text(encoding="utf-8"))["categories"]
    category_ids = {entry["code"]: f"CAT-{entry['code']}" for entry in taxonomy}

    items: dict[str, ContentItem] = {}
    links: list[ContentLink] = []

    def add(identifier: str, kind: str, payload: dict) -> None:
        if not isinstance(identifier, str) or not identifier.strip() or len(identifier) > 64:
            raise ContentValidationError(f"Invalid {kind} ID: {identifier!r}")
        if identifier in items:
            raise ContentValidationError(f"Duplicate content ID: {identifier}")
        items[identifier] = ContentItem(identifier, kind, payload, STATUS)

    def need(entry: dict, *fields: str) -> None:
        missing = [field for field in fields if not str(entry.get(field) or "").strip()]
        if missing:
            raise ContentValidationError(f"{entry.get('id') or entry.get('knowledge_id')}: missing {', '.join(missing)}")

    for order, entry in enumerate(taxonomy):
        add(category_ids[entry["code"]], "category", {"code": entry["code"], "area": entry["area"], "title_en": entry["title_en"], "title_vi": entry["title_vi"], "order": order})
    for source in data["sources"]:
        need(source, "id", "name", "url")
        add(source["id"], "source", {key: source.get(key) for key in ("name", "url", "scope", "author")})

    notes: dict[str, list[dict]] = {}
    knowledge = {entry.get("id"): entry for entry in data["knowledge"]}
    for note in data["validation_notes"]:
        need(note, "id", "knowledge_id", "note")
        if note["knowledge_id"] not in knowledge:
            raise ContentValidationError(f"Validation note {note['id']} points to a missing topic")
        notes.setdefault(note["knowledge_id"], []).append({"id": note["id"], "note": note["note"], "status": note.get("status")})

    dependencies: dict[str, set[str]] = {key: set() for key in knowledge}
    related: dict[str, list[str]] = {}
    relationships = data.get("knowledge_relationships", [])
    seen_relationships = set()
    for row in relationships:
        source, target, relation = (row.get(key) for key in ("knowledge_id", "related_id", "relation"))
        key = (source, target, relation)
        if source not in knowledge or target not in knowledge or source == target or relation not in {"related", "prerequisite"} or key in seen_relationships:
            raise ContentValidationError(f"Invalid knowledge relationship: {row}")
        seen_relationships.add(key)
        if relation == "prerequisite":
            dependencies[source].add(target)
            links.append(ContentLink(source, target, relation, 0))
        else:
            related.setdefault(source, []).append(target)
    pending = {key: set(value) for key, value in dependencies.items()}
    while pending:
        ready = {key for key, value in pending.items() if not value}
        if not ready:
            raise ContentValidationError("Prerequisite cycle")
        pending = {key: value - ready for key, value in pending.items() if key not in ready}

    in_category: dict[str, int] = {}
    siblings: dict[str, int] = {}
    for entry in data["knowledge"]:
        need(entry, "id", "category", "title_en", "title_vi", "origin")
        if entry.get("status") != STATUS:
            raise ContentValidationError(f"{entry['id']}: only needs_review packages can be imported, found {entry.get('status')!r}")
        if entry["category"] not in category_ids:
            raise ContentValidationError(f"{entry['id']}: category {entry['category']!r} is not in knowledge-taxonomy.json")
        add(entry["id"], "topic", {
            "category": entry["category"], "title_en": entry["title_en"], "title_vi": entry["title_vi"],
            "content_vi": (entry.get("content_vi") or "").strip(), "origin": entry["origin"], "review_notes": notes.get(entry["id"], []),
            **{key: entry[key] for key in ("entry_type", "cefr", "lesson_json", "content_version") if key in entry},
            **({"related_ids": related[entry["id"]]} if entry["id"] in related else {}),
        })
        category = category_ids[entry["category"]]
        links.append(ContentLink(entry["id"], category, "category", in_category.get(category, 0)))
        in_category[category] = in_category.get(category, 0) + 1
        parent = entry.get("parent_id")
        if parent:
            if parent not in knowledge or knowledge[parent]["category"] != entry["category"]:
                raise ContentValidationError(f"{entry['id']}: parent {parent!r} is missing or in another category")
            links.append(ContentLink(entry["id"], parent, "parent", siblings.get(parent, 0)))
            siblings[parent] = siblings.get(parent, 0) + 1
    for entry in data["knowledge"]:  # parent chains must end
        seen, current = {entry["id"]}, entry.get("parent_id")
        while current:
            if current in seen:
                raise ContentValidationError(f"Parent cycle at {entry['id']}")
            seen.add(current)
            current = knowledge[current].get("parent_id")

    per_topic: dict[tuple[str, str], int] = {}

    def attach(topic: str, target: str, relation: str) -> None:
        if topic not in knowledge:
            raise ContentValidationError(f"{target} points to missing topic {topic!r}")
        ordinal = per_topic.get((topic, relation), 0)
        links.append(ContentLink(topic, target, relation, ordinal))
        per_topic[(topic, relation)] = ordinal + 1

    for formula in data["formulas"]:
        need(formula, "id", "knowledge_id", "kind", "pattern")
        add(formula["id"], "formula", {"kind": formula["kind"], "pattern": formula["pattern"], **({"explanation_vi": formula["explanation_vi"]} if "explanation_vi" in formula else {})})
        attach(formula["knowledge_id"], formula["id"], "formula")
    for example in data["examples"]:
        need(example, "id", "knowledge_id", "en", "vi")
        add(example["id"], "example", {"english": example["en"], "vietnamese": example["vi"], "origin": example.get("origin"), **{key: example[key] for key in ("explanation_vi", "difficulty") if key in example}})
        attach(example["knowledge_id"], example["id"], "example")
    for exercise in data["exercises"]:
        need(exercise, "id", "knowledge_id", "type", "question", "answer")
        answer = exercise["answer"].strip()
        # "Near Future / Be going to" names one answer two ways, as the package's own titles do.
        accepted = list(dict.fromkeys([answer, *(part.strip() for part in answer.split(" / ") if " / " in answer)]))
        add(exercise["id"], "question", {"type": exercise["type"], "prompt": exercise["question"], "accepted_answers": accepted, "explanation_vi": exercise.get("explanation") or "", "origin": exercise.get("origin"), **({"difficulty": exercise["difficulty"]} if "difficulty" in exercise else {})})
        attach(exercise["knowledge_id"], exercise["id"], "question")
    for reference in data["knowledge_sources"]:
        relation = SOURCE_RELATIONS.get(reference.get("relation"))
        if relation is None or reference.get("source_id") not in items or items[reference["source_id"]].kind != "source":
            raise ContentValidationError(f"Invalid source reference: {reference}")
        attach(reference["knowledge_id"], reference["source_id"], relation)
        if reference["relation"] == "reference_index_or_excerpt":
            items[reference["knowledge_id"]].payload.setdefault("excerpt_source_ids", []).append(reference["source_id"])

    aliases = []
    for alias in data["aliases"]:
        need(alias, "alias_id", "knowledge_id")
        if alias["alias_id"] in items or alias["knowledge_id"] not in knowledge:
            raise ContentValidationError(f"Alias {alias['alias_id']} collides with an ID or points to a missing topic")
        aliases.append((alias["alias_id"], alias["knowledge_id"]))
    if len({alias for alias, _ in aliases}) != len(aliases):
        raise ContentValidationError("Duplicate alias")
    unique = {(link.source_id, link.relation, link.target_id) for link in links}
    if len(unique) != len(links):
        raise ContentValidationError("Duplicate relationship in package")
    source_hash = hashlib.sha256(raw).hexdigest()
    return DemoPackage(items, tuple(links), source_hash, tuple(aliases))
