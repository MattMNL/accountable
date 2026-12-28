"""The products (PROD-1): an empty table, so a database that already has data starts with no products
and the real price list starts clean (DATA-2).

Its name's index is unique on lower(), so two products can't share a name (detail 18). On Postgres it
also turns on row-level security, with no policies, as every migration that adds a table must
(Decision 34).

Revision ID: 0003
Revises: 0002
"""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "products",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("description", sa.String(500)),
        sa.Column("unit_price_cents", sa.Integer, nullable=False),
        sa.Column("is_active", sa.Boolean, nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.Column("created_by", sa.String(36), sa.ForeignKey("users.id"), nullable=False, index=True),
        sa.Column("updated_by", sa.String(36), sa.ForeignKey("users.id"), nullable=False, index=True),
        sa.CheckConstraint("unit_price_cents >= 0 AND unit_price_cents <= 100000000", name="products_unit_price_cents"),
    )
    op.create_index("ix_products_name_lower", "products", [sa.text("lower(name)")], unique=True)
    if op.get_bind().dialect.name == "postgresql":
        op.execute('ALTER TABLE "products" ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    op.drop_table("products")
