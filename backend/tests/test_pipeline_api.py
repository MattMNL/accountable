from datetime import date, timedelta

from fastapi.testclient import TestClient

from tests.helpers import make_deal, make_org, move, ok

TODAY = date(2026, 12, 15)


def board(client: TestClient) -> dict:
    return ok(client.get("/api/pipeline"))


def column(body: dict, stage: str) -> dict:
    return next(c for c in body["columns"] if c["stage"] == stage)


def test_six_columns_in_order_with_cards_by_position(client: TestClient) -> None:
    org = make_org(client)
    a = make_deal(client, org["id"], stage="proposal")
    b = make_deal(client, org["id"], stage="proposal")
    move(client, a["id"], "proposal")
    body = board(client)
    assert [c["stage"] for c in body["columns"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert [d["id"] for d in column(body, "proposal")["deals"]] == [a["id"], b["id"]]


def test_won_and_lost_hold_the_last_30_days_only(client: TestClient) -> None:
    org = make_org(client)
    shown, hidden = [], []
    for stage in ["won", "lost"]:
        for offset, keep in [(0, True), (29, True), (30, False), (-1, False)]:
            deal = make_deal(client, org["id"])
            move(client, deal["id"], stage)
            closed = (TODAY - timedelta(days=offset)).isoformat()
            ok(client.patch(f"/api/deals/{deal['id']}", json={"close_date": closed}))
            (shown if keep else hidden).append(deal["id"])
    body = board(client)
    on_board = {d["id"] for stage in ["won", "lost"] for d in column(body, stage)["deals"]}
    assert on_board == set(shown)
    assert column(body, "won")["count"] == 2
    # Every closed deal stays in the Deals table.
    assert {d["id"] for d in ok(client.get("/api/deals"))} >= set(shown + hidden)


def test_totals_for_each_column_and_the_board(client: TestClient) -> None:
    org = make_org(client)
    make_deal(client, org["id"], value=10_001, stage="proposal")
    make_deal(client, org["id"], value=20_000, stage="proposal")
    q = make_deal(client, org["id"], value=48_500, stage="qualified")
    ok(client.patch(f"/api/deals/{q['id']}", json={"probability": 35}))
    won = make_deal(client, org["id"], value=7_000)
    move(client, won["id"], "won")

    body = board(client)
    proposal = column(body, "proposal")
    assert (proposal["count"], proposal["value"], proposal["expected"]) == (2, 30_001, 15_001)
    assert column(body, "qualified")["expected"] == 16_975
    won_column = column(body, "won")
    assert (won_column["count"], won_column["value"]) == (1, 7_000)
    assert body["totals"] == {"count": 3, "value": 78_501, "expected": 31_976}
    card = column(body, "qualified")["deals"][0]
    assert card["probability_by_hand"] is True
    assert card["organization_name"] == org["name"]
