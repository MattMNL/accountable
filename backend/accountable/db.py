"""The database: the engine, the five tables and how connections are set up.

This is the only module that knows the database is SQLite. The engine is made on first
use from ACCOUNTABLE_DB_PATH, so importing the app never touches a database file.
"""

import os
import tempfile
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
    func,
)

from accountable import meta

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_PATH = REPO_ROOT / "data" / "accountable.db"


def _in_list(column: str, values: list[str]) -> str:
    quoted = ", ".join("'" + v.replace("'", "''") + "'" for v in values)
    return f"{column} IN ({quoted})"


metadata = MetaData()

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(120), nullable=False),
    Column("website", String(300)),
    Column("industry", String(60)),
    Column("notes", Text),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    CheckConstraint(_in_list("industry", meta.INDUSTRIES), name="organizations_industry"),
)
Index("ix_organizations_name_lower", func.lower(organizations.c.name), unique=True)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("first_name", String(60), nullable=False),
    Column("last_name", String(60)),
    Column("email", String(254)),
    Column("phone", String(60)),
    Column("job_title", String(120)),
    Column("organization_id", Integer, ForeignKey("organizations.id"), index=True),
    Column("status", String(20), nullable=False, server_default="lead"),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    CheckConstraint(_in_list("status", meta.STATUS_IDS), name="contacts_status"),
)
Index("ix_contacts_email_lower", func.lower(contacts.c.email), unique=True)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(120), nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id"), nullable=False, index=True),
    Column("main_contact_id", Integer, ForeignKey("contacts.id"), index=True),
    Column("stage", String(20), nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("position", Integer, nullable=False, server_default="0"),
    Column("furthest_stage", String(20), nullable=False),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    CheckConstraint(_in_list("stage", meta.STAGE_IDS), name="deals_stage"),
    CheckConstraint(_in_list("furthest_stage", meta.FUNNEL_STAGES), name="deals_furthest_stage"),
    CheckConstraint("value >= 0 AND value <= 100000000", name="deals_value"),
    CheckConstraint("probability >= 0 AND probability <= 100", name="deals_probability"),
)
Index("ix_deals_stage_position", deals.c.stage, deals.c.position)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(20), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id"), index=True),
    Column("deal_id", Integer, ForeignKey("deals.id"), index=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    Column("follow_up_on", Date),
    Column("done", Boolean, nullable=False, server_default="0"),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    CheckConstraint(_in_list("type", meta.ACTIVITY_TYPE_IDS), name="activities_type"),
    CheckConstraint(
        "(contact_id IS NOT NULL AND deal_id IS NULL) OR (contact_id IS NULL AND deal_id IS NOT NULL)",
        name="activities_one_record",
    ),
)
Index("ix_activities_done_follow_up", activities.c.done, activities.c.follow_up_on)

events = Table(
    "events",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("kind", String(20), nullable=False),
    Column("deal_id", Integer, ForeignKey("deals.id"), index=True),
    Column("contact_id", Integer, ForeignKey("contacts.id"), index=True),
    Column("from_value", String(20)),
    Column("to_value", String(20), nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    CheckConstraint(
        "(kind = 'stage_changed' AND deal_id IS NOT NULL AND contact_id IS NULL)"
        " OR (kind = 'status_changed' AND contact_id IS NOT NULL AND deal_id IS NULL)",
        name="events_kind",
    ),
)
Index("ix_events_occurred_at", events.c.occurred_at)

ALL_TABLES = [organizations, contacts, deals, activities, events]


class UnsafeTestDatabase(RuntimeError):
    """Raised when a test run points at a database outside a temporary folder."""


def is_in_temp_folder(path: Path) -> bool:
    temp = Path(tempfile.gettempdir()).resolve()
    candidates = {temp, Path("/tmp").resolve()}
    resolved = path.resolve()
    return any(resolved.is_relative_to(folder) for folder in candidates)


def db_path() -> Path:
    """The database file, read from ACCOUNTABLE_DB_PATH each time it's asked for.

    While ACCOUNTABLE_TESTING is set, a path outside a temporary folder is refused,
    so a test run can never replace your own data.
    """
    raw = os.environ.get("ACCOUNTABLE_DB_PATH", "").strip()
    path = Path(raw).expanduser() if raw else DEFAULT_PATH
    if os.environ.get("ACCOUNTABLE_TESTING") and not is_in_temp_folder(path):
        raise UnsafeTestDatabase(
            f"Tests must use a database in a temporary folder, not {path}. Nothing was changed."
        )
    return path.resolve()


_engine: Engine | None = None


def _on_connect(dbapi_connection: Any, _record: Any) -> None:
    # Let SQLAlchemy's begin event below start transactions, not the driver.
    dbapi_connection.isolation_level = None
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.execute("PRAGMA busy_timeout=5000")
    cursor.close()


def _on_begin(conn: Connection) -> None:
    # A write takes the lock at the start, so it waits its turn instead of failing part-way.
    write = conn.get_execution_options().get("write", False)
    conn.exec_driver_sql("BEGIN IMMEDIATE" if write else "BEGIN")


def get_engine() -> Engine:
    global _engine
    if _engine is None:
        path = db_path()
        path.parent.mkdir(parents=True, exist_ok=True)
        engine = create_engine(
            f"sqlite:///{path}",
            connect_args={"check_same_thread": False, "timeout": 5},
        )
        event.listen(engine, "connect", _on_connect)
        event.listen(engine, "begin", _on_begin)
        _engine = engine
    return _engine


def reset_engine() -> None:
    """Forget the engine, so the next use reads ACCOUNTABLE_DB_PATH again."""
    global _engine
    if _engine is not None:
        _engine.dispose()
    _engine = None


def create_all() -> None:
    metadata.create_all(get_engine())


@contextmanager
def transaction() -> Iterator[Connection]:
    """One transaction for a change: everything in it is saved, or nothing is."""
    with get_engine().connect() as conn:
        conn.execution_options(write=True)
        with conn.begin():
            yield conn


@contextmanager
def read() -> Iterator[Connection]:
    """A read that sees one consistent snapshot of the data."""
    with get_engine().connect() as conn:
        with conn.begin():
            yield conn
