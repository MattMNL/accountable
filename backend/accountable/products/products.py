"""Reading, listing, adding, editing and finding products (PROD-1 to PROD-3), with who added and last
changed each one (WHO-1). Archiving and restoring are edits of `is_active`, and nothing deletes a
product (PROD-5).
"""

from typing import Any

from sqlalchemy import Connection, insert, select, update

from accountable import clock, who
from accountable.changes import differing
from accountable.db import contains, fold
from accountable.errors import Duplicate, NotFound
from accountable.products import errors
from accountable.products.tables import products


def _query() -> Any:
    return who.with_names(select(products), products)


def list_products(conn: Connection) -> list[dict[str, Any]]:
    """Every product, archived ones included."""
    rows = conn.execute(_query().order_by(fold(products.c.name)))
    return [dict(row._mapping) for row in rows]


def get_product(conn: Connection, product_id: int) -> dict[str, Any]:
    row = conn.execute(_query().where(products.c.id == product_id)).first()
    if row is None:
        raise NotFound(errors.PRODUCT_NOT_FOUND)
    return dict(row._mapping)


def _check_unique_name(conn: Connection, name: str, product_id: int | None = None) -> None:
    """Detail 18. An archived product keeps its name, so it counts too (detail 30). fold() ignores the
    capitals of every letter on both databases, which the index on lower() doesn't on SQLite
    (Decision 35).
    """
    query = select(products.c.id, products.c.name, products.c.is_active).where(fold(products.c.name) == fold(name))
    if product_id is not None:
        query = query.where(products.c.id != product_id)
    existing = conn.execute(query).first()
    if existing is not None:
        problem = errors.name_in_use if existing.is_active else errors.archived_name_in_use
        raise Duplicate(
            field="name",
            problem=problem(existing.name),
            kind="product",
            record_id=existing.id,
            name=existing.name,
        )


def create_product(conn: Connection, data: dict[str, Any], *, by: str) -> int:
    """Adds the product, active, as added and last changed by the user `by`."""
    _check_unique_name(conn, data["name"])
    new_id = conn.execute(
        insert(products)
        .values(
            name=data["name"],
            description=data.get("description"),
            unit_price_cents=data["unit_price_cents"],
            **who.added(by, clock.now()),
        )
        .returning(products.c.id)
    ).scalar_one()
    return int(new_id)


def update_product(conn: Connection, product_id: int, changes: dict[str, Any], *, by: str) -> None:
    product = get_product(conn, product_id)
    if "name" in changes:
        _check_unique_name(conn, changes["name"], product_id)
    fields = differing(product, changes)
    if fields:
        conn.execute(
            update(products).where(products.c.id == product_id).values(**fields, **who.changed(by, clock.now()))
        )


def find_products(conn: Connection, text: str, limit: int) -> list[dict[str, Any]]:
    """The active products whose name contains the text, for the top bar's search (detail 20)."""
    rows = conn.execute(
        select(products.c.id, products.c.name, products.c.unit_price_cents)
        .where(products.c.is_active, contains(products.c.name, text))
        .order_by(fold(products.c.name))
        .limit(limit)
    )
    return [{"kind": "product", **row._mapping} for row in rows]
