"""The board's columns and totals for GET /api/pipeline (PIPE-1, PIPE-2, PIPE-6)."""

from datetime import timedelta
from typing import Any

from sqlalchemy import Connection, and_, or_

from accountable import clock
from accountable.crm import meta
from accountable.crm.deals import deal_query, shape_deal
from accountable.crm.tables import deals

CLOSED_WINDOW_DAYS = 30


def totals(cards: list[dict[str, Any]]) -> dict[str, int]:
    return {
        "count": len(cards),
        "value": sum(card["value"] for card in cards),
        "expected": meta.expected_revenue([(card["value"], card["probability"]) for card in cards]),
    }


def pipeline(conn: Connection) -> dict[str, Any]:
    """Six columns with their cards in order. Won and Lost hold the deals closed from 29 days
    ago to today, so the last 30 days including today.
    """
    today = clock.today()
    since = today - timedelta(days=CLOSED_WINDOW_DAYS - 1)
    query = deal_query().where(
        or_(
            deals.c.stage.in_(meta.OPEN_STAGES),
            and_(deals.c.stage.in_(meta.CLOSED_STAGES), deals.c.close_date >= since, deals.c.close_date <= today),
        )
    )
    by_stage: dict[str, list[dict[str, Any]]] = {stage: [] for stage in meta.STAGE_IDS}
    for row in conn.execute(query.order_by(deals.c.position, deals.c.id)):
        card = shape_deal(row, today)
        by_stage[card["stage"]].append(card)
    columns = [{"stage": stage, "deals": cards, **totals(cards)} for stage, cards in by_stage.items()]
    open_cards = [card for stage in meta.OPEN_STAGES for card in by_stage[stage]]
    return {"columns": columns, "totals": totals(open_cards)}
