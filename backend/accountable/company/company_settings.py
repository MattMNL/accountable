"""Reading and changing the company's settings, with who last changed them (SET-1, SET-4)."""

from decimal import Decimal
from typing import Any

from sqlalchemy import Connection, select, update

from accountable import clock, who
from accountable.changes import differing
from accountable.company.tables import company_settings


def _to_thousandths(rate: Decimal | None) -> int | None:
    """The rate as it's stored: 8.875% is 8875 (Decision 51)."""
    return None if rate is None else int(rate * 1000)


def _to_percentage(thousandths: int | None) -> float | None:
    """The rate as the API gives it. The nearest number to 8875 / 1000 is the one that's written 8.875."""
    return None if thousandths is None else thousandths / 1000


def _stored(conn: Connection) -> dict[str, Any]:
    # There's always one row (Decision 50).
    row = conn.execute(who.with_changer_name(select(company_settings), company_settings)).one()
    return dict(row._mapping)


def get_settings(conn: Connection) -> dict[str, Any]:
    settings = _stored(conn)
    return {**settings, "tax_rate": _to_percentage(settings["tax_rate_thousandths"])}


def update_settings(conn: Connection, changes: dict[str, Any], *, by: str) -> None:
    """Saves the settings in `changes`, as last changed by the user `by`, and leaves the others as they are."""
    values = dict(changes)
    if "tax_rate" in values:
        values["tax_rate_thousandths"] = _to_thousandths(values.pop("tax_rate"))
    fields = differing(_stored(conn), values)
    if fields:
        conn.execute(update(company_settings).values(**fields, **who.changed(by, clock.now())))
