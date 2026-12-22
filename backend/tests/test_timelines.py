from datetime import datetime, timedelta

from fastapi.testclient import TestClient

from tests.helpers import as_person, make_activity, make_contact, make_deal, make_org, move, ok

LEE = "44444444-5555-4666-8777-888888888888"


def timeline(client: TestClient, kind: str, record_id: int, **params: str | int) -> dict:
    return ok(client.get(f"/api/{kind}/{record_id}/timeline", params=params))


def keys(page: dict) -> list[str]:
    return [entry["key"] for entry in page["entries"]]


def at(hour: int) -> str:
    return f"2026-12-14T{hour:02d}:00:00Z"


def build(client: TestClient) -> dict:
    """Two organizations with contacts, deals, activities and automatic entries."""
    o = make_org(client, "Northwind")
    p = make_org(client, "Pinewood")
    a = make_contact(client, "Ada", last_name="Lane", organization_id=o["id"])
    b = make_contact(client, "Ben", organization_id=o["id"])
    c = make_contact(client, "Cy", organization_id=p["id"])
    d1 = make_deal(client, o["id"], "Northwind renewal", main_contact_id=a["id"])
    d2 = make_deal(client, o["id"], "Northwind add-on")
    d3 = make_deal(client, p["id"], "Pinewood licence", main_contact_id=c["id"])
    acts = {
        "a1": make_activity(client, contact_id=a["id"], occurred_at=at(1)),
        "a2": make_activity(client, deal_id=d1["id"], occurred_at=at(2)),
        "a3": make_activity(client, contact_id=b["id"], occurred_at=at(3)),
        "a4": make_activity(client, deal_id=d2["id"], occurred_at=at(4)),
        "a5": make_activity(client, contact_id=c["id"], occurred_at=at(5)),
        "a6": make_activity(client, deal_id=d3["id"], occurred_at=at(6)),
    }
    move(client, d1["id"], "proposal")
    ok(client.patch(f"/api/contacts/{a['id']}", json={"status": "qualified"}))
    move(client, d3["id"], "won")
    return {"o": o, "p": p, "a": a, "b": b, "c": c, "d1": d1, "d2": d2, "d3": d3, **acts}


def act(record: dict) -> str:
    return f"activity-{record['id']}"


def kinds(page: dict) -> list[tuple[str, str | None, str | None]]:
    return [(e["kind"], e["from_value"], e["to_value"]) for e in page["entries"] if e["kind"] != "activity"]


def test_each_timeline_holds_exactly_its_entries_once(client: TestClient) -> None:
    w = build(client)
    deal = timeline(client, "deals", w["d1"]["id"])
    assert [k for k in keys(deal) if k.startswith("activity")] == [act(w["a2"])]
    assert kinds(deal) == [("stage_changed", "new", "proposal")]

    contact = timeline(client, "contacts", w["a"]["id"])
    assert sorted(k for k in keys(contact) if k.startswith("activity")) == sorted([act(w["a1"]), act(w["a2"])])
    assert kinds(contact) == [("status_changed", "lead", "qualified")]

    org = timeline(client, "organizations", w["o"]["id"])
    activity_keys = [k for k in keys(org) if k.startswith("activity")]
    assert sorted(activity_keys) == sorted(act(w[n]) for n in ["a1", "a2", "a3", "a4"])
    assert len(keys(org)) == len(set(keys(org))) == 6
    assert sorted(kinds(org)) == [("stage_changed", "new", "proposal"), ("status_changed", "lead", "qualified")]

    won_contact = timeline(client, "contacts", w["c"]["id"])
    assert sorted(k for k in keys(won_contact) if k.startswith("activity")) == sorted([act(w["a5"]), act(w["a6"])])
    assert kinds(won_contact) == [("status_changed", "lead", "customer")]


def test_a_new_main_contact_takes_the_deals_activities(client: TestClient) -> None:
    w = build(client)
    ok(client.patch(f"/api/deals/{w['d1']['id']}", json={"main_contact_id": w["b"]["id"]}))
    assert act(w["a2"]) not in keys(timeline(client, "contacts", w["a"]["id"]))
    assert act(w["a2"]) in keys(timeline(client, "contacts", w["b"]["id"]))


