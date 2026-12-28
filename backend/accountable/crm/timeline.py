"""Timelines (BR-6, TL-1 to TL-4): one list of a record's activities and automatic entries,
newest first, worked out when read so a new main contact takes a deal's activities with them.
Each entry names who logged the activity or made the change (WHO-2).
"""

import base64
import json
from datetime import date, datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    Connection,
    Date,
    Integer,
    Select,
    String,
    and_,
    cast,
    func,
    literal,
    null,
    or_,
    select,
    true,
    union_all,
)
from sqlalchemy.sql.elements import ColumnElement

from accountable import clock
from accountable.crm import rules
from accountable.crm.contacts import full_name
from accountable.crm.tables import activities, contacts, deals, events, organizations
from accountable.db import users

PAGE_SIZE = 50
ACTIVITY, EVENT = 0, 1


def _constant(value: object, type_: Any) -> Any:
    # Typed in the SQL itself: Postgres can't tell the type of a bare parameter in a UNION.
    return cast(literal(value), type_)


def _activity_part(where: ColumnElement[bool]) -> Select[*tuple[Any, ...]]:
    return select(
        _constant(ACTIVITY, Integer).label("source"),
        activities.c.id,
        _constant("activity", String).label("kind"),
        activities.c.type,
        activities.c.description,
        cast(null(), String).label("from_value"),
        cast(null(), String).label("to_value"),
        activities.c.occurred_at,
        activities.c.created_at.label("recorded_at"),
        activities.c.follow_up_on,
        activities.c.done,
        activities.c.contact_id,
        activities.c.deal_id,
        activities.c.created_by.label("by"),
    ).where(where)


def _event_part(where: ColumnElement[bool]) -> Select[*tuple[Any, ...]]:
    return select(
        _constant(EVENT, Integer).label("source"),
        events.c.id,
        events.c.kind,
        cast(null(), String).label("type"),
        cast(null(), String).label("description"),
        events.c.from_value,
        events.c.to_value,
        events.c.occurred_at,
        events.c.occurred_at.label("recorded_at"),
        cast(null(), Date).label("follow_up_on"),
        _constant(False, Boolean).label("done"),
        events.c.contact_id,
        events.c.deal_id,
        events.c.created_by.label("by"),
    ).where(where)


def _with_records(
    activity_where: ColumnElement[bool], event_where: ColumnElement[bool]
) -> tuple[Any, Select[*tuple[Any, ...]]]:
    entries = union_all(_activity_part(activity_where), _event_part(event_where)).subquery("entries")
    query = select(
        entries,
        deals.c.name.label("deal_name"),
        contacts.c.first_name,
        contacts.c.last_name,
        organizations.c.id.label("organization_id"),
        organizations.c.name.label("organization_name"),
        users.c.name.label("by_name"),
    ).select_from(
        entries.join(users, users.c.id == entries.c.by)
        .outerjoin(deals, deals.c.id == entries.c.deal_id)
        .outerjoin(contacts, contacts.c.id == entries.c.contact_id)
        .outerjoin(
            organizations, organizations.c.id == func.coalesce(deals.c.organization_id, contacts.c.organization_id)
        )
    )
    return entries, query


def shape_entry(row: Any, today: date, now: datetime) -> dict[str, Any]:
    is_activity = row.source == ACTIVITY
    if row.deal_id is not None:
        record = {"kind": "deal", "id": row.deal_id, "name": row.deal_name}
    else:
        record = {"kind": "contact", "id": row.contact_id, "name": full_name(row.first_name, row.last_name)}
    organization = (
        {"kind": "organization", "id": row.organization_id, "name": row.organization_name}
        if row.organization_id is not None
        else None
    )
    return {
        "key": f"{'activity' if is_activity else 'event'}-{row.id}",
        "kind": row.kind,
        "id": row.id,
        "type": row.type,
        "description": row.description,
        "from_value": row.from_value,
        "to_value": row.to_value,
        "occurred_at": row.occurred_at,
        "recorded_at": row.recorded_at,
        "follow_up_on": row.follow_up_on,
        "done": bool(row.done),
        "is_overdue": is_activity and rules.is_overdue(row.follow_up_on, bool(row.done), today),
        "is_upcoming": is_activity and row.occurred_at > now,
        "editable": is_activity,
        "by_name": row.by_name,
        "record": record,
        "organization": organization,
    }


