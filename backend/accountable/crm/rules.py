"""The business rules: stage changes (BR-1), status changes (BR-5), late and overdue (BR-3)
and where a card sits in its column.

change_stage is the only code that changes a deal's stage. Drag, the keyboard, the deal
form, the deal page and the "Move to" menu all reach it through the API. Each change records
who made it (WHO-1).
"""

from datetime import date, datetime
from typing import Any

from sqlalchemy import Connection, bindparam, insert, select, update

from accountable import clock, who
from accountable.crm import errors, meta
from accountable.crm.tables import contacts, deals, events
from accountable.errors import NotFound


def is_late(stage: str, close_date: date, today: date) -> bool:
    """A deal is late from the day after its close date, while it's open."""
    return stage in meta.OPEN_STAGES and close_date < today


def is_overdue(follow_up_on: date | None, done: bool, today: date) -> bool:
    """A follow-up due today isn't overdue yet; it is from the next day."""
    return follow_up_on is not None and not done and follow_up_on < today


def _load_deal(conn: Connection, deal_id: int) -> Any:
    row = conn.execute(select(deals).where(deals.c.id == deal_id)).first()
    if row is None:
        raise NotFound(errors.DEAL_NOT_FOUND)
    return row


def change_stage(
    conn: Connection,
    deal_id: int,
    stage: str,
    *,
    by: str,
    before_id: int | None = None,
    after_id: int | None = None,
    at: datetime | None = None,
    place: bool = True,
) -> None:
    """BR-1, made by the user `by`. `at` back-dates the change for the sample data, and
    `place=False` leaves the card's position for the caller to set. A move within the same stage
    only changes the place, which doesn't count as changing the deal.
    """
    deal = _load_deal(conn, deal_id)
    moment = at or clock.now()
    if stage != deal.stage:
        _set_stage_and_probability(conn, deal, stage, moment, by)
        _set_close_date(conn, deal, stage, at)
        _raise_furthest_stage(conn, deal, stage)
        _make_main_contact_customer(conn, deal, stage, moment, by)
    if place:
        place_card(conn, deal_id, stage, before_id=before_id, after_id=after_id)


def _set_stage_and_probability(conn: Connection, deal: Any, stage: str, moment: datetime, by: str) -> None:
    """Step 1: the new stage takes its usual probability, and the timeline gets an entry."""
    conn.execute(
        update(deals)
        .where(deals.c.id == deal.id)
        .values(stage=stage, probability=meta.USUAL_PROBABILITY[stage], **who.changed(by, moment))
    )
    conn.execute(
        insert(events).values(
            kind="stage_changed",
            deal_id=deal.id,
            from_value=deal.stage,
            to_value=stage,
            occurred_at=moment,
            created_by=by,
        )
    )


def _set_close_date(conn: Connection, deal: Any, stage: str, at: datetime | None) -> None:
    """Step 2: Won and Lost close today. Reopening a deal leaves its close date alone."""
    if stage in meta.CLOSED_STAGES:
        closed_on = at.date() if at is not None else clock.today()
        conn.execute(update(deals).where(deals.c.id == deal.id).values(close_date=closed_on))


def _raise_furthest_stage(conn: Connection, deal: Any, stage: str) -> None:
    """Step 3: remember the furthest stage reached, for the funnel. Lost never counts."""
    if meta.stage_rank(stage) > meta.stage_rank(deal.furthest_stage):
        conn.execute(update(deals).where(deals.c.id == deal.id).values(furthest_stage=stage))


def _make_main_contact_customer(conn: Connection, deal: Any, stage: str, moment: datetime, by: str) -> None:
    """Step 4: winning a deal makes its main contact a customer (DEAL-8), made by whoever won it."""
    if stage == "won" and deal.main_contact_id is not None:
        change_status(conn, deal.main_contact_id, "customer", by=by, at=moment)


def change_status(conn: Connection, contact_id: int, status: str, *, by: str, at: datetime | None = None) -> None:
    """BR-5: every change of a contact's status adds a timeline entry, made by the user `by`."""
    current = conn.execute(select(contacts.c.status).where(contacts.c.id == contact_id)).scalar()
    if current is None:
        raise NotFound(errors.CONTACT_NOT_FOUND)
    if current == status:
        return
    moment = at or clock.now()
    conn.execute(update(contacts).where(contacts.c.id == contact_id).values(status=status, **who.changed(by, moment)))
    conn.execute(
        insert(events).values(
            kind="status_changed",
            contact_id=contact_id,
            from_value=current,
            to_value=status,
            occurred_at=moment,
            created_by=by,
        )
    )


def place_card(
    conn: Connection,
    deal_id: int,
    stage: str,
    *,
    before_id: int | None = None,
    after_id: int | None = None,
) -> None:
    """Step 5: put the card just before `before_id`, or just after `after_id` when only that
    is given, or at the top, then number the column's cards from 0.

    On Postgres, two people moving cards in one column at once would each renumber the column
    from what they read, so the column's rows are locked until the move is saved. SQLite takes
    the whole database's write lock at the start of the transaction instead (Decision 3).
    """
    column = list(
        conn.execute(
            select(deals.c.id)
            .where(deals.c.stage == stage, deals.c.id != deal_id)
            .order_by(deals.c.position, deals.c.id)
            .with_for_update()
        ).scalars()
    )
    column.insert(_insert_index(column, before_id, after_id), deal_id)
    renumber(conn, column)


def _insert_index(column: list[int], before_id: int | None, after_id: int | None) -> int:
    if before_id is not None and before_id in column:
        return column.index(before_id)
    if after_id is not None and after_id in column:
        return column.index(after_id) + 1
    return 0


def renumber(conn: Connection, ordered_ids: list[int]) -> None:
    """Give the cards positions 0, 1, 2... in the order given."""
    if not ordered_ids:
        return
    conn.execute(
        update(deals).where(deals.c.id == bindparam("deal_id")).values(position=bindparam("new_position")),
        [{"deal_id": deal_id, "new_position": index} for index, deal_id in enumerate(ordered_ids)],
    )
