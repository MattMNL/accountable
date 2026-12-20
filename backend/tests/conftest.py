"""Each test gets its own database file in a temporary folder and a fixed clock."""

import os
from collections.abc import Iterator
from datetime import date, datetime, time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from accountable import clock, db
from accountable.main import app

# Set before anything opens a database, which db.py does on first use, not on import. While
# it's set, db.py refuses any database path outside a temporary folder.
os.environ["ACCOUNTABLE_TESTING"] = "1"

TODAY = date(2026, 12, 15)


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
def database(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Path]:
    path = tmp_path / "accountable-test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    db.reset_engine()
    db.create_all()
    yield path
    db.reset_engine()


@pytest.fixture
def client(database: Path) -> Iterator[TestClient]:
    # The app answers only to the names this computer reaches it by, so the client uses one.
    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client