def test_stage_changes_are_not_on_a_contacts_timeline(client: TestClient) -> None:
    w = build(client)
    entries = timeline(client, "contacts", w["a"]["id"])["entries"]
    assert all(e["kind"] != "stage_changed" for e in entries)


def test_newest_first_with_future_entries_upcoming(client: TestClient) -> None:
    contact = make_contact(client)
    old = make_activity(client, contact_id=contact["id"], occurred_at="2026-11-01T09:00:00Z")
    future = make_activity(client, contact_id=contact["id"], occurred_at="2026-12-20T15:00:00Z", type="meeting")
    recent = make_activity(client, contact_id=contact["id"], occurred_at="2026-12-15T08:00:00Z")
    page = timeline(client, "contacts", contact["id"])
    assert keys(page) == [act(future), act(recent), act(old)]
    assert [e["is_upcoming"] for e in page["entries"]] == [True, False, False]


def test_each_entry_names_its_record_and_organization(client: TestClient) -> None:
    w = build(client)
    entries = {e["key"]: e for e in timeline(client, "organizations", w["o"]["id"])["entries"]}
    on_deal = entries[act(w["a2"])]
    assert on_deal["record"] == {"kind": "deal", "id": w["d1"]["id"], "name": "Northwind renewal"}
    assert on_deal["organization"] == {"kind": "organization", "id": w["o"]["id"], "name": "Northwind"}
    on_contact = entries[act(w["a1"])]
    assert on_contact["record"] == {"kind": "contact", "id": w["a"]["id"], "name": "Ada Lane"}


def test_fifty_to_a_page_and_a_cursor_for_the_rest(client: TestClient) -> None:
    contact = make_contact(client)
    start = datetime(2026, 6, 1, 9, 0)
    for i in range(120):
        make_activity(client, contact_id=contact["id"], occurred_at=(start + timedelta(hours=i)).isoformat() + "Z")
    first = timeline(client, "contacts", contact["id"])
    second = timeline(client, "contacts", contact["id"], before=first["next_before"])
    third = timeline(client, "contacts", contact["id"], before=second["next_before"])
    assert [len(page["entries"]) for page in (first, second, third)] == [50, 50, 20]
    assert third["next_before"] is None
    times = [e["occurred_at"] for page in (first, second, third) for e in page["entries"]]
    assert times == sorted(times, reverse=True)
    assert len(set(keys(first) + keys(second) + keys(third))) == 120


def test_entries_at_the_same_moment_page_without_gaps(client: TestClient) -> None:
    contact = make_contact(client)
    for _ in range(7):
        make_activity(client, contact_id=contact["id"], occurred_at="2026-12-01T09:00:00Z")
    seen: list[str] = []
    before = None
    while True:
        params = {"limit": 3, **({"before": before} if before else {})}
        page = timeline(client, "contacts", contact["id"], **params)
        seen += keys(page)
        before = page["next_before"]
        if before is None:
            break
    assert len(seen) == len(set(seen)) == 7


def test_automatic_entries_cannot_be_edited_or_deleted(client: TestClient) -> None:
    w = build(client)
    entries = timeline(client, "organizations", w["o"]["id"])["entries"]
    assert all(e["editable"] is False for e in entries if e["kind"] != "activity")
    assert all(e["editable"] is True for e in entries if e["kind"] == "activity")
    assert client.delete("/api/events/1").status_code in (404, 405)


def test_a_missing_records_timeline_is_404(client: TestClient) -> None:
    assert client.get("/api/deals/999/timeline").status_code == 404


def test_each_entry_names_who_logged_or_made_the_change(client: TestClient) -> None:
    org = make_org(client)
    contact = make_contact(client, organization_id=org["id"])
    deal = make_deal(client, org["id"], main_contact_id=contact["id"])
    make_activity(client, deal_id=deal["id"], occurred_at=at(1))
    make_activity(client, deal_id=deal["id"], occurred_at=at(2), headers=as_person("Sam Reyes"))
    ok(client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won"}, headers=as_person("Lee Park", LEE)))
    entries = [(e["kind"], e["by_name"]) for e in timeline(client, "organizations", org["id"])["entries"]]
    # The stage change and the status change it caused happen in the same moment.
    assert sorted(entries[:2]) == [("stage_changed", "Lee Park"), ("status_changed", "Lee Park")]
    assert entries[2:] == [("activity", "Sam Reyes"), ("activity", "Test User")]
