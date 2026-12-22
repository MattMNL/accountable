from datetime import date

from fastapi.testclient import TestClient

from tests.conftest import Clock
from tests.helpers import as_person, get_deal, make_contact, make_deal, make_org, ok, who

VALUE_MESSAGE = "Enter a whole number of dollars from $0 to $100,000,000."


def test_required_fields(client: TestClient) -> None:
    response = client.post("/api/deals", json={})
    assert response.status_code == 422
    assert response.json()["errors"] == {
        "name": "Enter a name.",
        "organization_id": "Choose an organization.",
        "value": VALUE_MESSAGE,
    }
    org = make_org(client)
    long = client.post("/api/deals", json={"name": "x" * 121, "organization_id": org["id"], "value": 1})
    assert long.json()["errors"] == {"name": "Use 120 characters or fewer."}
    gone = client.post("/api/deals", json={"name": "Lost org", "organization_id": 9999, "value": 1})
    assert gone.json()["errors"] == {"organization_id": "Choose an organization."}


def test_value_limits(client: TestClient) -> None:
    org = make_org(client)
    for bad in [-1, 100_000_001, 12.5, "abc", None, True]:
        response = client.post("/api/deals", json={"name": "D", "organization_id": org["id"], "value": bad})
        assert response.json()["errors"] == {"value": VALUE_MESSAGE}, bad
    assert make_deal(client, org["id"], value=0)["value"] == 0
    assert make_deal(client, org["id"], value=100_000_000)["value"] == 100_000_000
    assert make_deal(client, org["id"], value="48500")["value"] == 48_500


def test_a_new_deal_starts_at_new_closing_in_30_days_at_the_top(client: TestClient) -> None:
    org = make_org(client)
    first = make_deal(client, org["id"])
    second = make_deal(client, org["id"])
    assert second["stage"] == "new"
    assert second["probability"] == 10
    assert second["probability_by_hand"] is False
    assert second["close_date"] == "2027-01-14"
    assert second["furthest_stage"] == "new"
    assert second["position"] == 0
    assert get_deal(client, first["id"])["position"] == 1


def test_a_new_deal_can_start_at_the_stage_it_is_added_in(client: TestClient) -> None:
    org = make_org(client)
    older = make_deal(client, org["id"], stage="proposal")
    deal = make_deal(client, org["id"], stage="proposal")
    assert (deal["stage"], deal["probability"], deal["furthest_stage"], deal["position"]) == (
        "proposal",
        50,
        "proposal",
        0,
    )
    assert get_deal(client, older["id"])["position"] == 1
    won = make_deal(client, org["id"], stage="won")
    assert (won["probability"], won["close_date"]) == (100, "2026-12-15")


def test_the_main_contact_must_be_at_the_deals_organization(client: TestClient) -> None:
    northwind = make_org(client, "Northwind")
    other = make_org(client, "Other Co")
    dana = make_contact(client, "Dana", organization_id=northwind["id"])
    stranger = make_contact(client, "Sam", organization_id=other["id"])

    refused = client.post(
        "/api/deals",
        json={"name": "D", "organization_id": northwind["id"], "value": 1, "main_contact_id": stranger["id"]},
    )
    assert refused.json()["errors"] == {"main_contact_id": "Choose a contact at Northwind."}

    deal = make_deal(client, northwind["id"], main_contact_id=dana["id"])
    assert deal["main_contact_name"] == "Dana"
    swap = client.patch(f"/api/deals/{deal['id']}", json={"main_contact_id": stranger["id"]})
    assert swap.json()["errors"] == {"main_contact_id": "Choose a contact at Northwind."}


