"""The database: the engine, the users table and how connections are set up.

This is the only module that knows which database it talks to (DATA-1): Postgres on Supabase,
from DATABASE_URL, or the SQLite file in local mode and in the tests. The engine is made on
first use, so importing the app never opens a database. The migrations in `migrations/` build
the same tables as `metadata` here (Decision 33).
"""

import os
import tempfile
from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

from sqlalchemy import (
    URL,
    Column,
    ColumnElement,
    Connection,
    Engine,
    MetaData,
    String,
    Table,
    create_engine,
    event,
    make_url,
)
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.sql.compiler import SQLCompiler
from sqlalchemy.sql.functions import GenericFunction

from accountable import settings

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_PATH = REPO_ROOT / "data" / "accountable.db"


def in_list(column: str, values: list[str]) -> str:
    """A table's check that a column holds one of a fixed list, such as a deal's stage."""
    quoted = ", ".join("'" + v.replace("'", "''") + "'" for v in values)
    return f"{column} IN ({quoted})"


# Every area's tables, which each area adds as its tables module is imported (Decision 47).
metadata = MetaData()

# The people who sign in, saved from their tokens, and "Sample data" (Decision 32).
users = Table(
    "users",
    metadata,
    Column("id", String(36), primary_key=True),
    Column("email", String(254)),
    Column("name", String(120), nullable=False),
)


# --- Folding case the same way on both databases (Decision 35) ----------------------------


class fold(GenericFunction[str]):
    """Text in lower case, for comparing without capitals. SQLite's own lower() changes only A
    to Z, so on SQLite this is Python's str.lower, registered on every connection; on Postgres
    it's lower(), which changes every letter. "ÉLAN" folds to "élan" on both.
    """

    type = String()
    name = "fold"
    inherit_cache = True


SQLITE_FOLD = "accountable_fold"


@compiles(fold, "sqlite")
def _fold_on_sqlite(element: fold, compiler: SQLCompiler, **kw: Any) -> str:
    return f"{SQLITE_FOLD}({compiler.process(element.clauses, **kw)})"


@compiles(fold)
def _fold_elsewhere(element: fold, compiler: SQLCompiler, **kw: Any) -> str:
    return f"lower({compiler.process(element.clauses, **kw)})"


def _fold_text(value: object) -> object:
    return value.lower() if isinstance(value, str) else value


def contains(column: ColumnElement[Any], text: str) -> ColumnElement[bool]:
    """Whether the column contains the text, ignoring capitals (detail 20). `%` and `_` match only
    themselves.
    """
    escaped = text.lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return fold(column).like(f"%{escaped}%", escape="\\")


# --- Where the database is ------------------------------------------------------------------


class UnsafeTestDatabase(RuntimeError):
    """Raised when a test run points at a database outside a temporary folder."""


def is_in_temp_folder(path: Path) -> bool:
    temp = Path(tempfile.gettempdir()).resolve()
    candidates = {temp, Path("/tmp").resolve()}
    resolved = path.resolve()
    return any(resolved.is_relative_to(folder) for folder in candidates)


def is_testing() -> bool:
    return bool(os.environ.get("ACCOUNTABLE_TESTING"))


def db_path() -> Path:
    """The SQLite file, read from ACCOUNTABLE_DB_PATH each time it's asked for.

    While ACCOUNTABLE_TESTING is set, a path outside a temporary folder is refused,
    so a test run can never replace your own data.
    """
    raw = os.environ.get("ACCOUNTABLE_DB_PATH", "").strip()
    path = Path(raw).expanduser() if raw else DEFAULT_PATH
    if is_testing() and not is_in_temp_folder(path):
        raise UnsafeTestDatabase(f"Tests must use a database in a temporary folder, not {path}. Nothing was changed.")
    return path.resolve()


_keep_to_local_file = False


def keep_to_local_file() -> None:
    """Use the SQLite file whatever the mode, as `npm run seed` and `npm run empty` do, so they can
    never touch the team's data on Supabase.
    """
    global _keep_to_local_file
    _keep_to_local_file = True
    reset_engine()


