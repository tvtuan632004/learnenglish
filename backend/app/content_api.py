"""Authenticated read-only demo lessons and non-persistent practice feedback."""

import json
import unicodedata

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import Identity
from app.auth_api import current_identity, db_session, require_csrf
from app.models import ContentItem, ContentLink

router = APIRouter(prefix="/api/demo/grammar", tags=["demo grammar"])


class PracticeAnswer(BaseModel):
    answer: str = Field(min_length=1, max_length=500)


def _payload(item: ContentItem) -> dict:
    return json.loads(item.payload_json)


def _lesson(db: Session, lesson_id: str) -> ContentItem:
    item = db.get(ContentItem, lesson_id)
    if item is None or item.kind != "lesson" or item.status != "demo":
        raise HTTPException(status_code=404, detail="Demo lesson not found")
    return item


@router.get("")
def list_lessons(_user: Identity = Depends(current_identity), db: Session = Depends(db_session)) -> dict:
    rows = db.scalars(select(ContentItem).where(ContentItem.kind == "lesson", ContentItem.status == "demo").order_by(ContentItem.id)).all()
    return {"label": "Demo Content", "items": [{"id": item.id, **{key: _payload(item)[key] for key in ("title", "category", "level_hint", "prerequisite_id", "objective")}} for item in rows]}


@router.get("/{lesson_id}")
def lesson_detail(lesson_id: str, _user: Identity = Depends(current_identity), db: Session = Depends(db_session)) -> dict:
    lesson = _lesson(db, lesson_id)
    result = {"id": lesson.id, "label": "Demo Content", **_payload(lesson), "prerequisite": None, "examples": [], "questions": [], "tips": []}
    links = db.scalars(select(ContentLink).where(ContentLink.source_id == lesson_id).order_by(ContentLink.relation, ContentLink.ordinal)).all()
    for link in links:
        item = db.get(ContentItem, link.target_id)
        if item is None or item.status != "demo":
            continue
        if link.relation == "example":
            result["examples"].append({"id": item.id, **_payload(item), "vocabulary": _linked(db, item.id, "vocabulary")})
        elif link.relation == "prerequisite":
            result["prerequisite"] = {"id": item.id, "title": _payload(item)["title"]}
        elif link.relation == "question":
            question = _payload(item)
            result["questions"].append({"id": item.id, "options": question.get("options", []), **{key: question[key] for key in ("type", "prompt", "level_version")}})
        elif link.relation == "tip":
            result["tips"].append({"id": item.id, **_payload(item)})
    following = db.scalars(select(ContentLink.source_id).where(ContentLink.relation == "prerequisite", ContentLink.target_id == lesson_id)).first()
    result["next"] = {"id": following, "title": _payload(db.get(ContentItem, following))["title"]} if following else None
    return result


def _linked(db: Session, source_id: str, relation: str) -> list[dict]:
    rows = db.scalars(select(ContentItem).join(ContentLink, ContentLink.target_id == ContentItem.id).where(ContentLink.source_id == source_id, ContentLink.relation == relation, ContentItem.status == "demo").order_by(ContentLink.ordinal)).all()
    return [{"id": row.id, **_payload(row)} for row in rows]


def _normalized(answer: str) -> str:
    text = unicodedata.normalize("NFKC", answer).replace("’", "'").casefold()
    return " ".join(text.strip().rstrip(".?!").split())


@router.post("/{lesson_id}/questions/{question_id}/check")
def check_practice(lesson_id: str, question_id: str, attempt: PracticeAnswer, _user: Identity = Depends(require_csrf), db: Session = Depends(db_session)) -> dict:
    _lesson(db, lesson_id)
    linked = db.get(ContentLink, (lesson_id, "question", question_id))
    question = db.get(ContentItem, question_id)
    if linked is None or question is None or question.kind != "question" or question.status != "demo":
        raise HTTPException(status_code=404, detail="Demo question not found")
    payload = _payload(question)
    return {
        "matches_sample_answer": _normalized(attempt.answer) in {_normalized(answer) for answer in payload["accepted_answers"]},
        "sample_answers": payload["accepted_answers"],
        "explanation_vi": payload["explanation_vi"],
        "note": "Demo self-check only; no grade, saved attempt or unlock",
    }
