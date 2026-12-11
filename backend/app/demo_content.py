"""Parse and validate the one Product Owner-approved development manuscript."""

from __future__ import annotations

import hashlib
import json
import re
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_SOURCE = ROOT / "content" / "foundation-sample.md"
EXPECTED = {"lesson": 4, "example": 9, "vocabulary": 4, "tip": 1, "question": 8}
FIELD = re.compile(r"\*\*(Category|Level hint|Prerequisite|Learning objective|Overview|Theory|Formula|Formulas|Examples|Comparison|Common mistakes?|Tip|Practice|Summary):\*\*")


class ContentValidationError(ValueError):
    pass


@dataclass(frozen=True)
class ContentItem:
    id: str
    kind: str
    payload: dict
    status: str = "demo"

    @property
    def content_hash(self) -> str:
        encoded = json.dumps({"kind": self.kind, "payload": self.payload}, ensure_ascii=False, sort_keys=True).encode("utf-8")
        return hashlib.sha256(encoded).hexdigest()


@dataclass(frozen=True)
class ContentLink:
    source_id: str
    target_id: str
    relation: str
    ordinal: int


@dataclass(frozen=True)
class DemoPackage:
    """A validated set of content items, links and retired-ID aliases ready for import."""

    items: dict[str, ContentItem]
    links: tuple[ContentLink, ...]
    source_hash: str
    aliases: tuple[tuple[str, str], ...] = ()

    def counts(self) -> dict[str, int]:
        return dict(sorted(Counter(item.kind for item in self.items.values()).items()))


def _inline(value: str) -> str:
    """Keep learner-facing *emphasis* and `pattern` markers; drop links and bold."""
    value = re.sub(r"\[([^]]+)\]\([^)]+\)", r"\1", value)
    return re.sub(r"\s+", " ", value.replace("**", "")).strip(" ·\n")


def _plain(value: str) -> str:
    return _inline(value).replace("`", "").replace("*", "")


def _formulas(value: str) -> list[dict]:
    bullets: list[str] = []
    for line in value.splitlines():
        if line.strip().startswith("- "):
            bullets.append(line.strip()[2:])
        elif bullets and line.startswith("  "):
            bullets[-1] += " " + line.strip()
    result = []
    for bullet in bullets or [value]:
        match = re.match(r"^(.*?)`([^`]+)`(.*)$", bullet, re.S)
        if match:
            label, pattern, note = match.groups()
            result.append({"label": _plain(label).rstrip(":") or None, "pattern": pattern.strip(), "note_vi": _inline(note).lstrip(":—.; ") or None})
        else:
            result.append({"label": None, "pattern": None, "note_vi": _inline(bullet)})
    return result


def _question(prompt: str, question_type: str) -> dict:
    if question_type != "multiple choice":
        return {"prompt": _inline(prompt)}
    parts = re.split(r"\s([A-D])\.\s", " " + prompt.strip())
    options = [{"key": parts[index], "text": _plain(parts[index + 1]).rstrip(";.")} for index in range(1, len(parts) - 1, 2)]
    if len(options) < 2:
        raise ContentValidationError(f"Multiple choice needs options: {prompt}")
    return {"prompt": _inline(parts[0]), "options": options}


def _ids(value: str, prefix: str) -> list[str]:
    pattern = r"\bG\d\d-[A-Z0-9-]+\b" if prefix == "G" else rf"\b{re.escape(prefix)}-[A-Z0-9-]+\b"
    return list(dict.fromkeys(re.findall(pattern, value)))


def _table_rows(text: str, heading: str, next_heading: str) -> list[list[str]]:
    section = text.split(f"## {heading}\n", 1)[1].split(f"## {next_heading}", 1)[0]
    rows = []
    for line in section.splitlines():
        if re.match(r"^\| (?:EX|V-|Q-)", line):
            cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
            if not all(cells):
                raise ContentValidationError(f"Empty table cell in {heading}")
            rows.append(cells)
    return rows


