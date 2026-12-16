"""Reading, listing, adding and editing organizations (ORG-1, ORG-2)."""

from datetime import datetime
from typing import Any

from sqlalchemy import Connection, func, insert, select, update

from accountable import clock, meta
from accountable.db import contacts, deals, organizations
from accountable.errors import Duplicate, NotFound


def _query() -> Any:
    contact_counts = (
        select(contacts.c.organization_id, func.count().label("n"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    open_deals = (
        select(
            deals.c.organization_id,
            func.count().label("n"),
            func.sum(deals.c.value).label("value"),
        )
        .where(deals.c.stage.in_(meta.OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    return (
        select(
            organizations,
            func.coalesce(contact_counts.c.n, 0).label("contact_count"),
            func.coalesce(open_deals.c.n, 0).label("open_deal_count"),
            func.coalesce(open_deals.c.value, 0).label("open_value"),
        )
        .outerjoin(contact_counts, contact_counts.c.organization_id == organizations.c.id)
        .outerjoin(open_deals, open_deals.c.organization_id == organizations.c.id)
    )


def list_organizations(conn: Connection) -> list[dict[str, Any]]:
    rows = conn.execute(_query().order_by(func.lower(organizations.c.name)))
    return [dict(row._mapping) for row in rows]


def get_organization(conn: Connection, organization_id: int) -> dict[str, Any]:
    row = conn.execute(_query().where(organizations.c.id == organization_id)).first()
    if row is None:
        raise NotFound("Organization")
    return dict(row._mapping)


def organization_name(conn: Connection, organization_id: int) -> str | None:
    return conn.execute(
        select(organizations.c.name).where(organizations.c.id == organization_id)
    ).scalar()


def _check_unique_name(conn: Connection, name: str, organization_id: int | None = None) -> None:
    query = select(organizations.c.id, organizations.c.name).where(
        func.lower(organizations.c.name) == name.lower()
    )
    if organization_id is not None:
        query = query.where(organizations.c.id != organization_id)
    existing = conn.execute(query).first()
    if existing is not None:
        raise Duplicate(
            field="name",
            message=f"Another organization already has this name: {existing.name}.",
            kind="organization",
            record_id=existing.id,
            name=existing.name,
        )


def create_organization(conn: Connection, data: dict[str, Any], *, at: datetime | None = None) -> int:
    _check_unique_name(conn, data["name"])
    moment = at or clock.now()
    result = conn.execute(
        insert(organizations).values(
            name=data["name"],
            website=data.get("website"),
            industry=data.get("industry"),
            notes=data.get("notes"),
            created_at=moment,
            updated_at=moment,
        )
    )
    return int(result.inserted_primary_key[0])  # type: ignore[index]


def update_organization(conn: Connection, organization_id: int, changes: dict[str, Any]) -> None:
    get_organization(conn, organization_id)
    if "name" in changes:
        _check_unique_name(conn, changes["name"], organization_id)
    if changes:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == organization_id)
            .values(**changes, updated_at=clock.now())
        )
