"""`npm run empty` (DATA-5)."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from accountable import db, users
from accountable.company.tables import company_settings
from accountable.main import prepare_database
from accountable.seed import data
from accountable.seed import empty as command
from tests.conftest import OUTSIDE_SETTINGS

PERSON = users.User(id="33333333-4444-4555-8666-777777777777", email="dana@example.com", name="Dana Ortiz")
# Every table that holds records, so a table a new area adds counts too. The company's settings aren't
# a record: they're never missing (SET-5).
RECORDS = [table for table in db.metadata.sorted_tables if table not in (db.users, company_settings)]


def counts() -> dict[str, int]:
    with db.read() as conn:
        return {t.name: conn.execute(select(func.count()).select_from(t)).scalar_one() for t in RECORDS}


def people() -> set[str]:
    with db.read() as conn:
        return set(conn.execute(select(db.users.c.name)).scalars())


NOTHING = {table.name: 0 for table in RECORDS}


@pytest.fixture
def filled() -> dict[str, int]:
    """Sample data of every kind, and a person who has signed in."""
    with db.transaction() as conn:
        data.fill(conn)
        users.save(conn, PERSON)
    before = counts()
    assert {"organizations", "contacts", "deals", "activities", "events", "products"} <= set(before)
    assert 0 not in before.values()
    return before


def test_it_deletes_every_record_and_keeps_the_people(
    database: Path, filled: dict[str, int], monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    questions: list[str] = []
    monkeypatch.setattr("builtins.input", lambda question: questions.append(question) or "yes")
    assert command.main([]) == 0
    assert questions == [
        "This deletes every record and leaves Accountable empty. You can't undo this. Type yes to continue: "
    ]
    out = capsys.readouterr().out
    assert f"Database: {database.resolve()}" in out
    assert "Every record deleted. Refresh your browser to see it." in out
    assert counts() == NOTHING
    assert people() == {users.SAMPLE_USER_NAME, PERSON.name}


def test_it_keeps_the_companys_settings(filled: dict[str, int], client: TestClient) -> None:
    assert client.patch("/api/settings", json={"name": "Northwind Traders", "tax_rate": None}).status_code == 200
    before = client.get("/api/settings").json()
    assert command.main(["--yes"]) == 0
    assert counts() == NOTHING
    after = client.get("/api/settings")
    assert after.status_code == 200
    assert after.json() == before
    assert (before["name"], before["tax_rate"]) == ("Northwind Traders", None)


@pytest.mark.parametrize("answer", ["no", "", "y", "yes please"])
def test_anything_but_yes_changes_nothing(
    filled: dict[str, int], answer: str, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr("builtins.input", lambda _question: answer)
    assert command.main([]) == 0
    assert "Cancelled. Nothing was changed." in capsys.readouterr().out
    assert counts() == filled


def test_yes_skips_the_question(filled: dict[str, int], monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("builtins.input", lambda _question: pytest.fail("asked a question"))
    assert command.main(["--yes"]) == 0
    assert counts() == NOTHING


@pytest.mark.parametrize("word", ["yes", "--size", "--force"])
def test_a_word_it_does_not_know_is_refused(
    filled: dict[str, int], word: str, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr("builtins.input", lambda _question: pytest.fail("asked a question"))
    with pytest.raises(SystemExit) as stopped:
        command.main([word])
    assert stopped.value.code == 2
    assert f"unrecognized arguments: {word}" in capsys.readouterr().err
    assert counts() == filled


def test_it_keeps_to_the_local_file_in_supabase_mode(
    database: Path, filled: dict[str, int], monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    # The address can't be reached, so the test fails if the command tries it.
    monkeypatch.delenv("ACCOUNTABLE_TESTING")
    monkeypatch.setattr(db, "_keep_to_local_file", False)
    monkeypatch.setenv("ACCOUNTABLE_MODE", "supabase")
    outside = {
        "DATABASE_URL": "postgresql://postgres@db.example.invalid/postgres",
        "SUPABASE_URL": "https://project.supabase.example",
        "SUPABASE_PUBLISHABLE_KEY": "publishable-for-tests",
    }
    assert set(outside) <= set(OUTSIDE_SETTINGS)
    for name, value in outside.items():
        monkeypatch.setenv(name, value)
    db.reset_engine()
    assert command.main(["--yes"]) == 0
    assert f"Database: {database.resolve()}" in capsys.readouterr().out
    assert db.is_sqlite()
    assert counts() == NOTHING
    db.reset_engine()


def test_it_refuses_a_test_database_outside_a_temp_folder(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(Path.home() / "accountable-never.db"))
    db.reset_engine()
    assert command.main(["--yes"]) == 1
    assert "temporary folder" in capsys.readouterr().err


def test_it_is_still_empty_after_a_restart(filled: dict[str, int]) -> None:
    assert command.main(["--yes"]) == 0
    db.reset_engine()
    assert prepare_database() is False
    assert counts() == NOTHING


def test_with_no_file_before_it_makes_one_that_stays_empty(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    path = tmp_path / "new" / "accountable.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    db.reset_engine()
    assert command.main(["--yes"]) == 0
    assert path.exists()
    db.reset_engine()
    assert prepare_database() is False
    assert counts() == NOTHING