def parse_manuscript(path: Path = DEFAULT_SOURCE) -> DemoPackage:
    text = path.read_text(encoding="utf-8")
    if "**Status:** DRAFT" not in text or "**Publication:** none" not in text:
        raise ContentValidationError("Source must remain an unpublished draft")
    source_hash = hashlib.sha256(text.encode("utf-8")).hexdigest()
    items: dict[str, ContentItem] = {}
    links: list[ContentLink] = []
    declared_examples: set[tuple[str, str]] = set()
    table_examples: set[tuple[str, str]] = set()
    declared_questions: set[tuple[str, str]] = set()
    table_questions: set[tuple[str, str]] = set()
    example_vocabulary: set[tuple[str, str]] = set()
    vocabulary_examples: set[tuple[str, str]] = set()

    def add(identifier: str, kind: str, payload: dict) -> None:
        if identifier in items:
            raise ContentValidationError(f"Duplicate content ID: {identifier}")
        if not payload or any(value == "" or value == [] for value in payload.values()):
            raise ContentValidationError(f"Missing required value: {identifier}")
        items[identifier] = ContentItem(identifier, kind, payload)

    def link(source: str, targets: list[str], relation: str) -> None:
        for ordinal, target in enumerate(targets):
            links.append(ContentLink(source, target, relation, ordinal))

    lesson_text = text.split("## Shared examples", 1)[0]
    headings = list(re.finditer(r"^## (G\d\d-[A-Z-]+) — (.+)$", lesson_text, re.M))
    for index, heading in enumerate(headings):
        identifier, title = heading.group(1), heading.group(2).strip()
        end = headings[index + 1].start() if index + 1 < len(headings) else len(lesson_text)
        block = lesson_text[heading.end():end]
        matches = list(FIELD.finditer(block))
        fields = {}
        for position, match in enumerate(matches):
            stop = matches[position + 1].start() if position + 1 < len(matches) else len(block)
            fields[match.group(1).lower().rstrip("s")] = block[match.end():stop].strip(" ·\n")
        required = ("category", "level hint", "prerequisite", "learning objective", "overview", "theory", "formula", "example", "practice", "summary")
        if any(not fields.get(name) for name in required):
            raise ContentValidationError(f"Incomplete lesson: {identifier}")
        prerequisite = _plain(fields["prerequisite"])
        add(identifier, "lesson", {
            "title": title, "category": _plain(fields["category"]), "level_hint": _plain(fields["level hint"]),
            "prerequisite_id": None if prerequisite == "none" else prerequisite,
            "objective": _inline(fields["learning objective"]), "overview": _inline(fields["overview"]),
            "theory": _inline(fields["theory"]), "formulas": _formulas(fields["formula"]),
            "comparison": _inline(fields.get("comparison", "")) or None,
            "mistakes": _inline(fields.get("common mistake", "")) or None,
            "summary": _inline(fields["summary"]),
        })
        if prerequisite != "none":
            link(identifier, [prerequisite], "prerequisite")
        example_ids = _ids(fields["example"], "EX")
        question_ids = _ids(fields["practice"], "Q")
        declared_examples.update((identifier, target) for target in example_ids)
        declared_questions.update((identifier, target) for target in question_ids)
        link(identifier, example_ids, "example")
        link(identifier, question_ids, "question")
        link(identifier, _ids(fields.get("tip", ""), "TIP"), "tip")

    for row in _table_rows(text, "Shared examples", "Vocabulary sample"):
        if len(row) != 7:
            raise ContentValidationError(f"Example columns: {row[0]}")
        identifier, bilingual, analysis, pattern, lesson_ids, vocabulary_ids, context = row
        if " · " not in bilingual:
            raise ContentValidationError(f"Missing bilingual example: {identifier}")
        english, vietnamese = bilingual.split(" · ", 1)
        add(identifier, "example", {"english": _plain(english), "vietnamese": _plain(vietnamese), "analysis_vi": _inline(analysis), "pattern": _plain(pattern), "context": _plain(context)})
        vocabulary_targets = _ids(vocabulary_ids, "V")
        example_vocabulary.update((identifier, target) for target in vocabulary_targets)
        link(identifier, vocabulary_targets, "vocabulary")
        for lesson_id in _ids(lesson_ids, "G"):
            table_examples.add((lesson_id, identifier))
            link(lesson_id, [identifier], "example")

    for row in _table_rows(text, "Vocabulary sample", "Tip sample"):
        if len(row) != 6:
            raise ContentValidationError(f"Vocabulary columns: {row[0]}")
        identifier, lemma_ipa, sense, usage, example_ids, reference = row
        if " · " not in lemma_ipa or " · " not in sense:
            raise ContentValidationError(f"Vocabulary needs lemma · IPA and part of speech · sense: {identifier}")
        lemma, ipa = (_plain(part) for part in lemma_ipa.split(" · ", 1))
        part_of_speech, meaning = (_plain(part) for part in sense.split(" · ", 1))
        add(identifier, "vocabulary", {"lemma": lemma, "ipa": ipa, "part_of_speech": part_of_speech, "meaning_vi": meaning, "usage": _inline(usage), "reference": _plain(reference)})
        for example_id in _ids(example_ids, "EX"):
            vocabulary_examples.add((example_id, identifier))
            link(example_id, [identifier], "vocabulary")

    tip_section = text.split("## Tip sample", 1)[1].split("## Question sample", 1)[0]
    tip_match = re.search(r"\*\*(TIP-\d\d) — (.+?)\*\*(.+?)Related IDs: (.+?)\. Quick check:", tip_section, re.S)
    if not tip_match:
        raise ContentValidationError("Missing tip")
    tip_id, tip_title, tip_body, related = tip_match.groups()
    add(tip_id, "tip", {"title": _plain(tip_title), "body": _inline(tip_body)})
    for lesson_id in _ids(related, "G"):
        link(lesson_id, [tip_id], "tip")

    for row in _table_rows(text, "Question sample", "Quality gate before publication"):
        if len(row) != 6 or " · " not in row[1]:
            raise ContentValidationError(f"Question columns: {row[0]}")
        identifier, knowledge_type, prompt, answer, explanation, level_version = row
        knowledge_ids, question_type = knowledge_type.split(" · ", 1)
        answers = [_plain(part) for part in answer.split(";")]
        question_type = _plain(question_type)
        add(identifier, "question", {"type": question_type, **_question(prompt, question_type), "accepted_answers": answers, "explanation_vi": _inline(explanation), "level_version": _plain(level_version)})
        for lesson_id in _ids(knowledge_ids, "G"):
            table_questions.add((lesson_id, identifier))
            link(lesson_id, [identifier], "question")

    if declared_examples != table_examples or declared_questions != table_questions or example_vocabulary != vocabulary_examples:
        raise ContentValidationError(
            "Manuscript prose and tables disagree on content links: "
            f"examples {sorted(declared_examples ^ table_examples)}, "
            f"questions {sorted(declared_questions ^ table_questions)}, "
            f"vocabulary {sorted(example_vocabulary ^ vocabulary_examples)}"
        )
    # The table and prose both mention shared links. Keep the declared lesson order.
    unique_links = {}
    for item in links:
        unique_links.setdefault((item.source_id, item.target_id, item.relation), item)
    links = list(unique_links.values())
    package = DemoPackage(items, tuple(links), source_hash)
    _validate(package)
    return package


