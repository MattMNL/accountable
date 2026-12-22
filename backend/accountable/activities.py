"""Logging and editing activities (ACT-1, ACT-2). An activity stays on the contact or deal it
was logged on (Decision 7), and marking one done adds no timeline entry (detail 12). Each
records who logged it and who last changed it (WHO-1).
"""

from datetime import datetime
from typing import Any

from sqlalchemy import Connection, insert, select, update

from accountable import clock, rules, users
from accountable.changes import differing
from accountable.db import activities, contacts, deals
from accountable.errors import FieldErrors, NotFound
from accountable.schemas import ONE_RECORD_MESSAGE


def get_activity(conn: Connection, activity_id: int) -> dict[str, Any]:
    row = conn.execute(users.with_names(select(activities), activities).where(activities.c.id == activity_id)).first()
    if row is None:
        raise NotFound("Activity")
    item = dict(row._mapping)
    item["is_overdue"] = rules.is_overdue(item["follow_up_on"], item["done"], clock.today())
    return item


def _check_record(conn: Connection, contact_id: int | None, deal_id: int | None) -> None:
    if (contact_id is None) == (deal_id is None):
        raise FieldErrors({"record": ONE_RECORD_MESSAGE})
    if contact_id is not None:
        if conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first() is None:
            raise FieldErrors({"contact_id": "Choose a contact from the list."})
    elif conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first() is None:
        raise FieldErrors({"deal_id": "Choose a deal from the list."})


def create_activity(conn: Connection, data: dict[str, Any], *, by: str, at: datetime | None = None) -> int:
    """Logs the activity, as logged and last changed by the user `by`."""
    _check_record(conn, data.get("contact_id"), data.get("deal_id"))
    moment = at or clock.now()
    new_id = conn.execute(
        insert(activities)
        .values(
            type=data["type"],
            contact_id=data.get("contact_id"),
            deal_id=data.get("deal_id"),
            description=data["description"],
            occurred_at=data["occurred_at"],
            follow_up_on=data.get("follow_up_on"),
            done=bool(data.get("done", False)),
            created_at=moment,
            updated_at=moment,
            created_by=by,
            updated_by=by,
        )
        .returning(activities.c.id)
    ).scalar_one()
    return int(new_id)


def update_activity(conn: Connection, activity_id: int, changes: dict[str, Any], *, by: str) -> None:
    activity = get_activity(conn, activity_id)
    fields = {key: value for key, value in changes.items() if key not in ("contact_id", "deal_id")}
    if "done" in fields and fields["done"] is None:
        del fields["done"]
    fields = differing(activity, fields)
    if fields:
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(**fields, updated_at=clock.now(), updated_by=by)
        )


def create_many(conn: Connection, items: list[dict[str, Any]], *, by: str) -> None:
    """Logs many activities at once, for the sample data. Each item has the fields of
    create_activity plus `created_at`, when it was logged. `by` logged them all.
    """
    rows = []
    for item in items:
        if (item.get("contact_id") is None) == (item.get("deal_id") is None):
            raise FieldErrors({"record": ONE_RECORD_MESSAGE})
        rows.append(
            {
                "type": item["type"],
                "contact_id": item.get("contact_id"),
                "deal_id": item.get("deal_id"),
                "description": item["description"],
                "occurred_at": item["occurred_at"],
                "follow_up_on": item.get("follow_up_on"),
                "done": bool(item.get("done", False)),
                "created_at": item["created_at"],
                "updated_at": item["created_at"],
                "created_by": by,
                "updated_by": by,
            }
        )
    if rows:
        conn.execute(insert(activities), rows)
