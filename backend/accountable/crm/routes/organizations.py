from typing import Any

from fastapi import APIRouter, Query, Response

from accountable import db
from accountable.auth import CurrentUser
from accountable.crm import deletes, organizations, timeline
from accountable.crm.contacts import list_contacts
from accountable.crm.deals import list_deals
from accountable.crm.schemas import (
    OrganizationCreate,
    OrganizationDetail,
    OrganizationImpact,
    OrganizationOut,
    OrganizationUpdate,
    TimelinePage,
)
from accountable.schemas import changes

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


@router.get("", response_model=list[OrganizationOut])
def list_all() -> Any:
    with db.read() as conn:
        return organizations.list_organizations(conn)


@router.post("", status_code=201, response_model=OrganizationOut)
def create(body: OrganizationCreate, user: CurrentUser) -> Any:
    with db.transaction() as conn:
        organization_id = organizations.create_organization(conn, body.model_dump(), by=user.id)
        return organizations.get_organization(conn, organization_id)


@router.get("/{organization_id}", response_model=OrganizationDetail)
def detail(organization_id: int) -> Any:
    with db.read() as conn:
        organization = organizations.get_organization(conn, organization_id)
        organization["contacts"] = list_contacts(conn, organization_id=organization_id)
        organization["deals"] = list_deals(conn, organization_id=organization_id)
        return organization


@router.patch("/{organization_id}", response_model=OrganizationOut)
def edit(organization_id: int, body: OrganizationUpdate, user: CurrentUser) -> Any:
    with db.transaction() as conn:
        organizations.update_organization(conn, organization_id, changes(body), by=user.id)
        return organizations.get_organization(conn, organization_id)


@router.get("/{organization_id}/delete-impact", response_model=OrganizationImpact)
def delete_impact(organization_id: int) -> Any:
    with db.read() as conn:
        return deletes.organization_impact(conn, organization_id)


@router.delete("/{organization_id}", status_code=204)
def remove(organization_id: int) -> Response:
    with db.transaction() as conn:
        deletes.delete_organization(conn, organization_id)
    return Response(status_code=204)


@router.get("/{organization_id}/timeline", response_model=TimelinePage)
def timeline_page(organization_id: int, before: str | None = None, limit: int = Query(50, ge=1, le=200)) -> Any:
    with db.read() as conn:
        organizations.get_organization(conn, organization_id)
        return timeline.organization_timeline(conn, organization_id, before=before, limit=limit)
