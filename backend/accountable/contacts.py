"""Reading, listing, adding and editing contacts (CON-1, CON-2), with who added and last changed
each one (WHO-1).
"""

from datetime import datetime
from typing import Any

from sqlalchemy import Connection, func, insert, select, update

from accountable import clock, rules, users
from accountable.changes import differing
from accountable.db import contacts, organizations
from accountable.errors import Duplicate, FieldErrors, NotFound

ORGANIZATION_MISSING = "Choose an organization from the list."


def full_name(first_name: str, last_name: str | None) -> str:
    """Everywhere a contact's name shows, it reads "First Last" (detail 17)."""
    return f"{first_name} {last_name}" if last_name else first_name


def _query() -> Any:
    query = select(contacts, organizations.c.name.label("organization_name")).outerjoin(
        organizations, organizations.c.id == contacts.c.organization_id
    )
    return users.with_names(query, contacts)


def _shape(row: Any) -> dict[str, Any]:
    item = dict(row._mapping)
    item["name"] = full_name(item["first_name"], item["last_name"])
    return item


def list_contacts(conn: Connection, *, organization_id: int | None = None) -> list[dict[str, Any]]:
    query = _query()
    if organization_id is not None:
        query = query.where(contacts.c.organization_id == organization_id)
    rows = conn.execute(
        query.order_by(func.lower(contacts.c.first_name), func.lower(contacts.c.last_name), contacts.c.id)
    )
    return [_shape(row) for row in rows]


def get_contact(conn: Connection, contact_id: int) -> dict[str, Any]:
    row = conn.execute(_query().where(contacts.c.id == contact_id)).first()
    if row is None:
        raise NotFound("Contact")
    return _shape(row)


def _check_unique_email(conn: Connection, email: str | None, contact_id: int | None = None) -> None:
    if not email:
        return
    query = select(contacts.c.id, contacts.c.first_name, contacts.c.last_name).where(
        func.lower(contacts.c.email) == email.lower()
    )
    if contact_id is not None:
        query = query.where(contacts.c.id != contact_id)
    existing = conn.execute(query).first()
    if existing is not None:
        name = full_name(existing.first_name, existing.last_name)
        raise Duplicate(
            field="email",
            message=f"Another contact already uses this email: {name}.",
            kind="contact",
            record_id=existing.id,
            name=name,
        )


def _check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is None:
        return
    found = conn.execute(select(organizations.c.id).where(organizations.c.id == organization_id)).first()
    if found is None:
        raise FieldErrors({"organization_id": ORGANIZATION_MISSING})


def create_contact(conn: Connection, data: dict[str, Any], *, by: str, at: datetime | None = None) -> int:
    """Adds the contact, as added and last changed by the user `by`."""
    _check_unique_email(conn, data.get("email"))
    _check_organization(conn, data.get("organization_id"))
    moment = at or clock.now()
    new_id = conn.execute(
        insert(contacts)
        .values(
            first_name=data["first_name"],
            last_name=data.get("last_name"),
            email=data.get("email"),
            phone=data.get("phone"),
            job_title=data.get("job_title"),
            organization_id=data.get("organization_id"),
            status=data.get("status") or "lead",
            created_at=moment,
            updated_at=moment,
            created_by=by,
            updated_by=by,
        )
        .returning(contacts.c.id)
    ).scalar_one()
    return int(new_id)


def update_contact(conn: Connection, contact_id: int, changes: dict[str, Any], *, by: str) -> None:
    contact = get_contact(conn, contact_id)
    if "email" in changes:
        _check_unique_email(conn, changes["email"], contact_id)
    if "organization_id" in changes:
        _check_organization(conn, changes["organization_id"])
    fields = differing(contact, {key: value for key, value in changes.items() if key != "status"})
    if fields:
        conn.execute(
            update(contacts).where(contacts.c.id == contact_id).values(**fields, updated_at=clock.now(), updated_by=by)
        )
    if changes.get("status"):
        rules.change_status(conn, contact_id, changes["status"], by=by)
