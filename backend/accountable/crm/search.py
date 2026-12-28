"""The top bar's search (SRCH-1): names containing the text, ignoring capitals, up to five
of each kind. For contacts it also matches the full name and the email. fold() ignores
capitals the same way on SQLite and Postgres, accents included (Decision 35).
"""

from typing import Any

from sqlalchemy import Connection, func, or_, select

from accountable.crm.contacts import full_name
from accountable.crm.tables import contacts, deals, organizations
from accountable.db import fold

LIMIT = 5


def like_pattern(text: str) -> str:
    """`%` and `_` match only themselves. Lowered as fold() lowers the column."""
    escaped = text.lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def search(conn: Connection, text: str) -> dict[str, list[dict[str, Any]]]:
    query = text.strip()
    if not query:
        return {"organizations": [], "contacts": [], "deals": []}
    pattern = like_pattern(query)

    def matches(column: Any) -> Any:
        return fold(column).like(pattern, escape="\\")

    org_rows = conn.execute(
        select(organizations.c.id, organizations.c.name, organizations.c.industry)
        .where(matches(organizations.c.name))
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
                matches(contacts.c.first_name),
                matches(contacts.c.last_name),
                matches(whole_name),
                matches(contacts.c.email),
            )
        )
        .order_by(fold(contacts.c.first_name), fold(contacts.c.last_name))
        .limit(LIMIT)
    )
    deal_rows = conn.execute(
        select(deals.c.id, deals.c.name, organizations.c.name.label("org"))
        .join(organizations, organizations.c.id == deals.c.organization_id)
        .where(matches(deals.c.name))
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
    }