def uses_sqlite_file() -> bool:
    """The tests and local mode keep to the SQLite file, and never read DATABASE_URL."""
    return _keep_to_local_file or is_testing() or settings.get().is_local


def postgres_url(raw: str) -> URL:
    """Supabase's connection string, with the driver SQLAlchemy uses for it."""
    url = make_url(raw)
    if url.drivername in ("postgres", "postgresql"):
        url = url.set(drivername="postgresql+psycopg")
    return url


# --- The engine -----------------------------------------------------------------------------

_engine: Engine | None = None


def _on_sqlite_connect(dbapi_connection: Any, _record: Any) -> None:
    # Let SQLAlchemy's begin event below start transactions, not the driver.
    dbapi_connection.isolation_level = None
    dbapi_connection.create_function(SQLITE_FOLD, 1, _fold_text, deterministic=True)
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.execute("PRAGMA busy_timeout=5000")
    cursor.close()


def _on_sqlite_begin(conn: Connection) -> None:
    # A write takes the lock at the start, so it waits its turn instead of failing part-way.
    write = conn.get_execution_options().get("write", False)
    conn.exec_driver_sql("BEGIN IMMEDIATE" if write else "BEGIN")


def _sqlite_engine() -> Engine:
    path = db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(
        URL.create("sqlite", database=str(path)),
        connect_args={"check_same_thread": False, "timeout": 5},
    )
    event.listen(engine, "connect", _on_sqlite_connect)
    event.listen(engine, "begin", _on_sqlite_begin)
    return engine


def _postgres_engine() -> Engine:
    database_url = settings.get().database_url
    assert database_url is not None
    # Render's free plan reaches Supabase through its session pooler, which allows only a few
    # connections, and either end may drop an idle one, so each is checked before use.
    return create_engine(
        postgres_url(database_url),
        pool_size=3,
        max_overflow=2,
        pool_pre_ping=True,
        pool_recycle=300,
    )


def get_engine() -> Engine:
    global _engine
    if _engine is None:
        _engine = _sqlite_engine() if uses_sqlite_file() else _postgres_engine()
    return _engine


def is_sqlite() -> bool:
    return get_engine().dialect.name == "sqlite"


def describe() -> str:
    """Where the data is, for messages: the SQLite file's path, or the database's host."""
    url = get_engine().url
    return str(url.database) if url.get_backend_name() == "sqlite" else f"Postgres at {url.host}"


def reset_engine() -> None:
    """Forget the engine, so the next use reads the settings again."""
    global _engine
    if _engine is not None:
        _engine.dispose()
    _engine = None


def create_all() -> None:
    """Creates the tables straight from `metadata`, for tests that need no migrations."""
    metadata.create_all(get_engine())


@contextmanager
def transaction() -> Generator[Connection, None, None]:
    """One transaction for a change: everything in it is saved, or nothing is."""
    with get_engine().connect() as conn:
        conn.execution_options(write=True)
        with conn.begin():
            yield conn


@contextmanager
def read() -> Generator[Connection, None, None]:
    """A read that sees one consistent snapshot of the data. SQLite's transactions always do;
    Postgres's do at REPEATABLE READ.
    """
    with get_engine().connect() as conn:
        if conn.dialect.name != "sqlite":
            conn.execution_options(isolation_level="REPEATABLE READ")
        with conn.begin():
            yield conn


def upsert(conn: Connection, table: Table, values: dict[str, Any], *, key: str) -> None:
    """Adds the row, or updates the one with the same key. Both databases say it the same way,
    from their own dialects.
    """
    insert = sqlite.insert if conn.dialect.name == "sqlite" else postgresql.insert
    statement = insert(table).values(**values)
    changes = {name: statement.excluded[name] for name in values if name != key}
    conn.execute(statement.on_conflict_do_update(index_elements=[key], set_=changes))