def encode_cursor(row: Any) -> str:
    raw = json.dumps([row.occurred_at.isoformat(), row.source, row.id])
    return base64.urlsafe_b64encode(raw.encode()).decode().rstrip("=")


def decode_cursor(cursor: str) -> tuple[datetime, int, int] | None:
    try:
        padded = cursor + "=" * (-len(cursor) % 4)
        moment, source, entry_id = json.loads(base64.urlsafe_b64decode(padded))
        return datetime.fromisoformat(moment), int(source), int(entry_id)
    except (ValueError, TypeError):
        return None


def _page(
    conn: Connection,
    activity_where: ColumnElement[bool],
    event_where: ColumnElement[bool],
    before: str | None,
    limit: int,
) -> dict[str, Any]:
    entries, query = _with_records(activity_where, event_where)
    position = decode_cursor(before) if before else None
    if position is not None:
        moment, source, entry_id = position
        query = query.where(
            or_(
                entries.c.occurred_at < moment,
                and_(
                    entries.c.occurred_at == moment,
                    or_(entries.c.source < source, and_(entries.c.source == source, entries.c.id < entry_id)),
                ),
            )
        )
    query = query.order_by(entries.c.occurred_at.desc(), entries.c.source.desc(), entries.c.id.desc())
    rows = list(conn.execute(query.limit(limit + 1)))
    today, now = clock.today(), clock.now()
    more = len(rows) > limit
    rows = rows[:limit]
    return {
        "entries": [shape_entry(row, today, now) for row in rows],
        "next_before": encode_cursor(rows[-1]) if more and rows else None,
    }


def deal_timeline(
    conn: Connection, deal_id: int, *, before: str | None = None, limit: int = PAGE_SIZE
) -> dict[str, Any]:
    """Its activities and stage changes (DEAL-6)."""
    return _page(conn, activities.c.deal_id == deal_id, events.c.deal_id == deal_id, before, limit)


def contact_timeline(
    conn: Connection, contact_id: int, *, before: str | None = None, limit: int = PAGE_SIZE
) -> dict[str, Any]:
    """Their activities, the activities on deals they're the main contact of, and their
    status changes (CON-3). Their deals' stage changes aren't on it (detail 15).
    """
    their_deals = select(deals.c.id).where(deals.c.main_contact_id == contact_id)
    return _page(
        conn,
        or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals)),
        events.c.contact_id == contact_id,
        before,
        limit,
    )


def organization_timeline(
    conn: Connection, organization_id: int, *, before: str | None = None, limit: int = PAGE_SIZE
) -> dict[str, Any]:
    """Everything for its contacts and deals, each entry once (ORG-3)."""
    its_contacts = select(contacts.c.id).where(contacts.c.organization_id == organization_id)
    its_deals = select(deals.c.id).where(deals.c.organization_id == organization_id)
    return _page(
        conn,
        or_(activities.c.contact_id.in_(its_contacts), activities.c.deal_id.in_(its_deals)),
        or_(events.c.deal_id.in_(its_deals), events.c.contact_id.in_(its_contacts)),
        before,
        limit,
    )


def recent_entries(conn: Connection, limit: int = 10) -> list[dict[str, Any]]:
    """The newest logged activities, stage changes and status changes by when they were
    recorded (DASH-6). New records aren't entries, so they're never listed (detail 14).
    """
    entries, query = _with_records(true(), true())
    query = query.order_by(entries.c.recorded_at.desc(), entries.c.source.desc(), entries.c.id.desc())
    today, now = clock.today(), clock.now()
    return [shape_entry(row, today, now) for row in conn.execute(query.limit(limit))]
