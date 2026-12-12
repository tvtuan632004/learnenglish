"""Add Vocabulary catalog and personal study history."""
from alembic import op

revision = "0005_vocabulary"
down_revision = "0004_knowledge_package"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""CREATE TABLE vocab_topics (
        id TEXT PRIMARY KEY NOT NULL, english TEXT NOT NULL, vietnamese TEXT NOT NULL
    )""")
    op.execute("""CREATE TABLE vocab_entries (
        id TEXT PRIMARY KEY NOT NULL, english TEXT NOT NULL, ipa TEXT NOT NULL,
        vietnamese TEXT NOT NULL, search_key TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status = 'needs_review'),
        details TEXT NOT NULL DEFAULT '{}'
    )""")
    op.execute("""CREATE TABLE vocab_memberships (
        topic_id TEXT NOT NULL REFERENCES vocab_topics(id),
        entry_id TEXT NOT NULL REFERENCES vocab_entries(id),
        source TEXT NOT NULL, source_line INTEGER NOT NULL,
        PRIMARY KEY (topic_id, entry_id)
    )""")
    op.execute("CREATE INDEX ix_vocab_memberships_entry ON vocab_memberships(entry_id)")
    op.execute("""CREATE TABLE vocab_bookmarks (
        user_id INTEGER NOT NULL REFERENCES users(id), entry_id TEXT NOT NULL REFERENCES vocab_entries(id),
        PRIMARY KEY (user_id, entry_id)
    )""")
    op.execute("""CREATE TABLE vocab_attempts (
        id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
        entry_id TEXT NOT NULL REFERENCES vocab_entries(id),
        recalled INTEGER NOT NULL CHECK (recalled IN (0, 1)),
        studied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )""")
    op.execute("CREATE INDEX ix_vocab_attempts_user_entry ON vocab_attempts(user_id, entry_id, id)")


def downgrade():
    for table in ("vocab_attempts", "vocab_bookmarks", "vocab_memberships", "vocab_entries", "vocab_topics"):
        op.drop_table(table)
