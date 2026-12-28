from fastapi.testclient import TestClient
from sqlalchemy import select

from accountable import db
from accountable.crm import tables
from tests.helpers import as_person, get_contact, make_contact, make_org, ok, who


def status_events(contact_id: int) -> list[tuple[str | None, str]]:
    with db.read() as conn:
        rows = conn.execute(
            select(tables.events.c.from_value, tables.events.c.to_value)
            .where(tables.events.c.contact_id == contact_id)
            .order_by(tables.events.c.id)
        )
        return [(row.from_value, row.to_value) for row in rows]


def test_first_name_required_last_name_optional(client: TestClient) -> None:
    response = client.post("/api/contacts", json={"last_name": "Ortiz"})
    assert response.json()["errors"] == {"first_name": "Enter a first name."}
    solo = make_contact(client, "Cher")
    assert solo["name"] == "Cher"
    assert solo["last_name"] is None
    full = make_contact(client, "Dana", last_name="Ortiz")
    assert full["name"] == "Dana Ortiz"
    long = client.post("/api/contacts", json={"first_name": "x" * 61, "last_name": "y" * 61})
    assert long.json()["errors"] == {
        "first_name": "Use 60 characters or fewer.",
        "last_name": "Use 60 characters or fewer.",
    }


def test_email_valid_and_unique_ignoring_capitals(client: TestClient) -> None:
    dana = make_contact(client, "Dana", last_name="Ortiz", email="dana@northwind.com")
    bad = client.post("/api/contacts", json={"first_name": "X", "email": "dana at northwind"})
    assert bad.json()["errors"]["email"] == "Enter an email like name@company.com."

    duplicate = client.post("/api/contacts", json={"first_name": "Other", "email": "DANA@Northwind.com"})
    assert duplicate.status_code == 409
    assert duplicate.json()["errors"]["email"] == "Another contact already uses this email: Dana Ortiz."
    assert duplicate.json()["duplicate"] == {
        "kind": "contact",
        "id": dana["id"],
        "name": "Dana Ortiz",
        "field": "email",
        "message": "Another contact already uses this email: Dana Ortiz.",
    }
    # Several contacts can have no email.
    make_contact(client, "Nobody")
    make_contact(client, "Nobody else", email="")


def test_a_new_contact_is_a_lead_and_can_have_no_organization(client: TestClient) -> None:
    contact = make_contact(client, "Lee")
    assert contact["status"] == "lead"
    assert contact["organization_id"] is None
    assert contact["organization_name"] is None

    org = make_org(client, "Acme Analytics")
    moved = ok(client.patch(f"/api/contacts/{contact['id']}", json={"organization_id": org["id"]}))
    assert moved["organization_name"] == "Acme Analytics"
    unknown = client.patch(f"/api/contacts/{contact['id']}", json={"organization_id": 9999})
    assert unknown.status_code == 422


def test_a_status_change_adds_a_status_event(client: TestClient) -> None:
    contact = make_contact(client, "Kim")
    ok(client.patch(f"/api/contacts/{contact['id']}", json={"status": "qualified"}))
    assert get_contact(client, contact["id"])["status"] == "qualified"
    assert status_events(contact["id"]) == [("lead", "qualified")]

    # Saving the same status again adds nothing, and so does editing other fields.
    ok(client.patch(f"/api/contacts/{contact['id']}", json={"status": "qualified", "phone": "555 0100"}))
    assert status_events(contact["id"]) == [("lead", "qualified")]

    bad = client.patch(f"/api/contacts/{contact['id']}", json={"status": "vip"})
    assert bad.json()["errors"]["status"] == "Choose one from the list."


def test_the_list_names_each_contacts_organization(client: TestClient) -> None:
    org = make_org(client, "Harbor & Finch")
    make_contact(client, "Priya", last_name="Raman", organization_id=org["id"], job_title="Head of data")
    rows = ok(client.get("/api/contacts"))
    assert rows[0]["organization_name"] == "Harbor & Finch"
    assert rows[0]["job_title"] == "Head of data"


def test_who_added_and_last_changed_a_contact_and_who_changed_their_status(client: TestClient) -> None:
    contact = make_contact(client, "Dana", last_name="Ortiz")
    assert who(contact) == ("Test User", "Test User")
    edited = ok(
        client.patch(f"/api/contacts/{contact['id']}", json={"status": "qualified"}, headers=as_person("Sam Reyes"))
    )
    assert who(edited) == ("Test User", "Sam Reyes")
    assert who(ok(client.get("/api/contacts"))[0]) == ("Test User", "Sam Reyes")
    entries = ok(client.get(f"/api/contacts/{contact['id']}/timeline"))["entries"]
    assert [(e["kind"], e["by_name"]) for e in entries] == [("status_changed", "Sam Reyes")]
