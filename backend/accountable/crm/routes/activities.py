from typing import Any

from fastapi import APIRouter, Response

from accountable import db
from accountable.auth import CurrentUser
from accountable.crm import activities, deletes
from accountable.crm.schemas import ActivityCreate, ActivityOut, ActivityUpdate
from accountable.schemas import changes

router = APIRouter(prefix="/api/activities", tags=["activities"])


@router.post("", status_code=201, response_model=ActivityOut)
def create(body: ActivityCreate, user: CurrentUser) -> Any:
    with db.transaction() as conn:
        activity_id = activities.create_activity(conn, body.model_dump(), by=user.id)
        return activities.get_activity(conn, activity_id)


@router.get("/{activity_id}", response_model=ActivityOut)
def detail(activity_id: int) -> Any:
    with db.read() as conn:
        return activities.get_activity(conn, activity_id)


@router.patch("/{activity_id}", response_model=ActivityOut)
def edit(activity_id: int, body: ActivityUpdate, user: CurrentUser) -> Any:
    with db.transaction() as conn:
        activities.update_activity(conn, activity_id, changes(body), by=user.id)
        return activities.get_activity(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def remove(activity_id: int) -> Response:
    with db.transaction() as conn:
        deletes.delete_activity(conn, activity_id)
    return Response(status_code=204)
