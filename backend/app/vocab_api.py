"""Vocabulary API: catalog, recommendations, learning sessions, progress and the 7-day cycle.

The catalog is needs_review source data, so like the knowledge library it is Admin-only for now.
Every learning record is scoped to the signed-in account. Learning never locks content: weekly goals
and recommendations only order what the learner may choose freely.
"""

import json
import random
import re
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, StrictBool
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.auth_api import admin_identity, admin_read_identity, db_session
from app.vocabulary import (EXERCISES, PRACTICE_ONLY, apply_answer, build_items, clock, day_start, fold, grade,
                            learning_status, local_day, meanings, parse_stamp, public_item, rules, score, search_key, stamp,
                            week_start_for)

router = APIRouter(prefix="/api/vocabulary", tags=["vocabulary"])
STALE_DAYS = 21
MAX_SESSION = 200
WORD_SQL = """SELECT e.id, e.english, e.ipa, e.vietnamese, e.status, e.details,
    p.stage, p.attempts, p.correct, p.incorrect, p.last_correct, p.first_studied_at, p.last_studied_at,
    p.last_reviewed_at, p.next_review_at, b.entry_id IS NOT NULL AS bookmarked,
    (SELECT group_concat(m.topic_id) FROM vocab_memberships m WHERE m.entry_id = e.id) AS topic_ids
    FROM vocab_entries e
    LEFT JOIN vocab_progress p ON p.entry_id = e.id AND p.user_id = :user
    LEFT JOIN vocab_bookmarks b ON b.entry_id = e.id AND b.user_id = :user"""
STATUS_SQL = {
    "all": "1=1", "new": "p.entry_id IS NULL", "studied": "p.entry_id IS NOT NULL",
    "learning": "p.stage < 2", "reviewing": "p.stage >= 2 AND p.stage < :mastery", "mastered": "p.stage >= :mastery",
    "due": "p.next_review_at <= :now", "forgotten": "p.last_correct = 0", "mistakes": "p.incorrect >= 2",
    "stale": "p.last_studied_at <= :stale AND p.next_review_at > :now", "bookmarked": "b.entry_id IS NOT NULL",
}
ORDER_SQL = {
    "alphabetical": "e.english COLLATE NOCASE, e.id",
    "recent": "p.last_studied_at IS NULL, p.last_studied_at DESC, e.id",
    "mistakes": "COALESCE(p.incorrect, 0) DESC, e.english COLLATE NOCASE",
    "due": "p.next_review_at IS NULL, p.next_review_at, e.english COLLATE NOCASE",
}


def _context(identity) -> dict:
    now, rule = clock(), rules()
    return dict(user=identity.user.id, now=stamp(now), stale=stamp(now - timedelta(days=STALE_DAYS)), mastery=rule.mastery_stage)


def _word(row, rule=None) -> dict:
    rule = rule or rules()
    data = dict(row._mapping)
    details = json.loads(data.pop("details") or "{}")
    now = stamp(clock())
    return {**data, "bookmarked": bool(data["bookmarked"]), "topic_ids": (data["topic_ids"] or "").split(",") if data["topic_ids"] else [],
            "learning_status": learning_status(data["stage"], rule), "due": bool(data["next_review_at"] and data["next_review_at"] <= now),
            "part_of_speech": details.get("part_of_speech"), "difficulty": details.get("difficulty")}


def _require_entries(db, ids: list[str]) -> None:
    found = {row[0] for row in db.execute(text(f"SELECT id FROM vocab_entries WHERE id IN ({','.join(f':e{i}' for i in range(len(ids)))})"),
                                          {f"e{i}": value for i, value in enumerate(ids)})}
    if missing := [value for value in ids if value not in found]:
        raise HTTPException(404, f"Vocabulary entry not found: {missing[0]}")


# --- catalog ------------------------------------------------------------------------------------

@router.get("/rules")
def get_rules(_identity=Depends(admin_read_identity)):
    return {**rules().public(), "stale_after_days": STALE_DAYS, "exercises": list(EXERCISES), "practice_only": sorted(PRACTICE_ONLY)}


