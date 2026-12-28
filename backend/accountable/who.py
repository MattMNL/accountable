"""Who added each record and who last changed it, and when (WHO-1, WHO-2), for every area: the
columns its tables have, the values a save writes, and the names in the replies.
"""

from datetime import datetime
from typing import Any

from sqlalchemy import Column, DateTime, ForeignKey, Select, String, Table

from accountable import db


def column(name: str) -> Column[str]:
    """Who added or last changed a record, or made a change."""
    return Column(name, String(36), ForeignKey("users.id"), nullable=False, index=True)


def columns() -> list[Column[Any]]:
    """The four columns every record's table has. A new list each time, as a column belongs to one table."""
    return [
        Column("created_at", DateTime, nullable=False),
        Column("updated_at", DateTime, nullable=False),
        column("created_by"),
        column("updated_by"),
    ]


def added(by: str, at: datetime) -> dict[str, Any]:
    """The values of those columns for a new record: added, and last changed, by the user `by`."""
    return {"created_at": at, "updated_at": at, "created_by": by, "updated_by": by}


def changed(by: str, at: datetime) -> dict[str, Any]:
    """The values a change writes. One that changes nothing writes none (detail 27, changes.py)."""
    return {"updated_at": at, "updated_by": by}


_added_by = db.users.alias("added_by")
_changed_by = db.users.alias("changed_by")


def with_changer_name(query: Select[*tuple[Any, ...]], table: Table) -> Select[*tuple[Any, ...]]:
    """The query, with the name of who last changed each row of `table` as `updated_by_name`, for a table
    whose rows nobody adds, such as the company's settings (SET-4).
    """
    return query.add_columns(_changed_by.c.name.label("updated_by_name")).join(
        _changed_by, _changed_by.c.id == table.c.updated_by
    )


def with_names(query: Select[*tuple[Any, ...]], table: Table) -> Select[*tuple[Any, ...]]:
    """The query, with the names of who added and who last changed each row of `table` as
    `created_by_name` and `updated_by_name` (WHO-2).
    """
    with_adder_name = query.add_columns(_added_by.c.name.label("created_by_name")).join(
        _added_by, _added_by.c.id == table.c.created_by
    )
    return with_changer_name(with_adder_name, table)
