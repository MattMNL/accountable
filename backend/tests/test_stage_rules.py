"""BR-1, the rule for every stage change, in every case."""

from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from accountable import db
from accountable.crm import meta, tables
from tests.conftest import Clock
from tests.helpers import as_person, get_contact, get_deal, make_contact, make_deal, make_org, move, ok, who

FIXED = "Won and Lost have a fixed probability."


def stage_events(deal_id: int) -> list[tuple[str | None, str]]:
    with db.read() as conn:
        rows = conn.execute(
            select(tables.events.c.from_value, tables.events.c.to_value)
            .where(tables.events.c.deal_id == deal_id)
            .order_by(tables.events.c.id)
        )
        return [(row.from_value, row.to_value) for row in rows]


def status_events(contact_id: int) -> list[tuple[str | None, str]]:
    with db.read() as conn:
        rows = conn.execute(
            select(tables.events.c.from_value, tables.events.c.to_value).where(tables.events.c.contact_id == contact_id)
        )
        return [(row.from_value, row.to_value) for row in rows]


def column_ids(client: TestClient, stage: str) -> list[int]:
    deals = [d for d in ok(client.get("/api/deals")) if d["stage"] == stage]
    return [d["id"] for d in sorted(deals, key=lambda d: d["position"])]


@pytest.mark.parametrize("stage", meta.STAGE_IDS)
def test_each_stage_takes_its_usual_probability(client: TestClient, stage: str) -> None:
    org = make_org(client)
    deal = make_deal(client, org["id"], stage="new" if stage != "new" else "qualified")
    moved = move(client, deal["id"], stage)["deal"]
    assert moved["probability"] == meta.USUAL_PROBABILITY[stage]
    assert moved["probability_by_hand"] is False