@router.get("/topics")
def topics(identity=Depends(admin_read_identity), db: Session = Depends(db_session)):
    sql = """SELECT t.id, t.english, t.vietnamese, t.ordinal, COUNT(m.entry_id) AS total,
        COUNT(p.entry_id) AS studied,
        SUM(CASE WHEN p.next_review_at <= :now OR p.last_correct = 0 THEN 1 ELSE 0 END) AS review,
        SUM(CASE WHEN p.stage >= :mastery THEN 1 ELSE 0 END) AS mastered
        FROM vocab_topics t JOIN vocab_memberships m ON t.id = m.topic_id
        LEFT JOIN vocab_progress p ON p.entry_id = m.entry_id AND p.user_id = :user
        GROUP BY t.id ORDER BY t.ordinal"""
    return [dict(row._mapping) for row in db.execute(text(sql), _context(identity))]


@router.get("/words")
def words(
    topic: str | None = None, q: str = Query("", max_length=100),
    status: str = Query("all", pattern="^(" + "|".join(STATUS_SQL) + ")$"),
    order: str = Query("alphabetical", pattern="^(" + "|".join(ORDER_SQL) + ")$"),
    pos: str | None = Query(None, max_length=40), difficulty: str | None = Query(None, max_length=40),
    page: int = Query(1, ge=1, le=10000), limit: int = Query(24, ge=1, le=200),
    identity=Depends(admin_read_identity), db: Session = Depends(db_session),
):
    escaped = search_key(q).replace("!", "!!").replace("%", "!%").replace("_", "!_")
    params = {**_context(identity), "topic": topic, "pattern": f"%{escaped}%", "pos": pos, "difficulty": difficulty,
              "limit": limit, "offset": (page - 1) * limit}
    scope = """(:topic IS NULL OR EXISTS (SELECT 1 FROM vocab_memberships m WHERE m.entry_id = e.id AND m.topic_id = :topic))"""
    condition = f""" WHERE e.search_key LIKE :pattern ESCAPE '!' AND {scope} AND {STATUS_SQL[status]}
        AND (:pos IS NULL OR json_extract(e.details, '$.part_of_speech') = :pos)
        AND (:difficulty IS NULL OR json_extract(e.details, '$.difficulty') = :difficulty)"""
    total = db.execute(text(f"SELECT COUNT(*) FROM ({WORD_SQL}{condition})"), params).scalar_one()
    rows = db.execute(text(f"{WORD_SQL}{condition} ORDER BY {ORDER_SQL[order]} LIMIT :limit OFFSET :offset"), params)
    facets = {name: [row[0] for row in db.execute(text(f"""SELECT DISTINCT json_extract(e.details, '$.{name}') AS value FROM vocab_entries e
        WHERE value IS NOT NULL AND {scope} ORDER BY value"""), {"topic": topic})] for name in ("part_of_speech", "difficulty")}
    rule = rules()
    return {"total": total, "page": page, "limit": limit, "items": [_word(row, rule) for row in rows], "facets": facets}


