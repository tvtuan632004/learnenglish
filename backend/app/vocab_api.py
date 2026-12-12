"""Vocabulary review catalog and personal self-check history."""
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, StrictBool
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.auth_api import admin_identity, admin_read_identity, db_session
from app.vocab_import import search_key

router = APIRouter(prefix="/api/vocabulary", tags=["vocabulary"])
PROGRESS = """
WITH progress AS (
    SELECT entry_id, COUNT(*) AS attempts, SUM(1-recalled) AS mistakes,
           MAX(id) AS latest FROM vocab_attempts WHERE user_id=:user GROUP BY entry_id
)
"""
WORD_FIELDS = """e.id,e.english,e.ipa,e.vietnamese,e.status,
    COALESCE(p.attempts,0) AS attempts,COALESCE(p.mistakes,0) AS mistakes,
    a.recalled AS recalled,a.studied_at AS studied_at,b.entry_id IS NOT NULL AS bookmarked,
    CASE WHEN a.id IS NULL THEN 'new' WHEN a.recalled=0 THEN 'forgotten'
         WHEN a.studied_at <= datetime('now','-7 days') THEN 'due' ELSE 'studied' END AS learning_status"""
JOINS = """LEFT JOIN progress p ON p.entry_id=e.id
    LEFT JOIN vocab_attempts a ON a.id=p.latest
    LEFT JOIN vocab_bookmarks b ON b.entry_id=e.id AND b.user_id=:user"""


@router.get("/topics")
def topics(identity=Depends(admin_read_identity), db: Session = Depends(db_session)):
    sql = PROGRESS + """SELECT t.*, COUNT(m.entry_id) AS total,
        COUNT(a.id) AS studied,
        SUM(CASE WHEN a.recalled=0 OR a.studied_at <= datetime('now','-7 days') THEN 1 ELSE 0 END) AS review
        FROM vocab_topics t JOIN vocab_memberships m ON t.id=m.topic_id
        LEFT JOIN progress p ON p.entry_id=m.entry_id LEFT JOIN vocab_attempts a ON a.id=p.latest
        GROUP BY t.id ORDER BY t.english"""
    return [dict(row) for row in db.execute(text(sql), {"user": identity.user.id}).mappings()]


@router.get("/words")
def words(
    topic: str | None = None, q: str = Query("", max_length=100),
    filter: str = Query("all", pattern="^(all|new|studied|review|bookmarked)$"),
    order: str = Query("alphabetical", pattern="^(alphabetical|recommended|recent)$"),
    page: int = Query(1, ge=1, le=10000), limit: int = Query(24, ge=1, le=200),
    identity=Depends(admin_read_identity), db: Session = Depends(db_session),
):
    search = search_key(q.strip()).replace("!", "!!").replace("%", "!%").replace("_", "!_")
    params = dict(user=identity.user.id, topic=topic, pattern=f"%{search}%", limit=limit, offset=(page - 1) * limit)
    predicates = {
        "all": "1=1", "new": "a.id IS NULL", "studied": "a.id IS NOT NULL",
        "review": "(a.recalled=0 OR a.studied_at <= datetime('now','-7 days'))",
        "bookmarked": "b.entry_id IS NOT NULL",
    }
    condition = """WHERE e.search_key LIKE :pattern ESCAPE '!' AND
        (:topic IS NULL OR EXISTS(SELECT 1 FROM vocab_memberships m WHERE m.entry_id=e.id AND m.topic_id=:topic))
        AND """ + predicates[filter]
    orders = {
        "alphabetical": "e.english COLLATE NOCASE, e.id",
        "recommended": """CASE WHEN a.recalled=0 THEN 0 WHEN a.studied_at <= datetime('now','-7 days') THEN 1
                     WHEN a.id IS NULL THEN 2 ELSE 3 END, p.mistakes DESC, e.english COLLATE NOCASE, e.id""",
        "recent": "a.id DESC, e.id",
    }
    base = f" FROM vocab_entries e {JOINS} {condition}"
    total = db.execute(text(PROGRESS + "SELECT COUNT(*)" + base), params).scalar_one()
    rows = db.execute(text(PROGRESS + f"SELECT {WORD_FIELDS}" + base + " ORDER BY " + orders[order] + " LIMIT :limit OFFSET :offset"), params)
    return {"total": total, "page": page, "items": [dict(row) for row in rows.mappings()]}


@router.get("/words/{entry_id}")
def detail(entry_id: str, identity=Depends(admin_read_identity), db: Session = Depends(db_session)):
    row = db.execute(text(PROGRESS + f"SELECT {WORD_FIELDS},e.details FROM vocab_entries e {JOINS} WHERE e.id=:entry"),
                     {"user": identity.user.id, "entry": entry_id}).mappings().first()
    if row is None:
        raise HTTPException(404, "Vocabulary entry not found")
    links = db.execute(text("""SELECT t.*, m.source, m.source_line FROM vocab_memberships m
        JOIN vocab_topics t ON m.topic_id=t.id WHERE m.entry_id=:entry ORDER BY t.english"""), {"entry": entry_id})
    return {**row, "topics": [dict(topic) for topic in links.mappings()]}


class Attempt(BaseModel):
    recalled: StrictBool


class Bookmark(BaseModel):
    saved: StrictBool


def require_entry(db, entry_id):
    if db.execute(text("SELECT 1 FROM vocab_entries WHERE id=:entry"), {"entry": entry_id}).scalar() is None:
        raise HTTPException(404, "Vocabulary entry not found")


@router.post("/words/{entry_id}/attempt", status_code=204)
def record_attempt(entry_id: str, attempt: Attempt, identity=Depends(admin_identity), db: Session = Depends(db_session)):
    require_entry(db, entry_id)
    db.execute(text("INSERT INTO vocab_attempts(user_id,entry_id,recalled) VALUES (:user,:entry,:recalled)"),
               {"user": identity.user.id, "entry": entry_id, "recalled": attempt.recalled})
    db.commit()


@router.post("/words/{entry_id}/bookmark", status_code=204)
def bookmark(entry_id: str, bookmark: Bookmark, identity=Depends(admin_identity), db: Session = Depends(db_session)):
    require_entry(db, entry_id)
    sql = ("INSERT INTO vocab_bookmarks VALUES (:user,:entry) ON CONFLICT DO NOTHING" if bookmark.saved else
           "DELETE FROM vocab_bookmarks WHERE user_id=:user AND entry_id=:entry")
    db.execute(text(sql), {"user": identity.user.id, "entry": entry_id})
    db.commit()


@router.get("/history")
def history(identity=Depends(admin_read_identity), db: Session = Depends(db_session)):
    rows = db.execute(text("""SELECT strftime('%Y-%W', studied_at) AS week, COUNT(*) AS attempts,
        COUNT(DISTINCT entry_id) AS words, SUM(1-recalled) AS mistakes
        FROM vocab_attempts WHERE user_id=:user GROUP BY week ORDER BY week DESC"""), {"user": identity.user.id})
    return [dict(row) for row in rows.mappings()]