def test_a_main_contact_who_moved_organization_stays_on(client: TestClient) -> None:
    northwind = make_org(client, "Northwind")
    other = make_org(client, "Other Co")
    dana = make_contact(client, "Dana", organization_id=northwind["id"])
    deal = make_deal(client, northwind["id"], main_contact_id=dana["id"])
    ok(client.patch(f"/api/contacts/{dana['id']}", json={"organization_id": other["id"]}))

    # A save that sends the same main contact and organization keeps them (Decision 5).
    saved = ok(
        client.patch(
            f"/api/deals/{deal['id']}",
            json={"name": "Renamed", "organization_id": northwind["id"], "main_contact_id": dana["id"]},
        )
    )
    assert saved["main_contact_id"] == dana["id"]
    assert saved["name"] == "Renamed"


def test_changing_the_organization_clears_a_main_contact_who_is_not_there(client: TestClient) -> None:
    northwind = make_org(client, "Northwind")
    other = make_org(client, "Other Co")
    dana = make_contact(client, "Dana", organization_id=northwind["id"])
    sam = make_contact(client, "Sam", organization_id=other["id"])
    deal = make_deal(client, northwind["id"], main_contact_id=dana["id"])

    cleared = ok(client.patch(f"/api/deals/{deal['id']}", json={"organization_id": other["id"]}))
    assert cleared["main_contact_id"] is None
    assert cleared["organization_name"] == "Other Co"

    kept = ok(client.patch(f"/api/deals/{deal['id']}", json={"main_contact_id": sam["id"]}))
    assert kept["main_contact_name"] == "Sam"
    sent = client.patch(
        f"/api/deals/{deal['id']}", json={"organization_id": northwind["id"], "main_contact_id": sam["id"]}
    )
    assert sent.json()["errors"] == {"main_contact_id": "Choose a contact at Northwind."}


def test_late_from_the_day_after_the_close_date(client: TestClient, fixed_clock: Clock) -> None:
    org = make_org(client)
    deal = make_deal(client, org["id"], close_date="2026-12-15")
    assert deal["is_late"] is False
    fixed_clock.set(date(2026, 12, 16))
    assert get_deal(client, deal["id"])["is_late"] is True
    listed = {row["id"]: row for row in ok(client.get("/api/deals"))}
    assert listed[deal["id"]]["is_late"] is True

    closed = make_deal(client, org["id"], close_date="2026-01-01")
    ok(client.post(f"/api/deals/{closed['id']}/move", json={"stage": "lost"}))
    ok(client.patch(f"/api/deals/{closed['id']}", json={"close_date": "2026-01-01"}))
    assert get_deal(client, closed["id"])["is_late"] is False


def test_close_date_must_be_a_date(client: TestClient) -> None:
    org = make_org(client)
    deal = make_deal(client, org["id"])
    for bad in ["soon", "2026-13-01", None, ""]:
        response = client.patch(f"/api/deals/{deal['id']}", json={"close_date": bad})
        assert response.json()["errors"] == {"close_date": "Enter a date."}, bad


def test_the_list_names_organization_and_main_contact(client: TestClient) -> None:
    org = make_org(client, "Lumen Dental")
    marcus = make_contact(client, "Marcus", last_name="Webb", organization_id=org["id"])
    make_deal(client, org["id"], "Annual platform subscription", main_contact_id=marcus["id"])
    row = ok(client.get("/api/deals"))[0]
    assert (row["organization_name"], row["main_contact_name"]) == ("Lumen Dental", "Marcus Webb")


def test_who_added_and_last_changed_a_deal(client: TestClient) -> None:
    org = make_org(client)
    deal = make_deal(client, org["id"], "Renewal")
    assert who(deal) == ("Test User", "Test User")
    edited = ok(client.patch(f"/api/deals/{deal['id']}", json={"value": 12_000}, headers=as_person("Sam Reyes")))
    assert who(edited) == ("Test User", "Sam Reyes")
    assert who(ok(client.get("/api/deals"))[0]) == ("Test User", "Sam Reyes")
    assert who(ok(client.get(f"/api/organizations/{org['id']}"))["deals"][0]) == ("Test User", "Sam Reyes")
    pipeline = ok(client.get("/api/pipeline"))
    assert who(pipeline["columns"][0]["deals"][0]) == ("Test User", "Sam Reyes")
