"""Allow needs_review knowledge packages: topics, formulas, sources, categories, aliases."""

import sqlalchemy as sa
from alembic import op

revision = "0004_knowledge_package"
down_revision = "0003_demo_content"
branch_labels = None
depends_on = None

OLD_KINDS = "kind IN ('lesson','example','vocabulary','tip','question')"
NEW_KINDS = "kind IN ('lesson','example','vocabulary','tip','question','topic','formula','source','category')"
OLD_RELATIONS = "relation IN ('prerequisite','example','question','tip','vocabulary')"
NEW_RELATIONS = "relation IN ('prerequisite','example','question','tip','vocabulary','parent','formula','category','source_topic','source_context')"


def _recreate(kinds: str, statuses: str, relations: str) -> None:
    # SQLite cannot alter CHECK constraints, so batch mode copies each table. Foreign keys are
    # paused so the copy does not cascade, then checked before the migration is recorded.
    op.execute("PRAGMA foreign_keys=OFF")
    with op.batch_alter_table("content_items", recreate="always") as batch:
        batch.drop_constraint("ck_content_kind", type_="check")
        batch.drop_constraint("ck_content_demo_only", type_="check")
        batch.create_check_constraint("ck_content_kind", kinds)
        batch.create_check_constraint("ck_content_status", statuses)
    with op.batch_alter_table("content_links", recreate="always") as batch:
        batch.drop_constraint("ck_content_relation", type_="check")
        batch.create_check_constraint("ck_content_relation", relations)
    op.execute("PRAGMA foreign_keys=ON")
    if op.get_bind().exec_driver_sql("PRAGMA foreign_key_check").fetchall():
        raise RuntimeError("Foreign key check failed after rebuilding content tables")


def upgrade() -> None:
    _recreate(NEW_KINDS, "status IN ('demo','needs_review')", NEW_RELATIONS)
    op.create_table(
        "content_aliases",
        sa.Column("alias_id", sa.String(64), primary_key=True),
        sa.Column("item_id", sa.String(64), sa.ForeignKey("content_items.id"), nullable=False),
    )


def downgrade() -> None:
    op.execute("PRAGMA foreign_keys=OFF")  # must precede any DML, which opens a transaction
    op.drop_table("content_aliases")
    op.execute("DELETE FROM content_links WHERE source_id IN (SELECT id FROM content_items WHERE status <> 'demo') OR target_id IN (SELECT id FROM content_items WHERE status <> 'demo')")
    op.execute("DELETE FROM content_items WHERE status <> 'demo'")
    with op.batch_alter_table("content_items", recreate="always") as batch:
        batch.drop_constraint("ck_content_kind", type_="check")
        batch.drop_constraint("ck_content_status", type_="check")
        batch.create_check_constraint("ck_content_kind", OLD_KINDS)
        batch.create_check_constraint("ck_content_demo_only", "status = 'demo'")
    with op.batch_alter_table("content_links", recreate="always") as batch:
        batch.drop_constraint("ck_content_relation", type_="check")
        batch.create_check_constraint("ck_content_relation", OLD_RELATIONS)
    op.execute("PRAGMA foreign_keys=ON")
