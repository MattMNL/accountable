"""Deleting records (DEL-1). Each delete counts what it will affect, for the dialog, then does
exactly that, step by step, inside the caller's one transaction (DEL-2).
"""

from sqlalchemy import Connection, Select, Table, delete, func, select, update

from accountable.crm import errors
from accountable.crm.tables import activities, contacts, deals, events, organizations
from accountable.errors import NotFound, Problem


def _count(conn: Connection, query: Select[int]) -> int:
    return int(conn.execute(select(func.count()).select_from(query.subquery())).scalar_one())


def _exists(conn: Connection, table: Table, record_id: int, missing: Problem) -> None:
    found = conn.execute(select(table.c.id).where(table.c.id == record_id)).first()
    if found is None:
        raise NotFound(missing)


def _deal_ids(organization_id: int) -> Select[int]:
    return select(deals.c.id).where(deals.c.organization_id == organization_id)


# --- What a delete will affect ----------------------------------------------------------


def organization_impact(conn: Connection, organization_id: int) -> dict[str, int]:
    _exists(conn, organizations, organization_id, errors.ORGANIZATION_NOT_FOUND)
    return {
        "deals": _count(conn, _deal_ids(organization_id)),
        "activities": _count(conn, select(activities.c.id).where(activities.c.deal_id.in_(_deal_ids(organization_id)))),
        "contacts": _count(conn, select(contacts.c.id).where(contacts.c.organization_id == organization_id)),
    }


def contact_impact(conn: Connection, contact_id: int) -> dict[str, int]:
    _exists(conn, contacts, contact_id, errors.CONTACT_NOT_FOUND)
    return {
        "activities": _count(conn, select(activities.c.id).where(activities.c.contact_id == contact_id)),
        "deals": _count(conn, select(deals.c.id).where(deals.c.main_contact_id == contact_id)),
    }


def deal_impact(conn: Connection, deal_id: int) -> dict[str, int]:
    _exists(conn, deals, deal_id, errors.DEAL_NOT_FOUND)
    return {"activities": _count(conn, select(activities.c.id).where(activities.c.deal_id == deal_id))}


# --- Deleting ---------------------------------------------------------------------------


def delete_organization(conn: Connection, organization_id: int) -> None:
    """Deletes its deals with their activities and stage changes. Its contacts stay, without
    an organization.
    """
    _exists(conn, organizations, organization_id, errors.ORGANIZATION_NOT_FOUND)
    deal_ids = _deal_ids(organization_id)
    conn.execute(delete(activities).where(activities.c.deal_id.in_(deal_ids)))
    conn.execute(delete(events).where(events.c.deal_id.in_(deal_ids)))
    _delete_deals_of(conn, organization_id)
    _release_contacts(conn, organization_id)
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))


def _delete_deals_of(conn: Connection, organization_id: int) -> None:
    conn.execute(delete(deals).where(deals.c.organization_id == organization_id))


def _release_contacts(conn: Connection, organization_id: int) -> None:
    conn.execute(update(contacts).where(contacts.c.organization_id == organization_id).values(organization_id=None))


def delete_contact(conn: Connection, contact_id: int) -> None:
    """Deletes the activities logged on them and their status changes, and removes them as
    the main contact of their deals. Those deals' own activities stay on the deals.
    """
    _exists(conn, contacts, contact_id, errors.CONTACT_NOT_FOUND)
    conn.execute(delete(activities).where(activities.c.contact_id == contact_id))
    conn.execute(delete(events).where(events.c.contact_id == contact_id))
    conn.execute(update(deals).where(deals.c.main_contact_id == contact_id).values(main_contact_id=None))
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


def delete_deal(conn: Connection, deal_id: int) -> None:
    """Deletes its activities and stage changes."""
    _exists(conn, deals, deal_id, errors.DEAL_NOT_FOUND)
    conn.execute(delete(activities).where(activities.c.deal_id == deal_id))
    conn.execute(delete(events).where(events.c.deal_id == deal_id))
    conn.execute(delete(deals).where(deals.c.id == deal_id))


def delete_activity(conn: Connection, activity_id: int) -> None:
    _exists(conn, activities, activity_id, errors.ACTIVITY_NOT_FOUND)
    conn.execute(delete(activities).where(activities.c.id == activity_id))
