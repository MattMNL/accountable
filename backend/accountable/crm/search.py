"""The top bar's search (SRCH-1): names containing the text, ignoring capitals, up to five
of each kind. For contacts it also matches the full name and the email, and of the products it
finds only the active ones. fold() ignores capitals the same way on SQLite and Postgres, accents
included (Decision 35).
"""

from typing import Any

from sqlalchemy import Connection, func, or_, select

from accountable.crm.contacts import full_name
from accountable.crm.tables import contacts, deals, organizations
from accountable.db import contains, fold
from accountable.products.products import find_products

LIMIT = 5


def search(conn: Connection, text: str) -> dict[str, list[dict[str, Any]]]:
    query = text.strip()
    if not query:
        return {"organizations": [], "contacts": [], "deals": [], "products": []}

    org_rows = conn.execute(
        select(organizations.c.id, organizations.c.name, organizations.c.industry)
        .where(contains(organizations.c.name, query))
        .order_by(fold(organizations.c.name))
        .limit(LIMIT)
    )
    whole_name = contacts.c.first_name + " " + func.coalesce(contacts.c.last_name, "")
    contact_rows = conn.execute(
        select(
            contacts.c.id,
            contacts.c.first_name,
            contacts.c.last_name,
            contacts.c.email,
            organizations.c.name.label("org"),
        )
        .outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
        .where(
            or_(
                contains(contacts.c.first_name, query),
                contains(contacts.c.last_name, query),
                contains(whole_name, query),
                contains(contacts.c.email, query),
            )
        )
        .order_by(fold(contacts.c.first_name), fold(contacts.c.last_name))
        .limit(LIMIT)
    )
    deal_rows = conn.execute(
        select(deals.c.id, deals.c.name, organizations.c.name.label("org"))
        .join(organizations, organizations.c.id == deals.c.organization_id)
        .where(contains(deals.c.name, query))
        .order_by(fold(deals.c.name), deals.c.id)
        .limit(LIMIT)
    )
    return {
        "organizations": [{"kind": "organization", "id": r.id, "name": r.name, "detail": r.industry} for r in org_rows],
        "contacts": [
            {
                "kind": "contact",
                "id": r.id,
                "name": full_name(r.first_name, r.last_name),
                "detail": " · ".join(part for part in [r.email, r.org] if part) or None,
            }
            for r in contact_rows
        ],
        "deals": [{"kind": "deal", "id": r.id, "name": r.name, "detail": r.org} for r in deal_rows],
        "products": find_products(conn, query, LIMIT),
    }
