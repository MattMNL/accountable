from typing import Any

from fastapi import APIRouter, Query, Response

from accountable import db
from accountable.auth import CurrentUser
from accountable.crm import contacts, deletes, timeline
from accountable.crm.deals import list_deals
from accountable.crm.schemas import ContactCreate, ContactDetail, ContactImpact, ContactOut, ContactUpdate, TimelinePage
from accountable.schemas import changes

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


@router.get("", response_model=list[ContactOut])
def list_all() -> Any:
    with db.read() as conn:
        return contacts.list_contacts(conn)


@router.post("", status_code=201, response_model=ContactOut)
def create(body: ContactCreate, user: CurrentUser) -> Any:
    with db.transaction() as conn:
        contact_id = contacts.create_contact(conn, body.model_dump(), by=user.id)
        return contacts.get_contact(conn, contact_id)


@router.get("/{contact_id}", response_model=ContactDetail)
def detail(contact_id: int) -> Any:
    with db.read() as conn:
        contact = contacts.get_contact(conn, contact_id)
        contact["deals"] = list_deals(conn, main_contact_id=contact_id)
        return contact


@router.patch("/{contact_id}", response_model=ContactOut)
def edit(contact_id: int, body: ContactUpdate, user: CurrentUser) -> Any:
    with db.transaction() as conn:
        contacts.update_contact(conn, contact_id, changes(body), by=user.id)
        return contacts.get_contact(conn, contact_id)


@router.get("/{contact_id}/delete-impact", response_model=ContactImpact)
def delete_impact(contact_id: int) -> Any:
    with db.read() as conn:
        return deletes.contact_impact(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def remove(contact_id: int) -> Response:
    with db.transaction() as conn:
        deletes.delete_contact(conn, contact_id)
    return Response(status_code=204)


@router.get("/{contact_id}/timeline", response_model=TimelinePage)
def timeline_page(contact_id: int, before: str | None = None, limit: int = Query(50, ge=1, le=200)) -> Any:
    with db.read() as conn:
        contacts.get_contact(conn, contact_id)
        return timeline.contact_timeline(conn, contact_id, before=before, limit=limit)
