import pytest
from fastapi.testclient import TestClient
from sqlalchemy import ColumnElement, FromClause, func, select

from accountable import db
from accountable.crm import deletes, tables
from tests.helpers import get_contact, get_deal, make_activity, make_contact, make_deal, make_org, move, ok


def count(table: FromClause, *where: ColumnElement[bool]) -> int:
    query = select(func.count()).select_from(table)
    for condition in where:
        query = query.where(condition)
    with db.read() as conn:
        return int(conn.execute(query).scalar_one())


def build_org(client: TestClient) -> dict:
    org = make_org(client, "Northwind Traders")
    people = [make_contact(client, f"P{i}", organization_id=org["id"]) for i in range(5)]
    deals = [make_deal(client, org["id"], main_contact_id=people[0]["id"]) for _ in range(3)]
    for i in range(14):
        make_activity(client, deal_id=deals[i % 3]["id"])
    contact_note = make_activity(client, contact_id=people[1]["id"])
    move(client, deals[0]["id"], "won")
    other = make_org(client, "Other")
    elsewhere = make_deal(client, other["id"])
    ok(client.patch(f"/api/contacts/{people[2]['id']}", json={"organization_id": other["id"]}))
    ok(client.patch(f"/api/deals/{elsewhere['id']}", json={"main_contact_id": people[2]["id"]}))
    ok(client.patch(f"/api/contacts/{people[2]['id']}", json={"organization_id": org["id"]}))
    return {"org": org, "people": people, "deals": deals, "note": contact_note, "elsewhere": elsewhere}


def test_deleting_an_organization(client: TestClient) -> None:
    w = build_org(client)
    org_id = w["org"]["id"]
    assert ok(client.get(f"/api/organizations/{org_id}/delete-impact")) == {"deals": 3, "activities": 14, "contacts": 5}
    assert client.delete(f"/api/organizations/{org_id}").status_code == 204

    assert client.get(f"/api/organizations/{org_id}").status_code == 404
    deal_ids = [d["id"] for d in w["deals"]]
    assert count(tables.deals, tables.deals.c.id.in_(deal_ids)) == 0
    assert count(tables.activities, tables.activities.c.deal_id.in_(deal_ids)) == 0
    assert count(tables.events, tables.events.c.deal_id.in_(deal_ids)) == 0
    for person in w["people"]:
        kept = get_contact(client, person["id"])
        assert kept["organization_id"] is None
    # The contacts' own activities and status changes stay.
    assert ok(client.get(f"/api/activities/{w['note']['id']}"))["contact_id"] == w["people"][1]["id"]
    assert count(tables.events, tables.events.c.contact_id == w["people"][0]["id"]) == 1
    # A deal at another organization keeps its main contact.
    assert get_deal(client, w["elsewhere"]["id"])["main_contact_id"] == w["people"][2]["id"]


def test_deleting_a_contact(client: TestClient) -> None:
    org = make_org(client)
    dana = make_contact(client, "Dana", organization_id=org["id"])
    deals = [make_deal(client, org["id"], main_contact_id=dana["id"]) for _ in range(2)]
    for _ in range(4):
        make_activity(client, contact_id=dana["id"])
    on_deal = make_activity(client, deal_id=deals[0]["id"])
    ok(client.patch(f"/api/contacts/{dana['id']}", json={"status": "qualified"}))

    assert ok(client.get(f"/api/contacts/{dana['id']}/delete-impact")) == {"activities": 4, "deals": 2}
    assert client.delete(f"/api/contacts/{dana['id']}").status_code == 204
    assert client.get(f"/api/contacts/{dana['id']}").status_code == 404
    assert count(tables.activities, tables.activities.c.contact_id == dana["id"]) == 0
    assert count(tables.events, tables.events.c.contact_id == dana["id"]) == 0
    assert [get_deal(client, d["id"])["main_contact_id"] for d in deals] == [None, None]
    assert ok(client.get(f"/api/activities/{on_deal['id']}"))["deal_id"] == deals[0]["id"]


def test_deleting_a_deal(client: TestClient) -> None:
    org = make_org(client)
    dana = make_contact(client, "Dana", organization_id=org["id"])
    deal = make_deal(client, org["id"], main_contact_id=dana["id"])
    other = make_deal(client, org["id"])
    for _ in range(3):
        make_activity(client, deal_id=deal["id"])
    kept = make_activity(client, deal_id=other["id"])
    move(client, deal["id"], "won")

    assert ok(client.get(f"/api/deals/{deal['id']}/delete-impact")) == {"activities": 3}
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert count(tables.activities, tables.activities.c.deal_id == deal["id"]) == 0
    assert count(tables.events, tables.events.c.deal_id == deal["id"]) == 0
    assert get_contact(client, dana["id"])["status"] == "customer"
    assert ok(client.get(f"/api/activities/{kept['id']}"))["deal_id"] == other["id"]


def test_deleting_an_activity(client: TestClient) -> None:
    contact = make_contact(client)
    activity = make_activity(client, contact_id=contact["id"])
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert count(tables.activities) == 0


def test_missing_records(client: TestClient) -> None:
    for kind in ["organizations", "contacts", "deals"]:
        assert client.get(f"/api/{kind}/999/delete-impact").status_code == 404
        assert client.delete(f"/api/{kind}/999").status_code == 404


def test_a_failure_part_way_leaves_everything_as_it_was(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    w = build_org(client)
    before = [count(t) for t in db.metadata.sorted_tables]

    def fail(*_args: object) -> None:
        raise RuntimeError("The disk is full")

    monkeypatch.setattr(deletes, "_release_contacts", fail)
    with pytest.raises(RuntimeError):
        client.delete(f"/api/organizations/{w['org']['id']}")
    assert [count(t) for t in db.metadata.sorted_tables] == before
    assert ok(client.get(f"/api/organizations/{w['org']['id']}"))["open_deal_count"] == 2
