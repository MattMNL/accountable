"""The migrations, which build and update the tables on SQLite and Postgres (Decision 33).

The app runs them each time it starts, before it answers anything. A SQLite file made before
there were migrations has the tables of the first one, so it's marked as at 0001 and then
brought up to date. The versions are in `versions/`, and `env.py` runs them.
"""

from functools import cache
from pathlib import Path
from typing import Any

from alembic import command
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import Connection, inspect

from accountable import db

FOLDER = Path(__file__).parent
FIRST = "0001"


def config(connection: Connection | None = None) -> Config:
    """Alembic's settings, made here rather than in an alembic.ini, with the connection to use."""
    alembic_config = Config()
    alembic_config.set_main_option("script_location", str(FOLDER))
    alembic_config.attributes["connection"] = connection
    return alembic_config


@cache
def head() -> str:
    """The newest migration's revision."""
    revision = ScriptDirectory.from_config(config()).get_current_head()
    assert revision is not None
    return revision


def current_revision(connection: Connection) -> str | None:
    return MigrationContext.configure(connection).get_current_revision()


def _set_sqlite_foreign_keys(connection: Connection, on: bool) -> None:
    # SQLite rebuilds a table to add a required column linked to users, and it can't drop the
    # old table while other tables point at it with foreign keys on. The setting can't change
    # inside a transaction, so it's set on the driver's connection between them.
    raw: Any = connection.connection.dbapi_connection
    raw.execute(f"PRAGMA foreign_keys={'ON' if on else 'OFF'}")


def _check_sqlite_links(connection: Connection) -> None:
    """The migrations ran with foreign keys off, so they're checked before anything is saved."""
    broken = connection.exec_driver_sql("PRAGMA foreign_key_check").all()
    if broken:
        raise RuntimeError(f"The migrations would leave records linked to ones that don't exist: {broken[:5]}")


def upgrade() -> bool:
    """Brings the database up to date, in one transaction. Returns True when it had no tables
    before, so it's new and wants the sample data (DATA-2).
    """
    with db.get_engine().connect() as connection:
        is_new = not inspect(connection).has_table("organizations")
        revision = current_revision(connection)
        connection.rollback()
        if revision == head():
            return is_new
        is_sqlite = connection.dialect.name == "sqlite"
        if is_sqlite:
            _set_sqlite_foreign_keys(connection, on=False)
        try:
            alembic_config = config(connection)
            # One transaction for the stamp and every migration: if any step fails, the database
            # is left exactly as it was.
            with connection.execution_options(write=True).begin():
                if revision is None and not is_new:
                    command.stamp(alembic_config, FIRST)
                command.upgrade(alembic_config, "head")
                if is_sqlite:
                    _check_sqlite_links(connection)
        finally:
            if is_sqlite:
                _set_sqlite_foreign_keys(connection, on=True)
    return is_new
