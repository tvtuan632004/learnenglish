"""Read API for imported knowledge packages. Content is needs_review, so only Admins (reviewers) see it."""

import json
from graphlib import TopologicalSorter

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import Identity
from app.auth_api import admin_identity, admin_read_identity, db_session
from app.content_api import PracticeAnswer, _normalized
from app.models import ContentAlias, ContentItem, ContentLink

router = APIRouter(prefix="/api/knowledge", tags=["knowledge"])
REVIEW = "needs_review"


def _items(db: Session, kind: str) -> dict[str, dict]:
    rows = db.scalars(select(ContentItem).where(ContentItem.kind == kind, ContentItem.status == REVIEW)).all()
    return {row.id: {"id": row.id, **json.loads(row.payload_json)} for row in rows}


def _links(db: Session, *relations: str) -> list[ContentLink]:
    return list(db.scalars(select(ContentLink).where(ContentLink.relation.in_(relations)).order_by(ContentLink.ordinal)).all())


def _lesson_metadata(topic: dict) -> dict:
    try:
        data = json.loads(topic.get("lesson_json") or "{}")
    except (TypeError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def _coverage_metadata(topic: dict) -> dict:
    data = _lesson_metadata(topic)
    entry_type = topic.get("entry_type")
    fields = {"entry_type": entry_type} if entry_type else {}
    if entry_type in {"category", "learning_tip", "exercise_type"}:
        fields["formula_required"] = False
    elif isinstance(data.get("formula_required"), bool):
        fields["formula_required"] = data["formula_required"]
    return fields


def _summaries(db: Session) -> tuple[dict[str, dict], list[ContentLink]]:
    topics = _items(db, "topic")
    links = _links(db, "category", "parent", "formula", "example", "question", "prerequisite")
    counts = {topic_id: {"formulas": 0, "examples": 0, "exercises": 0, "children": 0, "parent_id": None} for topic_id in topics}
    names = {"formula": "formulas", "example": "examples", "question": "exercises"}
    for link in links:
        if link.source_id not in topics:
            continue
        if link.relation in names:
            counts[link.source_id][names[link.relation]] += 1
        elif link.relation == "parent":
            counts[link.source_id]["parent_id"] = link.target_id
            counts[link.target_id]["children"] += 1
    summaries = {topic_id: {"id": topic_id, "title_en": topic["title_en"], "title_vi": topic["title_vi"], "origin": topic["origin"],
                            "has_content": bool(topic["content_vi"]),
                            **({"cefr": topic["cefr"]} if topic.get("cefr") else {}),
                            **_coverage_metadata(topic),
                            **counts[topic_id]} for topic_id, topic in topics.items()}
    return summaries, links


def _learning_order(summaries: dict, links: list[ContentLink]) -> list[str]:
    graph = TopologicalSorter()
    for link in links:
        if link.relation == "prerequisite" and link.source_id in summaries and link.target_id in summaries:
            graph.add(link.source_id, link.target_id)
    return list(graph.static_order())


@router.get("")
def library(area: str = Query("grammar", pattern="^(grammar|tips)$"), _user: Identity = Depends(admin_read_identity), db: Session = Depends(db_session)) -> dict:
    categories = sorted((entry for entry in _items(db, "category").values() if entry["area"] == area), key=lambda entry: entry["order"])
    summaries, links = _summaries(db)
    members: dict[str, list[dict]] = {}
    for link in links:
        if link.relation == "category" and link.source_id in summaries:
            members.setdefault(link.target_id, []).append(summaries[link.source_id])
    groups = [{"id": entry["id"], "code": entry["code"], "title_en": entry["title_en"], "title_vi": entry["title_vi"], "topics": members.get(entry["id"], [])} for entry in categories]
    order = _learning_order(summaries, links) if area == "grammar" else []
    return {"status": REVIEW, "groups": groups, "learning_path": [summaries[key] for key in order], "total": sum(len(group["topics"]) for group in groups)}


@router.get("/{item_id}")
def topic(item_id: str, _user: Identity = Depends(admin_read_identity), db: Session = Depends(db_session)) -> dict:
    alias = db.get(ContentAlias, item_id)
    topic_id = alias.item_id if alias else item_id
    row = db.get(ContentItem, topic_id)
    if row is None or row.kind != "topic" or row.status != REVIEW:
        raise HTTPException(status_code=404, detail="Knowledge topic not found")
    summaries, links = _summaries(db)
    outgoing = [link for link in db.scalars(select(ContentLink).where(ContentLink.source_id == topic_id).order_by(ContentLink.ordinal))]
    related = {link.target_id: json.loads(item.payload_json) for link in outgoing if (item := db.get(ContentItem, link.target_id)) is not None}

    def targets(relation: str) -> list[dict]:
        return [{"id": link.target_id, **related[link.target_id]} for link in outgoing if link.relation == relation and link.target_id in related]

    category_link = next(link for link in outgoing if link.relation == "category")
    category = {"id": category_link.target_id, **related[category_link.target_id]}
    siblings = [link.source_id for link in links if link.relation == "category" and link.target_id == category["id"] and link.source_id in summaries]
    order = _learning_order(summaries, links)
    if topic_id in order:
        siblings = order
    position = siblings.index(topic_id)
    parent_id = summaries[topic_id]["parent_id"]
    children = [summaries[link.source_id] for link in links if link.relation == "parent" and link.target_id == topic_id and link.source_id in summaries]
    questions = [{key: question[key] for key in ("id", "type", "prompt", "origin")} for question in targets("question")]
    sources = [{**source, "relation": relation} for relation in ("source_topic", "source_context") for source in targets(relation)]
    metadata = _lesson_metadata(json.loads(row.payload_json))
    return {
        **summaries[topic_id], "status": row.status, **json.loads(row.payload_json), "resolved_from": item_id if alias else None,
        "category": category, "parent": summaries.get(parent_id) if parent_id else None, "children": children,
        "formulas": targets("formula"), "examples": targets("example"), "questions": questions, "sources": sources,
        "patterns_vi": metadata.get("patterns_vi") if isinstance(metadata.get("patterns_vi"), str) else None,
        "formula_note_vi": metadata.get("formula_applicability_note_vi") if isinstance(metadata.get("formula_applicability_note_vi"), str) else None,
        "prerequisites": [summaries[link.target_id] for link in outgoing if link.relation == "prerequisite" and link.target_id in summaries],
        "aliases": list(db.scalars(select(ContentAlias.alias_id).where(ContentAlias.item_id == topic_id).order_by(ContentAlias.alias_id))),
        "previous": summaries[siblings[position - 1]] if position > 0 else None,
        "next": summaries[siblings[position + 1]] if position + 1 < len(siblings) else None,
    }


@router.post("/{topic_id}/questions/{question_id}/check")
def check(topic_id: str, question_id: str, attempt: PracticeAnswer, _user: Identity = Depends(admin_identity), db: Session = Depends(db_session)) -> dict:
    linked = db.get(ContentLink, (topic_id, "question", question_id))
    question = db.get(ContentItem, question_id)
    if linked is None or question is None or question.kind != "question" or question.status != REVIEW:
        raise HTTPException(status_code=404, detail="Knowledge exercise not found")
    payload = json.loads(question.payload_json)
    return {
        "matches_sample_answer": _normalized(attempt.answer) in {_normalized(answer) for answer in payload["accepted_answers"]},
        "sample_answers": payload["accepted_answers"][:1], "explanation_vi": payload["explanation_vi"],
        "note": "Self-check on needs_review content; no grade, saved attempt or unlock",
    }
