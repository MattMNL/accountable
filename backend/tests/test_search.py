from fastapi.testclient import TestClient

from tests.helpers import make_contact, make_deal, make_org, ok


def names(client: TestClient, q: str, kind: str) -> list[str]:
    return [hit["name"] for hit in ok(client.get("/api/search", params={"q": q}))[kind]]


def test_names_containing_the_text_ignoring_capitals(client: TestClient) -> None:
    org = make_org(client, "Northwind Traders")
    make_org(client, "Southgate")
    make_deal(client, org["id"], "Windows licence renewal")
    assert names(client, "WIND", "organizations") == ["Northwind Traders"]
    assert names(client, "wind", "deals") == ["Windows licence renewal"]
    assert names(client, "nothing like it", "organizations") == []


def test_contacts_by_first_last_full_name_and_email(client: TestClient) -> None:
    make_contact(client, "Dana", last_name="Ortiz", email="dana@northwind.com")
    make_contact(client, "Cher")
    for q in ["dana", "ORTIZ", "dana o", "northwind.com"]:
        assert names(client, q, "contacts") == ["Dana Ortiz"], q
    hits = ok(client.get("/api/search", params={"q": "dana"}))["contacts"]
    assert hits[0]["detail"] == "dana@northwind.com"


def test_up_to_five_of_each_kind_by_name(client: TestClient) -> None:
    for letter in "GFEDCBA":
        org = make_org(client, f"Acme {letter}")
        make_deal(client, org["id"], f"Acme deal {letter}")
        make_contact(client, f"Acme{letter}")
    body = ok(client.get("/api/search", params={"q": "acme"}))
    assert [h["name"] for h in body["organizations"]] == ["Acme A", "Acme B", "Acme C", "Acme D", "Acme E"]
    assert len(body["contacts"]) == len(body["deals"]) == 5


def test_percent_and_underscore_match_only_themselves(client: TestClient) -> None:
    make_org(client, "100% Fitness")
    make_org(client, "1000 Fitness")
    make_org(client, "Under_score Ltd")
    make_org(client, "Underxscore Ltd")
    assert names(client, "100%", "organizations") == ["100% Fitness"]
    assert names(client, "r_s", "organizations") == ["Under_score Ltd"]
    assert names(client, "\\", "organizations") == []


def test_an_empty_search_finds_nothing(client: TestClient) -> None:
    make_org(client, "Anything")
    assert ok(client.get("/api/search", params={"q": "  "})) == {"organizations": [], "contacts": [], "deals": []}
