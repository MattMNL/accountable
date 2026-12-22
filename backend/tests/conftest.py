"""Each test gets its own database file in a temporary folder, a fixed clock, and a client signed
in as local mode's test user.

The tests run in local mode and never read the Supabase settings, even when .env has them, so
they never touch Supabase (AUTH-6). The database starts as a copy of one the migrations built
once for the run, and the test user's token is signed with a key made once for the run.
"""

import os
import secrets
import shutil
from collections.abc import Iterator
from datetime import date, datetime, time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from accountable import clock, db, local_auth, migrations
from accountable.main import app

# Set before anything opens a database, which db.py does on first use, not on import. While
# it's set, db.py refuses any database path outside a temporary folder and never reads
# DATABASE_URL.
os.environ["ACCOUNTABLE_TESTING"] = "1"
os.environ[local_auth.KEY_SEED_SETTING] = secrets.token_hex(32)

# Settings a test may set for itself. Each test starts without them, in local mode.
OUTSIDE_SETTINGS = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "RENDER", "RENDER_EXTERNAL_HOSTNAME"]

TODAY = date(2026, 12, 15)
# The address local mode answers: this computer.
THIS_COMPUTER = ("127.0.0.1", 50000)


class Clock:
    """Fixes today and now. `now` is in UTC, like the app's own times."""

    def __init__(self, monkeypatch: pytest.MonkeyPatch) -> None:
        self._monkeypatch = monkeypatch
        self.set(TODAY)

    def set(self, today: date, at: time = time(10, 40)) -> None:
        self.today = today
        self.now = datetime.combine(today, at)
        self._monkeypatch.setattr(clock, "today", lambda: self.today)
        self._monkeypatch.setattr(clock, "now", lambda: self.now)


@pytest.fixture(autouse=True)
def fixed_clock(monkeypatch: pytest.MonkeyPatch) -> Clock:
    return Clock(monkeypatch)


@pytest.fixture(autouse=True)
def local_mode(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ACCOUNTABLE_MODE", "local")
    for name in OUTSIDE_SETTINGS:
        monkeypatch.delenv(name, raising=False)


@pytest.fixture(scope="session")
def migrated(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """A database the migrations built, copied for each test, which is quicker than migrating each."""
    path = tmp_path_factory.mktemp("migrated") / "accountable.db"
    previous = {name: os.environ.get(name) for name in ["ACCOUNTABLE_DB_PATH", "ACCOUNTABLE_MODE"]}
    os.environ.update({"ACCOUNTABLE_DB_PATH": str(path), "ACCOUNTABLE_MODE": "local"})
    try:
        db.reset_engine()
        migrations.upgrade()
    finally:
        db.reset_engine()
        for name, value in previous.items():
            if value is None:
                os.environ.pop(name, None)
            else:
                os.environ[name] = value
    return path


@pytest.fixture(autouse=True)
def database(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, migrated: Path, local_mode: None) -> Iterator[Path]:
    path = tmp_path / "accountable-test.db"
    shutil.copyfile(migrated, path)
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    db.reset_engine()
    yield path
    db.reset_engine()


@pytest.fixture(scope="session")
def token() -> str:
    """The test user's token, made once for the run."""
    return local_auth.access_token()


@pytest.fixture
def client(database: Path, token: str) -> Iterator[TestClient]:
    """Signed in as the test user. The app answers only to the names this computer reaches it by,
    and in local mode only to this computer, so the client is both.
    """
    headers = {"Authorization": f"Bearer {token}"}
    with TestClient(app, base_url="http://localhost", client=THIS_COMPUTER, headers=headers) as test_client:
        yield test_client


@pytest.fixture
def signed_out(database: Path) -> Iterator[TestClient]:
    """The same client without a token."""
    with TestClient(app, base_url="http://localhost", client=THIS_COMPUTER) as test_client:
        yield test_client