@router.get("/words/{entry_id}")
def detail(entry_id: str, identity=Depends(admin_read_identity), db: Session = Depends(db_session)):
    params = {**_context(identity), "entry": entry_id}
    row = db.execute(text(f"{WORD_SQL} WHERE e.id = :entry"), params).first()
    if row is None:
        raise HTTPException(404, "Vocabulary entry not found")
    details = json.loads(row.details or "{}")
    topic_rows = db.execute(text("""SELECT t.id, t.english, t.vietnamese, m.source, m.source_line FROM vocab_memberships m
        JOIN vocab_topics t ON m.topic_id = t.id WHERE m.entry_id = :entry ORDER BY t.ordinal"""), params)
    same_word = db.execute(text(f"{WORD_SQL} WHERE e.english = :english COLLATE NOCASE AND e.id != :entry ORDER BY e.vietnamese"),
                           {**params, "english": row.english})
    tokens = [token for token in re.findall(r"[a-z]{4,}", fold(row.english)) if token not in {"with", "from", "that", "this", "into"}][:3]
    related = []
    if tokens:
        clauses = " OR ".join(f"e.english LIKE :t{i}" for i in range(len(tokens)))
        related = db.execute(text(f"""{WORD_SQL} WHERE ({clauses}) AND e.id != :entry AND e.english != :english COLLATE NOCASE
            ORDER BY EXISTS (SELECT 1 FROM vocab_memberships a JOIN vocab_memberships c ON a.topic_id = c.topic_id
                             WHERE a.entry_id = e.id AND c.entry_id = :entry) DESC, length(e.english), e.id LIMIT 8"""),
                             {**params, "english": row.english, **{f"t{i}": f"%{token}%" for i, token in enumerate(tokens)}})
    grammar = []
    if ids := [str(value) for value in details.get("grammar", []) if value]:
        found = db.execute(text(f"SELECT id, payload_json FROM content_items WHERE kind = 'topic' AND id IN ({','.join(f':g{i}' for i in range(len(ids)))})"),
                           {f"g{i}": value for i, value in enumerate(ids)})
        grammar = [{"id": item.id, **{key: json.loads(item.payload_json).get(key) for key in ("title_en", "title_vi")}} for item in found]
    history = db.execute(text("""SELECT created_at, exercise, mode, correct, answer FROM vocab_attempts
        WHERE user_id = :user AND entry_id = :entry ORDER BY id DESC LIMIT 20"""), params)
    rule = rules()
    return {**_word(row, rule), "details": details, "meanings": meanings(row.vietnamese),
            "topics": [dict(item._mapping) for item in topic_rows], "other_meanings": [_word(item, rule) for item in same_word],
            "related": [_word(item, rule) for item in related], "grammar": grammar,
            "history": [dict(item._mapping) for item in history]}


class Bookmark(BaseModel):
    saved: StrictBool


@router.post("/words/{entry_id}/bookmark", status_code=204)
def bookmark(entry_id: str, body: Bookmark, identity=Depends(admin_identity), db: Session = Depends(db_session)):
    _require_entries(db, [entry_id])
    params = {"user": identity.user.id, "entry": entry_id, "now": stamp(clock())}
    db.execute(text("INSERT INTO vocab_bookmarks VALUES (:user, :entry, :now) ON CONFLICT DO NOTHING" if body.saved
                    else "DELETE FROM vocab_bookmarks WHERE user_id = :user AND entry_id = :entry"), params)
    db.commit()


# --- weekly cycle -------------------------------------------------------------------------------

def _week(db, user: int, create: bool = False) -> dict:
    today = local_day(clock())
    anchor = db.execute(text("SELECT MIN(start_date) FROM vocab_weeks WHERE user_id = :user"), {"user": user}).scalar()
    start = week_start_for(date.fromisoformat(anchor) if anchor else None, today)
    row = db.execute(text("SELECT goal, topic_ids FROM vocab_weeks WHERE user_id = :user AND start_date = :start"),
                     {"user": user, "start": start.isoformat()}).first()
    if row is None:  # a new week keeps the previous goal and topics until the learner changes them
        row = db.execute(text("SELECT goal, topic_ids FROM vocab_weeks WHERE user_id = :user ORDER BY start_date DESC LIMIT 1"), {"user": user}).first()
        if create:
            db.execute(text("INSERT INTO vocab_weeks VALUES (:user, :start, :goal, :topics)"),
                       {"user": user, "start": start.isoformat(), "goal": row.goal if row else None, "topics": row.topic_ids if row else "[]"})
    return {"start": start, "goal": row.goal if row else None, "topic_ids": json.loads(row.topic_ids) if row else [], "saved": row is not None}


