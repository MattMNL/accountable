from datetime import date, datetime

from fastapi.testclient import TestClient
from sqlalchemy import update

from accountable import db
from accountable.crm import tables
from tests.conftest import Clock
from tests.helpers import make_activity, make_contact, make_deal, make_org, move, ok


def dashboard(client: TestClient) -> dict:
    return ok(client.get("/api/dashboard"))


def won_on(client: TestClient, org_id: int, value: int, closed: str) -> dict:
    deal = make_deal(client, org_id, value=value)
    move(client, deal["id"], "won")
    ok(client.patch(f"/api/deals/{deal['id']}", json={"close_date": closed}))
    return deal


def back_date(deal_id: int, created: datetime) -> None:
    with db.transaction() as conn:
        conn.execute(update(tables.deals).where(tables.deals.c.id == deal_id).values(created_at=created))


def test_open_pipeline_and_expected_revenue(client: TestClient) -> None:
    org = make_org(client)
    make_deal(client, org["id"], value=10_001, stage="proposal")
    make_deal(client, org["id"], value=40_000, stage="new")
    won_on(client, org["id"], 99_000, "2026-12-01")
    f = dashboard(client)["figures"]
    assert (f["open_value"], f["open_count"], f["expected"]) == (50_001, 2, 9_001)


def test_won_this_month_and_last_month(client: TestClient) -> None:
    org = make_org(client)
    won_on(client, org["id"], 30_000, "2026-12-01")
    won_on(client, org["id"], 15_000, "2026-12-15")
    won_on(client, org["id"], 20_000, "2026-11-30")
    won_on(client, org["id"], 5_000, "2026-10-31")
    lost = make_deal(client, org["id"], value=1_000)
    move(client, lost["id"], "lost")
    f = dashboard(client)["figures"]
    assert (f["won_this_month_value"], f["won_this_month_count"]) == (45_000, 2)
    assert (f["won_last_month_value"], f["won_last_month_count"]) == (20_000, 1)


def test_follow_ups_at_the_edges_of_the_7_days(client: TestClient) -> None:
    contact = make_contact(client)
    for due, done in [
        ("2026-12-14", False),
        ("2026-12-01", False),
        ("2026-12-15", False),
        ("2026-12-22", False),
        ("2026-12-23", False),
        ("2026-12-13", True),
        ("2026-12-16", True),
    ]:
        make_activity(client, contact_id=contact["id"], follow_up_on=due, done=done)
    body = dashboard(client)
    assert (body["figures"]["follow_ups_overdue"], body["figures"]["follow_ups_due"]) == (2, 2)
    listed = body["follow_ups"]
    assert [f["follow_up_on"] for f in listed] == ["2026-12-01", "2026-12-14", "2026-12-15", "2026-12-22"]
    assert [f["is_overdue"] for f in listed] == [True, True, False, False]
    assert listed[0]["record"]["kind"] == "contact"


def test_twelve_months_by_close_date_with_zeros(client: TestClient) -> None:
    org = make_org(client)
    won_on(client, org["id"], 1_000, "2025-12-31")
    won_on(client, org["id"], 2_000, "2026-01-01")
    won_on(client, org["id"], 3_000, "2026-06-15")
    won_on(client, org["id"], 4_000, "2026-06-20")
    won_on(client, org["id"], 5_000, "2026-12-15")
    months = dashboard(client)["months"]
    assert [m["month"] for m in months] == [f"2026-{n:02d}" for n in range(1, 13)]
    by_month = {m["month"]: (m["value"], m["count"]) for m in months}
    assert by_month["2026-01"] == (2_000, 1)
    assert by_month["2026-06"] == (7_000, 2)
    assert by_month["2026-12"] == (5_000, 1)
    assert by_month["2026-03"] == (0, 0)
    assert sum(m["count"] for m in months) == 4


def test_open_value_by_stage(client: TestClient) -> None:
    org = make_org(client)
    make_deal(client, org["id"], value=16_000, stage="new")
    make_deal(client, org["id"], value=48_500, stage="qualified")
    make_deal(client, org["id"], value=10_000, stage="qualified")
    stages = dashboard(client)["stages"]
    assert [s["stage"] for s in stages] == ["new", "qualified", "proposal", "negotiation"]
    assert stages[0] == {"stage": "new", "count": 1, "value": 16_000, "expected": 1_600}
    assert stages[1] == {"stage": "qualified", "count": 2, "value": 58_500, "expected": 14_625}
    assert stages[2] == {"stage": "proposal", "count": 0, "value": 0, "expected": 0}


