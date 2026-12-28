from typing import Any

from fastapi import APIRouter, Query, Response

from accountable import db
from accountable.auth import CurrentUser
from accountable.crm import deals, deletes, timeline
from accountable.crm.schemas import DealCreate, DealImpact, DealMove, DealOut, DealUpdate, MoveResult, TimelinePage
from accountable.schemas import changes

router = APIRouter(prefix="/api/deals", tags=["deals"])


@router.get("", response_model=list[DealOut])
def list_all() -> Any:
    with db.read() as conn:
        return deals.list_deals(conn)


@router.post("", status_code=201, response_model=DealOut)
def create(body: DealCreate, user: CurrentUser) -> Any:
    with db.transaction() as conn:
        deal_id = deals.create_deal(conn, body.model_dump(), by=user.id)
        return deals.get_deal(conn, deal_id)


@router.get("/{deal_id}", response_model=DealOut)
def detail(deal_id: int) -> Any:
    with db.read() as conn:
        return deals.get_deal(conn, deal_id)


@router.patch("/{deal_id}", response_model=DealOut)
def edit(deal_id: int, body: DealUpdate, user: CurrentUser) -> Any:
    with db.transaction() as conn:
        deals.update_deal(conn, deal_id, changes(body), by=user.id)
        return deals.get_deal(conn, deal_id)


@router.post("/{deal_id}/move", response_model=MoveResult)
def move(deal_id: int, body: DealMove, user: CurrentUser) -> Any:
    with db.transaction() as conn:
        deals.move_deal(conn, deal_id, body.stage, before_id=body.before_id, after_id=body.after_id, by=user.id)
        return {"deal": deals.get_deal(conn, deal_id), "column": deals.column(conn, body.stage)}


@router.get("/{deal_id}/delete-impact", response_model=DealImpact)
def delete_impact(deal_id: int) -> Any:
    with db.read() as conn:
        return deletes.deal_impact(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def remove(deal_id: int) -> Response:
    with db.transaction() as conn:
        deletes.delete_deal(conn, deal_id)
    return Response(status_code=204)


@router.get("/{deal_id}/timeline", response_model=TimelinePage)
def timeline_page(deal_id: int, before: str | None = None, limit: int = Query(50, ge=1, le=200)) -> Any:
    with db.read() as conn:
        deals.get_deal(conn, deal_id)
        return timeline.deal_timeline(conn, deal_id, before=before, limit=limit)