def _week_stats(db, user: int, start: date) -> dict:
    params = {"user": user, "a": day_start(start), "b": day_start(start + timedelta(days=7))}
    learned = db.execute(text("""SELECT COUNT(*) AS new_words, COALESCE(SUM(last_correct = 1), 0) AS remembered,
        COALESCE(SUM(last_correct = 0), 0) AS not_remembered FROM vocab_progress
        WHERE user_id = :user AND first_studied_at >= :a AND first_studied_at < :b"""), params).first()
    activity = db.execute(text("""SELECT COUNT(*) AS attempts, COUNT(DISTINCT entry_id) AS words, COALESCE(SUM(correct), 0) AS correct
        FROM vocab_attempts WHERE user_id = :user AND created_at >= :a AND created_at < :b"""), params).first()
    assessments = db.execute(text("""SELECT id, kind, correct, total, completed_at FROM vocab_sessions WHERE user_id = :user
        AND mode = 'assessment' AND completed_at >= :a AND completed_at < :b ORDER BY completed_at"""), params)
    days = {(start + timedelta(days=offset)).isoformat(): 0 for offset in range(7)}
    for (created,) in db.execute(text("SELECT created_at FROM vocab_attempts WHERE user_id = :user AND created_at >= :a AND created_at < :b"), params):
        day = local_day(parse_stamp(created)).isoformat()
        days[day] = days.get(day, 0) + 1
    return {**dict(learned._mapping), **dict(activity._mapping), "assessments": [dict(row._mapping) for row in assessments],
            "days": [{"date": day, "attempts": count} for day, count in days.items()]}


def _week_payload(db, user: int, start: date, goal, topic_ids) -> dict:
    names = {row.id: dict(row._mapping) for row in db.execute(text("SELECT id, english, vietnamese FROM vocab_topics"))}
    return {"start": start.isoformat(), "end": (start + timedelta(days=6)).isoformat(), "goal": goal,
            "topics": [names[topic] for topic in topic_ids if topic in names], **_week_stats(db, user, start)}


@router.get("/week")
def week(identity=Depends(admin_read_identity), db: Session = Depends(db_session)):
    user = identity.user.id
    current = _week(db, user)
    past = db.execute(text("SELECT start_date, goal, topic_ids FROM vocab_weeks WHERE user_id = :user AND start_date < :start ORDER BY start_date DESC"),
                      {"user": user, "start": current["start"].isoformat()})
    return {"current": {**_week_payload(db, user, current["start"], current["goal"], current["topic_ids"]), "saved": current["saved"]},
            "history": [_week_payload(db, user, date.fromisoformat(row.start_date), row.goal, json.loads(row.topic_ids)) for row in past]}


class WeekSettings(BaseModel):
    goal: int | None = Field(default=None, ge=1, le=5000)
    topic_ids: list[str] = Field(default_factory=list, max_length=100)


@router.post("/week")
def save_week(body: WeekSettings, identity=Depends(admin_identity), db: Session = Depends(db_session)):
    known = {row[0] for row in db.execute(text("SELECT id FROM vocab_topics"))}
    if unknown := [topic for topic in body.topic_ids if topic not in known]:
        raise HTTPException(404, f"Unknown topic: {unknown[0]}")
    current = _week(db, identity.user.id, create=True)
    db.execute(text("UPDATE vocab_weeks SET goal = :goal, topic_ids = :topics WHERE user_id = :user AND start_date = :start"),
               {"goal": body.goal, "topics": json.dumps(list(dict.fromkeys(body.topic_ids))), "user": identity.user.id, "start": current["start"].isoformat()})
    db.commit()
    return week(identity, db)


