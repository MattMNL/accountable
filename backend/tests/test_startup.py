from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import FromClause, func, select, update

from accountable import db, main, users
from accountable.company.tables import company_settings
from accountable.crm import tables
from accountable.main import app, create_app, prepare_database
from accountable.products.tables import products


def use_path(monkeypatch: pytest.MonkeyPatch, path: Path) -> None:
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    db.reset_engine()


def count(table: FromClause) -> int:
    with db.read() as conn:
        return int(conn.execute(select(func.count()).select_from(table)).scalar_one())


def test_the_first_start_migrates_a_new_database_and_loads_the_sample_data(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    path = tmp_path / "fresh" / "accountable.db"
    use_path(monkeypatch, path)
    assert prepare_database() is True
    assert path.exists()
    assert count(tables.organizations) == 25
    assert count(tables.deals) == 60
    assert count(products) == 12
    with db.read() as conn:
        authors = set(conn.execute(select(tables.deals.c.created_by)).scalars())
    assert authors == {users.SAMPLE_USER_ID}


def test_a_second_start_does_not_load_the_sample_data_again(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    use_path(monkeypatch, tmp_path / "twice.db")
    assert prepare_database() is True
    with db.transaction() as conn:
        conn.execute(update(tables.organizations).where(tables.organizations.c.id == 1).values(name="Kept Ltd"))
        conn.execute(tables.activities.delete())
        conn.execute(products.delete())
    db.reset_engine()
    assert prepare_database() is False
    assert count(tables.activities) == 0
    # As in a database from before there were products, which gets none (DATA-2).
    assert count(products) == 0
    with db.read() as conn:
        assert (
            conn.execute(select(tables.organizations.c.name).where(tables.organizations.c.id == 1)).scalar()
            == "Kept Ltd"
        )


def test_a_second_start_keeps_changed_settings(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    use_path(monkeypatch, tmp_path / "settings.db")
    assert prepare_database() is True
    with db.transaction() as conn:
        conn.execute(update(company_settings).values(name="Northwind Traders", tax_rate_thousandths=None))
    db.reset_engine()
    assert prepare_database() is False
    with db.read() as conn:
        row = conn.execute(select(company_settings)).one()
    assert (row.name, row.tax_rate_thousandths, row.payment_terms_days) == ("Northwind Traders", None, 30)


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


def test_on_render_the_service_s_own_address_is_allowed(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "accountable.onrender.com")
    assert main.allowed_hosts() == ["localhost", "127.0.0.1", "accountable.onrender.com"]
    monkeypatch.delenv("RENDER_EXTERNAL_HOSTNAME")
    assert main.allowed_hosts() == ["localhost", "127.0.0.1"]


def test_the_render_host_reaches_the_app(monkeypatch: pytest.MonkeyPatch) -> None:
    for name, value in {
        "ACCOUNTABLE_MODE": "supabase",
        "DATABASE_URL": "postgresql://postgres@db.example.invalid/postgres",
        "SUPABASE_URL": "https://project.supabase.example",
        "SUPABASE_PUBLISHABLE_KEY": "publishable-for-tests",
        "RENDER_EXTERNAL_HOSTNAME": "accountable.onrender.com",
    }.items():
        monkeypatch.setenv(name, value)
    render_app = create_app()
    # Not started, so it reaches no database: a request without a token is refused before that.
    client = TestClient(render_app, base_url="https://accountable.onrender.com", client=("203.0.113.9", 443))
    assert client.get("/api/contacts").status_code == 401
    assert client.get("/api/contacts", headers={"Host": "attacker.example"}).status_code == 400


def test_a_test_database_outside_a_temp_folder_is_refused(monkeypatch: pytest.MonkeyPatch) -> None:
    outside = Path.home() / "accountable-should-never-exist.db"
    use_path(monkeypatch, outside)
    with pytest.raises(db.UnsafeTestDatabase):
        db.get_engine()
    with pytest.raises(db.UnsafeTestDatabase), TestClient(app):
        pass
    assert not outside.exists()