def _validate(package: DemoPackage) -> None:
    if package.counts() != EXPECTED:
        raise ContentValidationError(f"Unexpected demo scope: {package.counts()}")
    valid_targets = {"prerequisite": ("lesson", "lesson"), "example": ("lesson", "example"), "question": ("lesson", "question"), "tip": ("lesson", "tip"), "vocabulary": ("example", "vocabulary")}
    for relation in package.links:
        if relation.source_id not in package.items or relation.target_id not in package.items:
            raise ContentValidationError(f"Broken reference: {relation.source_id} → {relation.target_id}")
        if (package.items[relation.source_id].kind, package.items[relation.target_id].kind) != valid_targets[relation.relation]:
            raise ContentValidationError(f"Wrong relation kind: {relation}")
    prerequisites = {link.source_id: link.target_id for link in package.links if link.relation == "prerequisite"}
    for lesson_id in prerequisites:
        seen = {lesson_id}
        current = lesson_id
        while current in prerequisites:
            current = prerequisites[current]
            if current in seen:
                raise ContentValidationError("Prerequisite cycle")
            seen.add(current)
    for kind in ("example", "question"):
        if any(not any(link.target_id == item.id and link.relation == kind for link in package.links) for item in package.items.values() if item.kind == kind):
            raise ContentValidationError(f"Unlinked {kind}")
