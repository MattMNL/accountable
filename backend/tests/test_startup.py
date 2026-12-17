from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, insert, select

from accountable import db
from accountable.main import app, prepare_database


def use_path(monkeypatch: pytest.MonkeyPatch, path: Path) -> None:
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    db.reset_engine()


def count(table: object) -> int:
    with db.read() as conn:
        return int(conn.execute(select(func.count()).select_from(table)).scalar_one())  # type: ignore[arg-type]


def test_first_start_creates_and_seeds_a_new_database(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    path = tmp_path / "fresh" / "accountable.db"
    use_path(monkeypatch, path)
    assert prepare_database() is True
    assert path.exists()
    assert count(db.organizations) == 25
    assert count(db.deals) == 60


def test_an_existing_database_is_left_alone(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    path = tmp_path / "kept.db"
    use_path(monkeypatch, path)
    db.create_all()
    with db.transaction() as conn:
        conn.execute(
            insert(db.organizations).values(
                name="Kept Ltd", created_at=db_now(), updated_at=db_now()
            )
        )
    db.reset_engine()
    assert prepare_database() is False
    with db.read() as conn:
        names = conn.execute(select(db.organizations.c.name)).scalars().all()
    assert names == ["Kept Ltd"]


def db_now():  # noqa: ANN201
    from accountable import clock

    return clock.now()


def test_foreign_keys_and_wal_are_on(client: TestClient) -> None:
    with db.read() as conn:
        assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1
        assert conn.exec_driver_sql("PRAGMA journal_mode").scalar() == "wal"
        assert conn.exec_driver_sql("PRAGMA busy_timeout").scalar() == 5000


@pytest.mark.parametrize("host", ["localhost", "localhost:5173", "127.0.0.1:8000"])
def test_the_app_answers_to_this_computer_s_names(client: TestClient, host: str) -> None:
    assert client.get("/api/contacts", headers={"Host": host}).status_code == 200


@pytest.mark.parametrize("host", ["attacker.example", "attacker.example:8000", "testserver"])
def test_a_request_for_another_name_is_refused(client: TestClient, host: str) -> None:
    """A page that points its own name at 127.0.0.1 (DNS rebinding) gets nothing (GEN-4)."""
    reply = client.get("/api/contacts", headers={"Host": host})
    assert reply.status_code == 400
    assert reply.text == "Invalid host header"


def test_a_test_database_outside_a_temp_folder_is_refused(monkeypatch: pytest.MonkeyPatch) -> None:
    outside = Path.home() / "accountable-should-never-exist.db"
    use_path(monkeypatch, outside)
    with pytest.raises(db.UnsafeTestDatabase):
        db.get_engine()
    with pytest.raises(db.UnsafeTestDatabase):
        with TestClient(app):
            pass
    assert not outside.exists()
