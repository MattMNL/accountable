"""People: who's signed in, their names, and the "Sample data" user (AUTH-5, Decision 32).

A person is saved in the users table from their token the first time they're seen, and again
whenever their email or name changes, so every record can name who added and changed it.
"""

from dataclasses import dataclass
from typing import Any

from sqlalchemy import Connection, Select, Table, select

from accountable import db

# Who added the sample data and everything that was there before people signed in. Migration
# 0002 adds this user.
SAMPLE_USER_ID = "00000000-0000-0000-0000-000000000000"
SAMPLE_USER_NAME = "Sample data"

# Where Supabase's dashboard, and other ways of adding people, keep a display name (detail 26).
NAME_KEYS = ("display_name", "full_name", "name")


@dataclass(frozen=True)
class User:
    """The person a request comes from, taken from their token (AUTH-3)."""

    id: str
    email: str | None
    name: str


def name_for(email: str | None, metadata: dict[str, Any] | None) -> str:
    """Detail 26: the display name set on their user in Supabase, or else the part of their
    email before the @.
    """
    for key in NAME_KEYS:
        value = (metadata or {}).get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()[:120]
    local_part = (email or "").split("@")[0].strip()
    return local_part[:120] or "Someone"


def from_claims(claims: dict[str, Any]) -> User:
    """The person a checked token belongs to. `sub` is their ID in Supabase."""
    email = claims.get("email") or None
    metadata = claims.get("user_metadata")
    return User(
        id=str(claims["sub"]),
        email=email,
        name=name_for(email, metadata if isinstance(metadata, dict) else None),
    )


def is_saved(conn: Connection, user: User) -> bool:
    row = conn.execute(select(db.users.c.email, db.users.c.name).where(db.users.c.id == user.id)).first()
    return row is not None and row.email == user.email and row.name == user.name


def save(conn: Connection, user: User) -> None:
    """Adds the person, or brings their email and name up to date."""
    db.upsert(conn, db.users, {"id": user.id, "email": user.email, "name": user.name}, key="id")


def remember(user: User) -> None:
    """Saves the person unless they're saved as they are, so most requests only read."""
    with db.read() as conn:
        if is_saved(conn, user):
            return
    with db.transaction() as conn:
        save(conn, user)


added_by = db.users.alias("added_by")
changed_by = db.users.alias("changed_by")


def with_names(query: Select[*tuple[Any, ...]], table: Table) -> Select[*tuple[Any, ...]]:
    """The query, with the names of who added and who last changed each row of `table` as
    `created_by_name` and `updated_by_name` (WHO-2).
    """
    return (
        query.add_columns(added_by.c.name.label("created_by_name"), changed_by.c.name.label("updated_by_name"))
        .join(added_by, added_by.c.id == table.c.created_by)
        .join(changed_by, changed_by.c.id == table.c.updated_by)
    )


def ensure_sample_user(conn: Connection) -> None:
    """Puts back the "Sample data" user, which the migrations add, for databases made without them."""
    save(conn, User(id=SAMPLE_USER_ID, email=None, name=SAMPLE_USER_NAME))
