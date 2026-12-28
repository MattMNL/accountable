from datetime import date

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from accountable import db
from accountable.crm import tables
from tests.conftest import Clock
from tests.helpers import as_person, make_activity, make_contact, make_deal, make_org, ok, who

ONE_RECORD = "Log the activity on a contact or a deal."


def event_count() -> int:
    with db.read() as conn:
        return int(conn.execute(select(func.count()).select_from(tables.events)).scalar_one())


def test_logging_on_a_contact_or_a_deal_never_both(client: TestClient) -> None:
    org = make_org(client)
    contact = make_contact(client, organization_id=org["id"])
    deal = make_deal(client, org["id"])
    on_contact = make_activity(client, contact_id=contact["id"], type="call")
    on_deal = make_activity(client, deal_id=deal["id"], type="meeting")
    assert (on_contact["contact_id"], on_contact["deal_id"]) == (contact["id"], None)
    assert (on_deal["contact_id"], on_deal["deal_id"]) == (None, deal["id"])

    base = {"type": "note", "description": "x", "occurred_at": "2026-12-15T09:00:00Z"}
    both = client.post("/api/activities", json={**base, "contact_id": contact["id"], "deal_id": deal["id"]})
    neither = client.post("/api/activities", json=base)
    assert both.json() == neither.json()
    assert both.json()["errors"] == {"record": ONE_RECORD}


def test_the_messages(client: TestClient) -> None:
    contact = make_contact(client)
    response = client.post(
        "/api/activities",
        json={"contact_id": contact["id"], "type": "fax", "occurred_at": "whenever", "follow_up_on": "later"},
    )
    assert response.json()["errors"] == {
        "type": "Choose one from the list.",
        "description": "Enter a description.",
        "occurred_at": "Enter a date and time.",
        "follow_up_on": "Enter a date.",
    }
    long = client.post(
        "/api/activities",
        json={
            "contact_id": contact["id"],
            "type": "note",
            "description": "x" * 5001,
            "occurred_at": "2026-12-15T09:00:00Z",
        },
    )
    assert long.json()["errors"] == {"description": "Use 5,000 characters or fewer."}


def test_times_are_kept_in_utc(client: TestClient) -> None:
    contact = make_contact(client)
    activity = make_activity(client, contact_id=contact["id"], occurred_at="2026-12-15T10:30:00+01:00")
    assert activity["occurred_at"] == "2026-12-15T09:30:00Z"


def test_editing_including_done_and_back_adds_no_timeline_entry(client: TestClient) -> None:
    contact = make_contact(client)
    other = make_contact(client)
    activity = make_activity(client, contact_id=contact["id"], follow_up_on="2026-12-18")
    before = event_count()
    edited = ok(
        client.patch(
            f"/api/activities/{activity['id']}",
            json={"type": "email", "description": "Sent the quote", "contact_id": other["id"]},
        )
    )
    assert (edited["type"], edited["description"], edited["contact_id"]) == ("email", "Sent the quote", contact["id"])
    assert ok(client.patch(f"/api/activities/{activity['id']}", json={"done": True}))["done"] is True
    assert ok(client.patch(f"/api/activities/{activity['id']}", json={"done": False}))["done"] is False
    assert event_count() == before
    cleared = client.patch(f"/api/activities/{activity['id']}", json={"description": None})
    assert cleared.json()["errors"] == {"description": "Enter a description."}


def test_deleting(client: TestClient) -> None:
    contact = make_contact(client)
    activity = make_activity(client, contact_id=contact["id"])
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.get(f"/api/activities/{activity['id']}").status_code == 404
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 404


def test_overdue_from_the_day_after_the_follow_up_date(client: TestClient, fixed_clock: Clock) -> None:
    contact = make_contact(client)
    due_today = make_activity(client, contact_id=contact["id"], follow_up_on="2026-12-15")
    due_yesterday = make_activity(client, contact_id=contact["id"], follow_up_on="2026-12-14")
    done_late = make_activity(client, contact_id=contact["id"], follow_up_on="2026-12-01", done=True)
    no_follow_up = make_activity(client, contact_id=contact["id"])
    assert due_today["is_overdue"] is False
    assert due_yesterday["is_overdue"] is True
    assert done_late["is_overdue"] is False
    assert no_follow_up["is_overdue"] is False
    fixed_clock.set(date(2026, 12, 16))
    assert ok(client.get(f"/api/activities/{due_today['id']}"))["is_overdue"] is True


def test_who_logged_and_last_changed_an_activity(client: TestClient) -> None:
    contact = make_contact(client)
    activity = make_activity(client, contact_id=contact["id"], follow_up_on="2026-12-18")
    assert who(activity) == ("Test User", "Test User")
    done = ok(client.patch(f"/api/activities/{activity['id']}", json={"done": True}, headers=as_person("Sam Reyes")))
    assert who(done) == ("Test User", "Sam Reyes")
    # The timeline names who logged it, not who last changed it.
    entry = ok(client.get(f"/api/contacts/{contact['id']}/timeline"))["entries"][0]
    assert entry["by_name"] == "Test User"
