"""The company's settings: their table, and its one row (SET-5, Decision 50).

The row has the settings of the made-up company in the sample data, last changed by "Sample data",
in a new database and in one that already has data. The team then replaces them with its own on the
Settings page. On Postgres it also turns on row-level security for the table, with no policies, as
0002 and 0003 do for the others (Decision 34).

Revision ID: 0004
Revises: 0003
"""

import sqlalchemy as sa
from alembic import op

from accountable import clock

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None

SAMPLE_USER_ID = "00000000-0000-0000-0000-000000000000"

SETTINGS = {
    "id": 1,
    "name": "Quillmere Software",
    "address": "120 Alder Row, Suite 300\nNew York, NY 10001",
    "email": "billing@quillmere.example",
    "phone": "+1 555-0140",
    "tax_label": "Sales tax",
    "tax_rate_thousandths": 8875,
    "payment_terms_days": 30,
    "quote_prefix": "QT-",
    "invoice_prefix": "INV-",
    "updated_by": SAMPLE_USER_ID,
}


def upgrade() -> None:
    company_settings = op.create_table(
        "company_settings",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("address", sa.Text),
        sa.Column("email", sa.String(254)),
        sa.Column("phone", sa.String(60)),
        sa.Column("tax_label", sa.String(60)),
        sa.Column("tax_rate_thousandths", sa.Integer),
        sa.Column("payment_terms_days", sa.Integer),
        sa.Column("quote_prefix", sa.String(10)),
        sa.Column("invoice_prefix", sa.String(10)),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.Column("updated_by", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.CheckConstraint("id = 1", name="company_settings_one_row"),
        sa.CheckConstraint(
            "tax_rate_thousandths >= 0 AND tax_rate_thousandths <= 100000", name="company_settings_tax_rate"
        ),
        sa.CheckConstraint(
            "payment_terms_days >= 0 AND payment_terms_days <= 365", name="company_settings_payment_terms"
        ),
    )
    op.create_index("ix_company_settings_updated_by", "company_settings", ["updated_by"])
    op.bulk_insert(company_settings, [{**SETTINGS, "updated_at": clock.now()}])
    if op.get_bind().dialect.name == "postgresql":
        op.execute('ALTER TABLE "company_settings" ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    op.drop_table("company_settings")
