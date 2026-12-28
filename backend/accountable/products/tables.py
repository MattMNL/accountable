"""The products' table, in the one `metadata` all the areas share. The migrations build the same one
(Decision 33).
"""

from sqlalchemy import Boolean, CheckConstraint, Column, Index, Integer, String, Table, func, true

from accountable import who
from accountable.db import metadata

# The highest price, $1,000,000.00, in cents (PROD-1).
MAX_CENTS = 100_000_000

products = Table(
    "products",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(120), nullable=False),
    Column("description", String(500)),
    # In cents, where a deal's value is in whole dollars (Decision 49).
    Column("unit_price_cents", Integer, nullable=False),
    # False once it's archived (detail 30).
    Column("is_active", Boolean, nullable=False, server_default=true()),
    *who.columns(),
    CheckConstraint(f"unit_price_cents >= 0 AND unit_price_cents <= {MAX_CENTS}", name="products_unit_price_cents"),
)
Index("ix_products_name_lower", func.lower(products.c.name), unique=True)
