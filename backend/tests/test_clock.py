"""Today is the team's date, in Amsterdam, whatever clock the server runs on (detail 6)."""

from datetime import date, datetime

from fastapi.testclient import TestClient

from accountable import clock
from tests.conftest import Clock
from tests.helpers import make_deal, make_org, ok


def test_the_date_changes_at_midnight_in_amsterdam_in_winter_and_in_summer() -> None:
    assert clock.team_date(datetime(2026, 12, 31, 22, 59)) == date(2026, 12, 31)
    assert clock.team_date(datetime(2026, 12, 31, 23, 0)) == date(2027, 1, 1)
    assert clock.team_date(datetime(2026, 6, 30, 21, 59)) == date(2026, 6, 30)
    assert clock.team_date(datetime(2026, 6, 30, 22, 0)) == date(2026, 7, 1)


def test_a_day_starts_at_midnight_in_amsterdam() -> None:
    assert clock.day_start(date(2027, 1, 1)) == datetime(2026, 12, 31, 23, 0)
    assert clock.day_start(date(2026, 7, 1)) == datetime(2026, 6, 30, 22, 0)


def test_the_funnel_starts_at_the_months_first_midnight_in_amsterdam(client: TestClient, fixed_clock: Clock) -> None:
    org = make_org(client)
    fixed_clock.set(date(2025, 12, 31), datetime(2025, 12, 31, 22, 59).time())
    make_deal(client, org["id"], value=1_000)
    fixed_clock.set(date(2025, 12, 31), datetime(2025, 12, 31, 23, 0).time())
    make_deal(client, org["id"], value=2_000)
    fixed_clock.set(date(2026, 12, 15))
    assert ok(client.get("/api/dashboard"))["funnel"][0]["value"] == 2_000
