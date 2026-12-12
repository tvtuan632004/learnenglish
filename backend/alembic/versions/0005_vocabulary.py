"""Vocabulary catalog (needs_review source data) and per-user learning records.

Catalog: topics, entries (one per word + meaning) and topic memberships with source line references.
Enrichment that the source does not contain yet (part of speech, senses, word forms, family,
collocations, examples, grammar links, CEFR, difficulty) lives in vocab_entries.details as JSON, so it
can be supplied later without a migration and is never shown unless present.

Learning: progress (one row per user and entry), sessions (generated questions and answers),
attempts (append-only answer history, which is also the review and mistake history), bookmarks and
7-day weeks (goal and preferred topics).
"""
from alembic import op

revision = "0005_vocabulary"
down_revision = "0004_knowledge_package"
branch_labels = None
depends_on = None

TABLES = ("vocab_weeks", "vocab_attempts", "vocab_sessions", "vocab_progress", "vocab_bookmarks",
          "vocab_memberships", "vocab_entries", "vocab_topics")


def upgrade():
    op.execute("""CREATE TABLE vocab_topics (
        id TEXT PRIMARY KEY NOT NULL, english TEXT NOT NULL, vietnamese TEXT NOT NULL,
        ordinal INTEGER NOT NULL
    )""")
    op.execute("""CREATE TABLE vocab_entries (
        id TEXT PRIMARY KEY NOT NULL, english TEXT NOT NULL, ipa TEXT NOT NULL, vietnamese TEXT NOT NULL,
        search_key TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'needs_review' CHECK (status IN ('needs_review', 'approved')),
        details TEXT NOT NULL DEFAULT '{}'
    )""")
    op.execute("CREATE INDEX ix_vocab_entries_english ON vocab_entries(english COLLATE NOCASE)")
    op.execute("""CREATE TABLE vocab_memberships (
        topic_id TEXT NOT NULL REFERENCES vocab_topics(id),
        entry_id TEXT NOT NULL REFERENCES vocab_entries(id),
        source TEXT NOT NULL, source_line INTEGER NOT NULL,
        PRIMARY KEY (topic_id, entry_id)
    )""")
    op.execute("CREATE INDEX ix_vocab_memberships_entry ON vocab_memberships(entry_id)")
    op.execute("""CREATE TABLE vocab_bookmarks (
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        entry_id TEXT NOT NULL REFERENCES vocab_entries(id),
        created_at TEXT NOT NULL,
        PRIMARY KEY (user_id, entry_id)
    )""")
    op.execute("""CREATE TABLE vocab_progress (
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        entry_id TEXT NOT NULL REFERENCES vocab_entries(id),
        stage INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0,
        correct INTEGER NOT NULL DEFAULT 0, incorrect INTEGER NOT NULL DEFAULT 0,
        last_correct INTEGER CHECK (last_correct IN (0, 1)),
        first_studied_at TEXT NOT NULL, last_studied_at TEXT NOT NULL,
        last_reviewed_at TEXT, next_review_at TEXT,
        PRIMARY KEY (user_id, entry_id)
    )""")
    op.execute("CREATE INDEX ix_vocab_progress_due ON vocab_progress(user_id, next_review_at)")
    op.execute("""CREATE TABLE vocab_sessions (
        id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        kind TEXT NOT NULL, mode TEXT NOT NULL CHECK (mode IN ('practice', 'assessment')),
        items TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL, completed_at TEXT,
        correct INTEGER, total INTEGER NOT NULL
    )""")
    op.execute("CREATE INDEX ix_vocab_sessions_user ON vocab_sessions(user_id, completed_at)")
    op.execute("""CREATE TABLE vocab_attempts (
        id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        entry_id TEXT NOT NULL REFERENCES vocab_entries(id),
        session_id INTEGER REFERENCES vocab_sessions(id),
        exercise TEXT NOT NULL, mode TEXT NOT NULL, answer TEXT NOT NULL DEFAULT '',
        correct INTEGER NOT NULL CHECK (correct IN (0, 1)), counted INTEGER NOT NULL CHECK (counted IN (0, 1)),
        created_at TEXT NOT NULL
    )""")
    op.execute("CREATE INDEX ix_vocab_attempts_user_time ON vocab_attempts(user_id, created_at)")
    op.execute("CREATE INDEX ix_vocab_attempts_user_entry ON vocab_attempts(user_id, entry_id, id)")
    op.execute("""CREATE TABLE vocab_weeks (
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        start_date TEXT NOT NULL, goal INTEGER CHECK (goal IS NULL OR goal > 0),
        topic_ids TEXT NOT NULL DEFAULT '[]',
        PRIMARY KEY (user_id, start_date)
    )""")


def downgrade():
    for table in TABLES:
        op.drop_table(table)