@router.get("/weeks/{start}")
def week_detail(start: str, identity=Depends(admin_read_identity), db: Session = Depends(db_session)):
    user = identity.user.id
    row = db.execute(text("SELECT start_date, goal, topic_ids FROM vocab_weeks WHERE user_id = :user AND start_date = :start"), {"user": user, "start": start}).first()
    if row is None:
        raise HTTPException(404, "Week not found")
    first = date.fromisoformat(row.start_date)
    params = {**_context(identity), "a": day_start(first), "b": day_start(first + timedelta(days=7))}
    learned = db.execute(text(f"{WORD_SQL} WHERE p.first_studied_at >= :a AND p.first_studied_at < :b ORDER BY p.first_studied_at"), params)
    rule = rules()
    return {**_week_payload(db, user, first, row.goal, json.loads(row.topic_ids)), "words": [_word(item, rule) for item in learned]}


# --- recommendations ----------------------------------------------------------------------------

def _open_entries(db, user: int) -> set[str]:
    rows = db.execute(text("SELECT items FROM vocab_sessions WHERE user_id = :user AND completed_at IS NULL"), {"user": user})
    return {entry for (items,) in rows for item in json.loads(items) if "result" not in item and "response" not in item for entry in item["entries"]}


@router.get("/recommendations")
def recommendations(
    kind: str = Query("recommended", pattern="^(recommended|topic|new|review|mixed|daily|weekly|custom)$"),
    topics: str = Query("", max_length=4000), entries: str = Query("", max_length=20000), exclude: str = Query("", max_length=20000),
    size: int = Query(10, ge=1, le=MAX_SESSION), new_ratio: float = Query(0.5, ge=0, le=1), seed: str = Query("", max_length=40),
    status: str = Query("all", pattern="^(all|due|forgotten|mistakes|stale|bookmarked|learning|reviewing|mastered)$"),
    identity=Depends(admin_read_identity), db: Session = Depends(db_session),
):
    user, now, rule = identity.user.id, clock(), rules()
    stale = stamp(now - timedelta(days=STALE_DAYS))
    keep = {"all": lambda row: True, "due": lambda row: row["due"], "forgotten": lambda row: row["last_correct"] == 0,
            "mistakes": lambda row: (row["incorrect"] or 0) >= 2, "bookmarked": lambda row: row["bookmarked"],
            "stale": lambda row: row["stage"] is not None and not row["due"] and row["last_studied_at"] <= stale,
            "learning": lambda row: row["learning_status"] == "learning", "reviewing": lambda row: row["learning_status"] == "reviewing",
            "mastered": lambda row: row["learning_status"] == "mastered"}[status]
    current = _week(db, user)
    topic_filter = {value for value in topics.split(",") if value}
    excluded = {value for value in exclude.split(",") if value}
    rows = [_word(row, rule) for row in db.execute(text(WORD_SQL), _context(identity))]
    for row in rows:
        row["topics"] = set(row["topic_ids"])
    if kind == "custom":
        wanted = [value for value in entries.split(",") if value][:MAX_SESSION]
        by_id = {row["id"]: row for row in rows}
        if wanted:
            _require_entries(db, wanted)
        chosen = [by_id[value] for value in wanted]
        return {"kind": kind, "available": len(chosen), "items": [_recommended(row, []) for row in chosen]}
    if kind == "topic" and not topic_filter:
        raise HTTPException(422, "Choose at least one topic")
    if topic_filter:
        rows = [row for row in rows if row["topics"] & topic_filter]
    rows = [row for row in rows if row["id"] not in excluded and keep(row)]
    week_start, today_start = day_start(current["start"]), day_start(local_day(now))
    context = dict(now=now, week_start=week_start, today_start=today_start, preferred=set(current["topic_ids"]) | topic_filter,
                   open_entries=_open_entries(db, user), seed=seed, rule=rule)
    for row in rows:
        row["score"], row["reasons"] = score(row, **context)
    ranked = lambda items: sorted(items, key=lambda row: (-row["score"], row["english"].casefold(), row["id"]))  # noqa: E731
    studied = [row for row in rows if row["stage"] is not None]
    fresh = [row for row in rows if row["stage"] is None]
    if kind == "new":
        chosen = ranked(fresh)[:size]
    elif kind == "review":
        chosen = ranked(studied)[:size]
    elif kind == "mixed":
        new_count = round(size * new_ratio)
        review = ranked(studied)[:size - new_count]
        chosen = review + ranked(fresh)[:size - len(review)]
    elif kind == "daily":
        today = [row for row in studied if row["last_studied_at"] >= today_start] or [row for row in studied if row["first_studied_at"] >= week_start]
        chosen = sorted(today, key=lambda row: row["last_studied_at"], reverse=True)[:size]
    elif kind == "weekly":
        chosen = sorted((row for row in studied if row["first_studied_at"] >= week_start), key=lambda row: row["first_studied_at"])[:size]
    else:
        chosen = ranked(rows)[:size]
    available = {"new": len(fresh), "review": len(studied)}.get(kind, len(rows))
    return {"kind": kind, "available": available, "items": [_recommended(row, row.get("reasons", [])) for row in chosen]}