def test_a_probability_set_by_hand_is_kept_until_the_stage_changes(client: TestClient) -> None:
    org = make_org(client)
    deal = make_deal(client, org["id"], stage="qualified")
    edited = ok(client.patch(f"/api/deals/{deal['id']}", json={"probability": 35}))
    assert (edited["probability"], edited["probability_by_hand"]) == (35, True)
    ok(client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed", "value": 12_000}))
    assert get_deal(client, deal["id"])["probability"] == 35
    move(client, deal["id"], "qualified")
    assert get_deal(client, deal["id"])["probability"] == 35
    assert move(client, deal["id"], "proposal")["deal"]["probability"] == 50


def test_a_probability_by_hand_is_refused_on_won_and_lost(client: TestClient) -> None:
    org = make_org(client)
    deal = make_deal(client, org["id"])
    move(client, deal["id"], "won")
    refused = client.patch(f"/api/deals/{deal['id']}", json={"probability": 60})
    assert refused.json()["errors"] == {"probability": FIXED}
    assert ok(client.patch(f"/api/deals/{deal['id']}", json={"probability": 100}))["probability"] == 100
    created = client.post(
        "/api/deals", json={"name": "D", "organization_id": org["id"], "value": 1, "stage": "lost", "probability": 5}
    )
    assert created.json()["errors"] == {"probability": FIXED}


def test_probability_must_be_a_whole_percentage(client: TestClient) -> None:
    org = make_org(client)
    deal = make_deal(client, org["id"])
    for bad in [101, -1, 12.5, "lots"]:
        response = client.patch(f"/api/deals/{deal['id']}", json={"probability": bad})
        assert response.json()["errors"] == {"probability": "Enter a whole percentage from 0 to 100."}, bad


def test_won_and_lost_close_today_and_reopening_keeps_the_date(client: TestClient, fixed_clock: Clock) -> None:
    org = make_org(client)
    deal = make_deal(client, org["id"], close_date="2027-02-20")
    assert move(client, deal["id"], "won")["deal"]["close_date"] == "2026-12-15"
    other = make_deal(client, org["id"], close_date="2027-02-20")
    assert move(client, other["id"], "lost")["deal"]["close_date"] == "2026-12-15"

    fixed_clock.set(date(2026, 12, 20))
    reopened = move(client, deal["id"], "negotiation")["deal"]
    assert reopened["close_date"] == "2026-12-15"
    assert reopened["is_late"] is True
    assert reopened["probability"] == 75


def test_furthest_stage_rises_and_lost_never_raises_it(client: TestClient) -> None:
    org = make_org(client)
    deal = make_deal(client, org["id"])
    assert move(client, deal["id"], "proposal")["deal"]["furthest_stage"] == "proposal"
    assert move(client, deal["id"], "qualified")["deal"]["furthest_stage"] == "proposal"
    assert move(client, deal["id"], "lost")["deal"]["furthest_stage"] == "proposal"
    assert move(client, deal["id"], "negotiation")["deal"]["furthest_stage"] == "negotiation"
    assert move(client, deal["id"], "won")["deal"]["furthest_stage"] == "won"
    assert stage_events(deal["id"]) == [
        ("new", "proposal"),
        ("proposal", "qualified"),
        ("qualified", "lost"),
        ("lost", "negotiation"),
        ("negotiation", "won"),
    ]


def test_winning_makes_the_main_contact_a_customer_once(client: TestClient) -> None:
    org = make_org(client)
    dana = make_contact(client, "Dana", organization_id=org["id"])
    deal = make_deal(client, org["id"], main_contact_id=dana["id"])
    move(client, deal["id"], "won")
    assert get_contact(client, dana["id"])["status"] == "customer"
    assert status_events(dana["id"]) == [("lead", "customer")]

    second = make_deal(client, org["id"], main_contact_id=dana["id"])
    move(client, second["id"], "won")
    assert status_events(dana["id"]) == [("lead", "customer")]

    # Reopening a deal never lowers the status.
    move(client, deal["id"], "proposal")
    assert get_contact(client, dana["id"])["status"] == "customer"


def test_winning_works_without_a_main_contact(client: TestClient) -> None:
    org = make_org(client)
    deal = make_deal(client, org["id"])
    assert move(client, deal["id"], "won")["deal"]["stage"] == "won"


def test_a_move_within_the_same_stage_only_changes_the_place(client: TestClient) -> None:
    org = make_org(client)
    first = make_deal(client, org["id"], close_date="2027-03-01")
    second = make_deal(client, org["id"])
    ok(client.patch(f"/api/deals/{first['id']}", json={"probability": 15}))
    assert column_ids(client, "new") == [second["id"], first["id"]]
    move(client, first["id"], "new", before_id=second["id"])
    assert column_ids(client, "new") == [first["id"], second["id"]]
    deal = get_deal(client, first["id"])
    assert (deal["probability"], deal["close_date"]) == (15, "2027-03-01")
    assert stage_events(first["id"]) == []


def test_placing_before_after_and_at_the_top(client: TestClient) -> None:
    org = make_org(client)
    a, b, c = (make_deal(client, org["id"], stage="proposal") for _ in range(3))
    assert column_ids(client, "proposal") == [c["id"], b["id"], a["id"]]
    moving = make_deal(client, org["id"])

    move(client, moving["id"], "proposal", before_id=b["id"])
    assert column_ids(client, "proposal") == [c["id"], moving["id"], b["id"], a["id"]]
    move(client, moving["id"], "proposal", after_id=a["id"])
    assert column_ids(client, "proposal") == [c["id"], b["id"], a["id"], moving["id"]]
    result = move(client, moving["id"], "proposal")
    assert [d["id"] for d in result["column"]] == [moving["id"], c["id"], b["id"], a["id"]]
    assert [d["position"] for d in result["column"]] == [0, 1, 2, 3]
    # before_id wins when both are given.
    move(client, moving["id"], "proposal", before_id=a["id"], after_id=c["id"])
    assert column_ids(client, "proposal") == [c["id"], b["id"], moving["id"], a["id"]]


def test_move_patch_and_the_stage_control_give_the_same_result(client: TestClient) -> None:
    org = make_org(client)
    dana = make_contact(client, "Dana", organization_id=org["id"])
    sam = make_contact(client, "Sam", organization_id=org["id"])
    by_move = make_deal(client, org["id"], main_contact_id=dana["id"], close_date="2027-02-01")
    by_patch = make_deal(client, org["id"], main_contact_id=sam["id"], close_date="2027-02-01")
    move(client, by_move["id"], "won")
    ok(client.patch(f"/api/deals/{by_patch['id']}", json={"stage": "won"}))
    a, b = get_deal(client, by_move["id"]), get_deal(client, by_patch["id"])
    for field in ["stage", "probability", "close_date", "furthest_stage"]:
        assert a[field] == b[field], field
    assert stage_events(by_move["id"]) == stage_events(by_patch["id"]) == [("new", "won")]
    assert get_contact(client, dana["id"])["status"] == get_contact(client, sam["id"])["status"] == "customer"
    assert column_ids(client, "won")[0] == by_patch["id"]


def test_a_full_form_save_that_changes_the_stage_follows_the_rule(client: TestClient) -> None:
    org = make_org(client)
    deal = make_deal(client, org["id"], close_date="2027-02-01")
    saved = ok(
        client.patch(
            f"/api/deals/{deal['id']}",
            json={
                "name": deal["name"],
                "organization_id": org["id"],
                "main_contact_id": None,
                "stage": "lost",
                "value": deal["value"],
                "probability": 0,
                "close_date": "2027-02-01",
            },
        )
    )
    assert (saved["stage"], saved["probability"], saved["close_date"]) == ("lost", 0, "2026-12-15")


@pytest.mark.parametrize(
    ("pairs", "expected"),
    [
        ([], 0),
        ([(10_000, 10)], 1_000),
        ([(10_001, 50)], 5_001),
        ([(10_003, 50)], 5_002),
        ([(1, 50)], 1),
        ([(5, 10)], 1),
        ([(4, 10)], 0),
        ([(3, 50), (3, 50)], 3),
        ([(12_345, 35), (9_999, 75)], 11_820),
        ([(48_500, 25), (125_000, 50), (17_500, 75)], 87_750),
    ],
)
def test_expected_revenue_rounds_half_up(pairs: list[tuple[int, int]], expected: int) -> None:
    assert meta.expected_revenue(pairs) == expected


def test_a_stage_change_and_the_status_change_it_causes_name_who_moved_the_deal(client: TestClient) -> None:
    org = make_org(client)
    contact = make_contact(client, organization_id=org["id"])
    deal = make_deal(client, org["id"], main_contact_id=contact["id"])
    moved = ok(client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won"}, headers=as_person("Sam Reyes")))
    assert who(moved["deal"]) == ("Test User", "Sam Reyes")
    assert who(get_contact(client, contact["id"])) == ("Test User", "Sam Reyes")
    deal_entries = ok(client.get(f"/api/deals/{deal['id']}/timeline"))["entries"]
    assert [(e["kind"], e["by_name"]) for e in deal_entries] == [("stage_changed", "Sam Reyes")]
    contact_entries = ok(client.get(f"/api/contacts/{contact['id']}/timeline"))["entries"]
    assert [(e["kind"], e["to_value"], e["by_name"]) for e in contact_entries] == [
        ("status_changed", "customer", "Sam Reyes")
    ]


def test_reordering_a_column_changes_no_one(client: TestClient) -> None:
    org = make_org(client)
    first, second = make_deal(client, org["id"]), make_deal(client, org["id"])
    move(client, first["id"], "new", after_id=second["id"])
    assert who(get_deal(client, first["id"])) == ("Test User", "Test User")
    ok(client.post(f"/api/deals/{first['id']}/move", json={"stage": "new"}, headers=as_person("Sam Reyes")))
    assert who(get_deal(client, first["id"])) == ("Test User", "Test User")
