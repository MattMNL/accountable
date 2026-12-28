"""The company's settings: one row, which migration 0003 adds (Decision 49)."""

from sqlalchemy import CheckConstraint, Column, DateTime, Integer, String, Table, Text

from accountable import who
from accountable.db import metadata

# The row's ID. The table's check refuses any other, so there's never a second row.
ONLY_ID = 1

company_settings = Table(
    "company_settings",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=False),
    Column("name", String(120), nullable=False),
    Column("address", Text),
    Column("email", String(254)),
    Column("phone", String(60)),
    Column("tax_label", String(60)),
    # In thousandths of a percent, so 8.875% is 8875 and is always exact (Decision 50).
    Column("tax_rate_thousandths", Integer),
    Column("payment_terms_days", Integer),
    Column("quote_prefix", String(10)),
    Column("invoice_prefix", String(10)),
    Column("updated_at", DateTime, nullable=False),
    who.column("updated_by"),
    CheckConstraint(f"id = {ONLY_ID}", name="company_settings_one_row"),
    CheckConstraint("tax_rate_thousandths >= 0 AND tax_rate_thousandths <= 100000", name="company_settings_tax_rate"),
    CheckConstraint("payment_terms_days >= 0 AND payment_terms_days <= 365", name="company_settings_payment_terms"),
)