def _recommended(row: dict, reasons: list[str]) -> dict:
    return {key: value for key, value in row.items() if key not in {"topics", "score"}} | {"reasons": reasons}


# --- sessions -----------------------------------------------------------------------------------

class SessionRequest(BaseModel):
    kind: str = Field(pattern="^(recommended|topic|new|review|mixed|daily|weekly|custom|retry)$")
    mode: str = Field(pattern="^(practice|assessment)$")
    entry_ids: list[str] = Field(min_length=1, max_length=MAX_SESSION)
    exercises: list[str] = Field(min_length=1, max_length=len(EXERCISES))


class AnswerRequest(BaseModel):
    index: int = Field(ge=0)
    answer: dict | None = None  # None skips the question without recording an attempt


def _entries(db) -> dict[str, dict]:
    rows = db.execute(text("""SELECT e.id, e.english, e.ipa, e.vietnamese,
        (SELECT group_concat(topic_id) FROM vocab_memberships m WHERE m.entry_id = e.id) AS topic_ids FROM vocab_entries e"""))
    entries = {row.id: {**dict(row._mapping), "topics": set((row.topic_ids or "").split(","))} for row in rows}
    return entries


def _expected(entries: dict[str, dict], ids: list[str]) -> list[dict]:
    return [{key: entries[entry][key] for key in ("id", "english", "ipa", "vietnamese")} for entry in ids]


def _load_session(db, user: int, session_id: int):
    row = db.execute(text("SELECT * FROM vocab_sessions WHERE id = :id AND user_id = :user"), {"id": session_id, "user": user}).first()
    if row is None:
        raise HTTPException(404, "Session not found")
    return row


def _record(db, user: int, session, item: dict, results: list, counted: bool) -> None:
    now, rule = clock(), rules()
    for entry_id, correct, answer in results:
        db.execute(text("""INSERT INTO vocab_attempts (user_id, entry_id, session_id, exercise, mode, answer, correct, counted, created_at)
            VALUES (:user, :entry, :session, :exercise, :mode, :answer, :correct, :counted, :now)"""),
                   {"user": user, "entry": entry_id, "session": session.id, "exercise": item["type"], "mode": session.mode,
                    "answer": answer[:200], "correct": int(correct), "counted": int(counted), "now": stamp(now)})
        if not counted:
            continue
        old = db.execute(text("SELECT * FROM vocab_progress WHERE user_id = :user AND entry_id = :entry"), {"user": user, "entry": entry_id}).first()
        new = apply_answer(dict(old._mapping) if old else None, correct, now, rule)
        db.execute(text("""INSERT INTO vocab_progress (user_id, entry_id, stage, attempts, correct, incorrect, last_correct,
                first_studied_at, last_studied_at, last_reviewed_at, next_review_at)
            VALUES (:user, :entry, :stage, :attempts, :correct, :incorrect, :last_correct, :first_studied_at, :last_studied_at,
                :last_reviewed_at, :next_review_at)
            ON CONFLICT (user_id, entry_id) DO UPDATE SET stage = excluded.stage, attempts = excluded.attempts,
                correct = excluded.correct, incorrect = excluded.incorrect, last_correct = excluded.last_correct,
                last_studied_at = excluded.last_studied_at, last_reviewed_at = excluded.last_reviewed_at,
                next_review_at = excluded.next_review_at"""),
                   {key: new[key] for key in ("stage", "attempts", "correct", "incorrect", "last_correct", "first_studied_at",
                                              "last_studied_at", "last_reviewed_at", "next_review_at")} | {"user": user, "entry": entry_id})
    _week(db, user, create=True)


