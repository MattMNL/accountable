"""Every dashboard figure and the funnel (BR-7, DASH-1 to DASH-7), one small function each."""

from datetime import UTC, date, datetime, time, timedelta
from typing import Any

from sqlalchemy import Connection, and_, func, select

from accountable import clock, meta, rules
from accountable.contacts import full_name
from accountable.db import activities, contacts, deals, organizations
from accountable.timeline import recent_entries

FOLLOW_UP_DAYS = 7


def month_start(day: date, months_back: int = 0) -> date:
    """The first day of the month `months_back` months before the one `day` is in."""
    index = day.year * 12 + (day.month - 1) - months_back
    return date(index // 12, index % 12 + 1, 1)


def percent(part: int, whole: int) -> int | None:
    """part / whole as a whole percentage, rounded half up, or None when whole is 0."""
    if whole <= 0:
        return None
    return (part * 200 + whole) // (2 * whole)


def _open_deals(conn: Connection) -> list[Any]:
    return list(
        conn.execute(
            select(deals.c.stage, deals.c.value, deals.c.probability, deals.c.close_date).where(
                deals.c.stage.in_(meta.OPEN_STAGES)
            )
        )
    )


def _won_between(conn: Connection, start: date, end: date) -> list[Any]:
    """Won deals with a close date from start up to, but not including, end."""
    return list(
        conn.execute(
            select(deals.c.value, deals.c.close_date).where(
                deals.c.stage == "won", deals.c.close_date >= start, deals.c.close_date < end
            )
        )
    )


def figures(conn: Connection, open_deals: list[Any], today: date) -> dict[str, int]:
    """DASH-1: the four figures at the top."""
    this_month = _won_between(conn, month_start(today), month_start(today, -1))
    last_month = _won_between(conn, month_start(today, 1), month_start(today))
    overdue, due = follow_up_counts(conn, today)
    return {
        "open_value": sum(d.value for d in open_deals),
        "open_count": len(open_deals),
        "expected": meta.expected_revenue([(d.value, d.probability) for d in open_deals]),
        "won_this_month_value": sum(d.value for d in this_month),
        "won_this_month_count": len(this_month),
        "won_last_month_value": sum(d.value for d in last_month),
        "won_last_month_count": len(last_month),
        "follow_ups_overdue": overdue,
        "follow_ups_due": due,
    }


def follow_up_counts(conn: Connection, today: date) -> tuple[int, int]:
    """Overdue follow-ups, and those due from today to 7 days from today (Decision 6)."""
    not_done = and_(activities.c.done.is_(False), activities.c.follow_up_on.is_not(None))
    overdue = conn.execute(select(func.count()).where(not_done, activities.c.follow_up_on < today)).scalar_one()
    due = conn.execute(
        select(func.count()).where(
            not_done,
            activities.c.follow_up_on >= today,
            activities.c.follow_up_on <= today + timedelta(days=FOLLOW_UP_DAYS),
        )
    ).scalar_one()
    return int(overdue), int(due)


def months(conn: Connection, today: date) -> list[dict[str, Any]]:
    """DASH-2 and DASH-3: this month and the 11 before it, zeros where nothing was won."""
    starts = [month_start(today, back) for back in range(11, -1, -1)]
    won = _won_between(conn, starts[0], month_start(today, -1))
    totals = {start: {"value": 0, "count": 0} for start in starts}
    for deal in won:
        bucket = totals[month_start(deal.close_date)]
        bucket["value"] += deal.value
        bucket["count"] += 1
    return [{"month": start.strftime("%Y-%m"), **totals[start]} for start in starts]


def stages(open_deals: list[Any]) -> list[dict[str, Any]]:
    """DASH-4: value, count and expected revenue in each open stage."""
    result = []
    for stage in meta.OPEN_STAGES:
        in_stage = [d for d in open_deals if d.stage == stage]
        result.append(
            {
                "stage": stage,
                "count": len(in_stage),
                "value": sum(d.value for d in in_stage),
                "expected": meta.expected_revenue([(d.value, d.probability) for d in in_stage]),
            }
        )
    return result


def _window_start_utc(today: date) -> datetime:
    """The start of this month 11 months ago, at local midnight, in UTC like created_at."""
    local_midnight = datetime.combine(month_start(today, 11), time())
    return local_midnight.astimezone(UTC).replace(tzinfo=None)


def funnel(conn: Connection, today: date) -> list[dict[str, Any]]:
    """DASH-5: the deals added in the last 12 months, and how much of their value reached each
    stage. A deal counts at every stage up to the furthest it reached.
    """
    added = list(
        conn.execute(
            select(deals.c.value, deals.c.furthest_stage).where(deals.c.created_at >= _window_start_utc(today))
        )
    )
    steps: list[dict[str, Any]] = []
    for stage in meta.FUNNEL_STAGES:
        reached = [d for d in added if meta.stage_rank(d.furthest_stage) >= meta.stage_rank(stage)]
        value = sum(d.value for d in reached)
        carried = percent(value, steps[-1]["value"]) if steps else None
        steps.append({"stage": stage, "count": len(reached), "value": value, "carried": carried})
    return steps


def follow_ups(conn: Connection, today: date) -> list[dict[str, Any]]:
    """DASH-7: follow-ups not done that are overdue or due in the next 7 days, soonest first."""
    query = (
        select(
            activities,
            deals.c.name.label("deal_name"),
            contacts.c.first_name,
            contacts.c.last_name,
            organizations.c.id.label("organization_id"),
            organizations.c.name.label("organization_name"),
        )
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .outerjoin(
            organizations, organizations.c.id == func.coalesce(deals.c.organization_id, contacts.c.organization_id)
        )
        .where(
            activities.c.done.is_(False),
            activities.c.follow_up_on.is_not(None),
            activities.c.follow_up_on <= today + timedelta(days=FOLLOW_UP_DAYS),
        )
        .order_by(activities.c.follow_up_on, activities.c.occurred_at, activities.c.id)
    )
    return [_follow_up(row, today) for row in conn.execute(query)]


def _follow_up(row: Any, today: date) -> dict[str, Any]:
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
        "id": row.id,
        "type": row.type,
        "description": row.description,
        "follow_up_on": row.follow_up_on,
        "done": bool(row.done),
        "is_overdue": rules.is_overdue(row.follow_up_on, bool(row.done), today),
        "record": record,
        "organization": organization,
    }


def late_count(open_deals: list[Any], today: date) -> int:
    return sum(1 for d in open_deals if rules.is_late(d.stage, d.close_date, today))


def dashboard(conn: Connection) -> dict[str, Any]:
    today = clock.today()
    open_deals = _open_deals(conn)
    return {
        "today": today,
        "figures": figures(conn, open_deals, today),
        "months": months(conn, today),
        "stages": stages(open_deals),
        "funnel": funnel(conn, today),
        "follow_ups": follow_ups(conn, today),
        "recent": recent_entries(conn, 10),
        "late_count": late_count(open_deals, today),
    }
