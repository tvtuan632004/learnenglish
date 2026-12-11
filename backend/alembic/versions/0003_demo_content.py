"""Store validated, unpublished demo knowledge and its reusable links."""

import sqlalchemy as sa
from alembic import op

revision = "0003_demo_content"
down_revision = "0002_accounts"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "content_items",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("kind", sa.String(24), nullable=False),
        sa.Column("status", sa.String(16), nullable=False),
        sa.Column("payload_json", sa.Text(), nullable=False),
        sa.Column("content_hash", sa.String(64), nullable=False),
        sa.Column("source_hash", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("kind IN ('lesson','example','vocabulary','tip','question')", name="ck_content_kind"),
        sa.CheckConstraint("status = 'demo'", name="ck_content_demo_only"),
    )
    op.create_table(
        "content_links",
        sa.Column("source_id", sa.String(64), sa.ForeignKey("content_items.id"), primary_key=True),
        sa.Column("relation", sa.String(24), primary_key=True),
        sa.Column("target_id", sa.String(64), sa.ForeignKey("content_items.id"), primary_key=True),
        sa.Column("ordinal", sa.Integer(), nullable=False),
        sa.CheckConstraint("relation IN ('prerequisite','example','question','tip','vocabulary')", name="ck_content_relation"),
        sa.CheckConstraint("ordinal >= 0", name="ck_content_ordinal"),
    )
    op.create_index("ix_content_links_target", "content_links", ["target_id"])


def downgrade() -> None:
    op.drop_index("ix_content_links_target", table_name="content_links")
    op.drop_table("content_links")
    op.drop_table("content_items")