def _session_view(row, items: list[dict] | None = None) -> dict:
    items = items if items is not None else json.loads(row.items)
    done = row.completed_at is not None
    reveal = done or row.mode == "practice"
    view = [public_item(item, reveal) | ({"response": item["response"]} if "response" in item else {}) for item in items]
    answered = sum(1 for item in items if "result" in item or "response" in item)
    summary = None
    if done:
        wrong = [expected for item in items if "result" in item for expected, entry in zip(item["result"]["expected"], item["result"]["entries"]) if not entry["correct"]]
        skipped = [entry for item in items if "result" not in item for entry in item["entries"]]
        summary = {"correct": row.correct, "total": row.total, "wrong": wrong, "skipped": skipped}
    return {"id": row.id, "kind": row.kind, "mode": row.mode, "position": row.position, "created_at": row.created_at,
            "completed_at": row.completed_at, "answered": answered, "items": view, "summary": summary}


@router.post("/sessions")
def create_session(body: SessionRequest, identity=Depends(admin_identity), db: Session = Depends(db_session)):
    ids = list(dict.fromkeys(body.entry_ids))
    kinds = [kind for kind in dict.fromkeys(body.exercises) if kind in EXERCISES and not (body.mode == "assessment" and kind in PRACTICE_ONLY)]
    if not kinds:
        raise HTTPException(422, "Choose at least one exercise type allowed in this mode")
    _require_entries(db, ids)
    pool = _entries(db)
    items = build_items([pool[key] for key in ids], list(pool.values()), kinds, random.SystemRandom().randrange(2**31))
    session_id = db.execute(text("""INSERT INTO vocab_sessions (user_id, kind, mode, items, created_at, total)
        VALUES (:user, :kind, :mode, :items, :now, :total) RETURNING id"""),
        {"user": identity.user.id, "kind": body.kind, "mode": body.mode, "items": json.dumps(items, ensure_ascii=False),
         "now": stamp(clock()), "total": len(ids)}).scalar_one()
    db.commit()
    return _session_view(_load_session(db, identity.user.id, session_id))


@router.get("/sessions")
def list_sessions(state: str = Query("open", pattern="^(open|done)$"), limit: int = Query(20, ge=1, le=100),
                  identity=Depends(admin_read_identity), db: Session = Depends(db_session)):
    condition = "completed_at IS NULL" if state == "open" else "completed_at IS NOT NULL"
    rows = db.execute(text(f"SELECT * FROM vocab_sessions WHERE user_id = :user AND {condition} ORDER BY id DESC LIMIT :limit"),
                      {"user": identity.user.id, "limit": limit})
    result = []
    for row in rows:
        items = json.loads(row.items)
        result.append({"id": row.id, "kind": row.kind, "mode": row.mode, "created_at": row.created_at, "completed_at": row.completed_at,
                       "correct": row.correct, "total": row.total, "questions": len(items),
                       "answered": sum(1 for item in items if "result" in item or "response" in item)})
    return result


@router.get("/sessions/{session_id}")
def get_session(session_id: int, identity=Depends(admin_read_identity), db: Session = Depends(db_session)):
    return _session_view(_load_session(db, identity.user.id, session_id))