def test_the_funnel(client: TestClient) -> None:
    org = make_org(client)
    reached_won = make_deal(client, org["id"], value=50_000)
    move(client, reached_won["id"], "won")
    lost_at_proposal = make_deal(client, org["id"], value=30_000)
    move(client, lost_at_proposal["id"], "proposal")
    move(client, lost_at_proposal["id"], "lost")
    make_deal(client, org["id"], value=20_000, stage="qualified")
    old = make_deal(client, org["id"], value=999_000)
    back_date(old["id"], datetime(2025, 11, 30, 12, 0))
    funnel = dashboard(client)["funnel"]
    assert [(s["stage"], s["count"], s["value"]) for s in funnel] == [
        ("new", 3, 100_000),
        ("qualified", 3, 100_000),
        ("proposal", 2, 80_000),
        ("negotiation", 1, 50_000),
        ("won", 1, 50_000),
    ]
    assert [s["carried"] for s in funnel] == [None, 100, 80, 63, 100]


def test_the_funnel_with_nothing_added(client: TestClient) -> None:
    funnel = dashboard(client)["funnel"]
    assert [(s["value"], s["carried"]) for s in funnel] == [(0, None)] * 5


def test_the_ten_newest_entries_leave_out_new_records(client: TestClient, fixed_clock: Clock) -> None:
    org = make_org(client)
    contact = make_contact(client, organization_id=org["id"])
    deal = make_deal(client, org["id"], main_contact_id=contact["id"])
    assert dashboard(client)["recent"] == []

    made = []
    for minute in range(12):
        fixed_clock.set(date(2026, 12, 15), datetime(2026, 12, 15, 9, minute).time())
        made.append(make_activity(client, contact_id=contact["id"], occurred_at="2026-01-01T09:00:00Z"))
    fixed_clock.set(date(2026, 12, 15), datetime(2026, 12, 15, 9, 30).time())
    move(client, deal["id"], "won")
    recent = dashboard(client)["recent"]
    assert len(recent) == 10
    # Activities count by when they were logged, not when they happened.
    assert [e["kind"] for e in recent[:2]] == ["status_changed", "stage_changed"]
    assert [e["id"] for e in recent[2:]] == [a["id"] for a in reversed(made)][:8]


def test_late_deal_count(client: TestClient) -> None:
    org = make_org(client)
    make_deal(client, org["id"], close_date="2026-12-14")
    make_deal(client, org["id"], close_date="2026-12-15")
    closed = make_deal(client, org["id"], close_date="2026-12-01")
    move(client, closed["id"], "lost")
    ok(client.patch(f"/api/deals/{closed['id']}", json={"close_date": "2026-12-01"}))
    assert dashboard(client)["late_count"] == 1


def test_on_the_first_day_of_a_month(client: TestClient, fixed_clock: Clock) -> None:
    fixed_clock.set(date(2027, 3, 1))
    org = make_org(client)
    won_on(client, org["id"], 1_000, "2027-03-01")
    won_on(client, org["id"], 2_000, "2027-02-28")
    won_on(client, org["id"], 4_000, "2026-03-31")
    contact = make_contact(client)
    make_activity(client, contact_id=contact["id"], follow_up_on="2027-02-28")
    make_activity(client, contact_id=contact["id"], follow_up_on="2027-03-08")
    body = dashboard(client)
    f = body["figures"]
    assert (f["won_this_month_value"], f["won_last_month_value"]) == (1_000, 2_000)
    assert (f["follow_ups_overdue"], f["follow_ups_due"]) == (1, 1)
    assert body["months"][0]["month"] == "2026-04"
    assert body["months"][-1] == {"month": "2027-03", "value": 1_000, "count": 1}
    assert sum(m["value"] for m in body["months"]) == 3_000


def test_on_the_first_day_of_a_year(client: TestClient, fixed_clock: Clock) -> None:
    fixed_clock.set(date(2027, 1, 1))
    org = make_org(client)
    won_on(client, org["id"], 1_000, "2027-01-01")
    won_on(client, org["id"], 2_000, "2026-12-31")
    won_on(client, org["id"], 4_000, "2026-01-31")
    won_on(client, org["id"], 8_000, "2026-02-01")
    contact = make_contact(client)
    make_activity(client, contact_id=contact["id"], follow_up_on="2026-12-31")
    make_activity(client, contact_id=contact["id"], follow_up_on="2027-01-08")
    body = dashboard(client)
    f = body["figures"]
    assert (f["won_this_month_value"], f["won_last_month_value"]) == (1_000, 2_000)
    assert (f["follow_ups_overdue"], f["follow_ups_due"]) == (1, 1)
    assert [m["month"] for m in body["months"]][:2] == ["2026-02", "2026-03"]
    assert body["months"][-2:] == [
        {"month": "2026-12", "value": 2_000, "count": 1},
        {"month": "2027-01", "value": 1_000, "count": 1},
    ]
    assert body["months"][0]["value"] == 8_000
