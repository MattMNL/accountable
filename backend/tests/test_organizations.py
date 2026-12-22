from fastapi.testclient import TestClient

from tests.helpers import as_person, make_contact, make_deal, make_org, ok, who


def test_add_and_edit(client: TestClient) -> None:
    org = make_org(client, "Northwind Traders", industry="Retail & e-commerce", notes="Met at the expo.")
    assert org["name"] == "Northwind Traders"
    assert org["industry"] == "Retail & e-commerce"
    assert org["created_at"].endswith("Z")

    edited = ok(client.patch(f"/api/organizations/{org['id']}", json={"name": "Northwind Trading", "notes": None}))
    assert edited["name"] == "Northwind Trading"
    assert edited["notes"] is None
    assert edited["industry"] == "Retail & e-commerce"
    assert ok(client.get(f"/api/organizations/{org['id']}"))["name"] == "Northwind Trading"


def test_required_and_length_messages(client: TestClient) -> None:
    missing = client.post("/api/organizations", json={})
    assert missing.status_code == 422
    assert missing.json() == {"errors": {"name": "Enter a name."}}

    blank = client.post("/api/organizations", json={"name": "   "})
    assert blank.json()["errors"]["name"] == "Enter a name."

    long = client.post("/api/organizations", json={"name": "x" * 121, "notes": "y" * 5001})
    assert long.json()["errors"] == {
        "name": "Use 120 characters or fewer.",
        "notes": "Use 5,000 characters or fewer.",
    }
    assert client.post("/api/organizations", json={"name": "x" * 120}).status_code == 201


def test_a_text_field_sent_as_a_number_gets_its_message_not_a_server_error(client: TestClient) -> None:
    wrong = client.post("/api/organizations", json={"name": 42})
    assert wrong.status_code == 422
    assert wrong.json() == {"errors": {"name": "Enter a name."}}

    org = make_org(client)
    cleared = client.patch(f"/api/organizations/{org['id']}", json={"name": None})
    assert cleared.json()["errors"]["name"] == "Enter a name."


def test_a_duplicate_name_ignoring_capitals_names_the_existing_organization(client: TestClient) -> None:
    first = make_org(client, "Northwind Traders")
    response = client.post("/api/organizations", json={"name": "NORTHWIND traders"})
    assert response.status_code == 409
    body = response.json()
    assert body["errors"]["name"] == "Another organization already has this name: Northwind Traders."
    assert body["duplicate"]["kind"] == "organization"
    assert body["duplicate"]["id"] == first["id"]
    assert body["duplicate"]["name"] == "Northwind Traders"

    other = make_org(client, "Southwind")
    renamed = client.patch(f"/api/organizations/{other['id']}", json={"name": "northwind traders"})
    assert renamed.status_code == 409
    # Saving an organization under its own name, in other capitals, is fine.
    assert client.patch(f"/api/organizations/{first['id']}", json={"name": "NorthWind Traders"}).status_code == 200


def test_website_gets_https_when_it_lacks_it(client: TestClient) -> None:
    assert make_org(client, website="northwind.com")["website"] == "https://northwind.com"
    assert make_org(client, website="http://old.example.org/about")["website"] == "http://old.example.org/about"
    assert make_org(client, website="")["website"] is None
    for bad in ["not a site", "northwind", "ftp://files.example.com"]:
        response = client.post("/api/organizations", json={"name": "Bad site", "website": bad})
        assert response.json()["errors"]["website"] == "Enter a web address like company.com.", bad


def test_industry_only_from_the_list(client: TestClient) -> None:
    assert make_org(client, industry="Other")["industry"] == "Other"
    response = client.post("/api/organizations", json={"name": "Odd", "industry": "Space mining"})
    assert response.json()["errors"]["industry"] == "Choose one from the list."


def test_the_list_counts_contacts_open_deals_and_open_value(client: TestClient) -> None:
    org = make_org(client, "Counted Co")
    empty = make_org(client, "Empty Co")
    make_contact(client, organization_id=org["id"])
    make_contact(client, organization_id=org["id"])
    make_deal(client, org["id"], value=10_000)
    make_deal(client, org["id"], value=5_500, stage="negotiation")
    won = make_deal(client, org["id"], value=99_000)
    client.post(f"/api/deals/{won['id']}/move", json={"stage": "won"})

    rows = {row["name"]: row for row in ok(client.get("/api/organizations"))}
    assert rows["Counted Co"]["contact_count"] == 2
    assert rows["Counted Co"]["open_deal_count"] == 2
    assert rows["Counted Co"]["open_value"] == 15_500
    assert (rows["Empty Co"]["contact_count"], rows["Empty Co"]["open_deal_count"], rows["Empty Co"]["open_value"]) == (
        0,
        0,
        0,
    )
    assert empty["id"] != org["id"]


def test_a_missing_organization_is_404(client: TestClient) -> None:
    assert client.get("/api/organizations/999").status_code == 404
    assert client.patch("/api/organizations/999", json={"name": "X"}).status_code == 404


def test_the_page_shows_its_contacts_and_deals(client: TestClient) -> None:
    org = make_org(client)
    contact = make_contact(client, "Dana", last_name="Ortiz", organization_id=org["id"])
    deal = make_deal(client, org["id"], main_contact_id=contact["id"])
    page = ok(client.get(f"/api/organizations/{org['id']}"))
    assert [c["name"] for c in page["contacts"]] == ["Dana Ortiz"]
    assert [d["id"] for d in page["deals"]] == [deal["id"]]
    assert page["deals"][0]["main_contact_name"] == "Dana Ortiz"


def test_who_added_and_last_changed_an_organization(client: TestClient) -> None:
    org = make_org(client, "Northwind Traders")
    assert who(org) == ("Test User", "Test User")
    edited = ok(
        client.patch(
            f"/api/organizations/{org['id']}", json={"notes": "Renewal in May."}, headers=as_person("Sam Reyes")
        )
    )
    assert who(edited) == ("Test User", "Sam Reyes")
    assert who(ok(client.get(f"/api/organizations/{org['id']}"))) == ("Test User", "Sam Reyes")
    assert who(ok(client.get("/api/organizations"))[0]) == ("Test User", "Sam Reyes")
    # A save that changes nothing changes no one.
    ok(client.patch(f"/api/organizations/{org['id']}", json={}))
    assert who(ok(client.get(f"/api/organizations/{org['id']}"))) == ("Test User", "Sam Reyes")