@router.post("/sessions/{session_id}/answer")
def answer(session_id: int, body: AnswerRequest, identity=Depends(admin_identity), db: Session = Depends(db_session)):
    user = identity.user.id
    session = _load_session(db, user, session_id)
    if session.completed_at:
        raise HTTPException(409, "Session already completed")
    items = json.loads(session.items)
    if body.index >= len(items):
        raise HTTPException(422, "No such question")
    item, response = items[body.index], {}
    if body.answer is not None:
        clean_answer = {key: body.answer[key] for key in ("option", "text", "pairs", "recalled") if key in body.answer}
        if session.mode == "assessment":
            item["response"] = clean_answer
            response = {"saved": True}
        else:
            entries = _entries(db)
            results = grade(item, clean_answer, entries)
            first = "result" not in item
            _record(db, user, session, item, results, counted=first)
            feedback = {"correct": all(correct for _, correct, _ in results),
                        "entries": [{"id": entry, "correct": correct, "answer": given} for entry, correct, given in results],
                        "expected": _expected(entries, item["entries"])}
            if first:
                item["result"] = {**feedback, "tries": 1}
            else:
                item["result"]["tries"] += 1
            response = {**feedback, "first_try": first, "first_try_correct": item["result"]["correct"]}
    db.execute(text("UPDATE vocab_sessions SET items = :items, position = MAX(position, :position) WHERE id = :id"),
               {"items": json.dumps(items, ensure_ascii=False), "position": body.index + 1, "id": session.id})
    db.commit()
    return response


@router.post("/sessions/{session_id}/complete")
def complete(session_id: int, identity=Depends(admin_identity), db: Session = Depends(db_session)):
    user = identity.user.id
    session = _load_session(db, user, session_id)
    if session.completed_at:
        return _session_view(session)
    items = json.loads(session.items)
    if session.mode == "assessment":
        pool = _entries(db)
        for item in items:
            if "response" in item:
                results = grade(item, item["response"], pool)
                _record(db, user, session, item, results, counted=True)
                item["result"] = {"correct": all(correct for _, correct, _ in results),
                                  "entries": [{"id": entry, "correct": correct, "answer": given} for entry, correct, given in results],
                                  "expected": _expected(pool, item["entries"])}
    correct = sum(1 for item in items if "result" in item for entry in item["result"]["entries"] if entry["correct"])
    db.execute(text("UPDATE vocab_sessions SET items = :items, completed_at = :now, correct = :correct WHERE id = :id"),
               {"items": json.dumps(items, ensure_ascii=False), "now": stamp(clock()), "correct": correct, "id": session.id})
    _week(db, user, create=True)
    db.commit()
    return _session_view(_load_session(db, user, session_id))


# --- overview -----------------------------------------------------------------------------------

@router.get("/overview")
def overview(identity=Depends(admin_read_identity), db: Session = Depends(db_session)):
    params = _context(identity)
    counts = db.execute(text("""SELECT COUNT(*) AS total, COUNT(p.entry_id) AS studied,
        COALESCE(SUM(p.stage < 2), 0) AS learning, COALESCE(SUM(p.stage >= 2 AND p.stage < :mastery), 0) AS reviewing,
        COALESCE(SUM(p.stage >= :mastery), 0) AS mastered, COALESCE(SUM(p.next_review_at <= :now), 0) AS due,
        COALESCE(SUM(p.last_correct = 0), 0) AS forgotten, COALESCE(SUM(p.incorrect >= 2), 0) AS mistakes,
        COALESCE(SUM(p.last_studied_at <= :stale AND p.next_review_at > :now), 0) AS stale,
        COUNT(b.entry_id) AS bookmarked
        FROM vocab_entries e LEFT JOIN vocab_progress p ON p.entry_id = e.id AND p.user_id = :user
        LEFT JOIN vocab_bookmarks b ON b.entry_id = e.id AND b.user_id = :user"""), params).first()
    topic_count = db.execute(text("SELECT COUNT(*) FROM vocab_topics")).scalar_one()
    current = _week(db, identity.user.id)
    return {"counts": dict(counts._mapping), "topics": topic_count, "open_sessions": list_sessions("open", 5, identity, db),
            "week": _week_payload(db, identity.user.id, current["start"], current["goal"], current["topic_ids"]), "rules": rules().public()}
