from unittest.mock import create_autospec

from fastapi.testclient import TestClient
from sqlalchemy import Connection
from sqlalchemy.dialects import postgresql

from accountable.crm.search import search
from accountable.db import SQLITE_FOLD
from tests.helpers import archive, make_contact, make_deal, make_org, make_product, ok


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
        make_product(client, f"Acme product {letter}")
    body = ok(client.get("/api/search", params={"q": "acme"}))
    assert [h["name"] for h in body["organizations"]] == ["Acme A", "Acme B", "Acme C", "Acme D", "Acme E"]
    assert len(body["contacts"]) == len(body["deals"]) == 5
    assert [h["name"] for h in body["products"]] == [f"Acme product {letter}" for letter in "ABCDE"]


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
    make_product(client, "Any product")
    assert ok(client.get("/api/search", params={"q": "  "})) == {
        "organizations": [],
        "contacts": [],
        "deals": [],
        "products": [],
    }


def test_accents_and_capitals_beyond_a_to_z_are_ignored(client: TestClient) -> None:
    org = make_org(client, "ÉLAN Studio")
    make_contact(client, "Zoë", last_name="ÅSTRÖM")
    make_deal(client, org["id"], "Über renewal")
    assert names(client, "élan", "organizations") == ["ÉLAN Studio"]
    assert names(client, "ÉLAN", "organizations") == ["ÉLAN Studio"]
    assert names(client, "zoë åström", "contacts") == ["Zoë ÅSTRÖM"]
    assert names(client, "über", "deals") == ["Über renewal"]


def test_part_of_a_name_in_any_case_finds_each_kind(client: TestClient) -> None:
    org = make_org(client, "Brightwater Analytics")
    make_contact(client, "Priya", last_name="Raman", organization_id=org["id"])
    make_deal(client, org["id"], "Data platform rollout")
    assert names(client, "tWaTeR", "organizations") == ["Brightwater Analytics"]
    assert names(client, "IYA RA", "contacts") == ["Priya Raman"]
    assert names(client, "Platform ROLL", "deals") == ["Data platform rollout"]


def test_products_by_part_of_a_name_in_any_case_with_the_price_in_cents(client: TestClient) -> None:
    plan = make_product(client, "CAFÉ support plan", unit_price_cents=4950, description="Help by phone")
    make_product(client, "Training day")
    found = {"kind": "product", "id": plan["id"], "name": "CAFÉ support plan", "unit_price_cents": 4950}
    for q in ["café", "PORT PL", "é sup"]:
        assert ok(client.get("/api/search", params={"q": q}))["products"] == [found], q
    # A name only, as for the other kinds.
    assert names(client, "by phone", "products") == []


def test_an_archived_product_is_never_found(client: TestClient) -> None:
    for letter in "ABCDEFG":
        product = make_product(client, f"Licence {letter}")
        if letter < "D":
            archive(client, product["id"])
    # The archived ones come first by name, and take no active one's place among the five.
    assert names(client, "licence", "products") == ["Licence D", "Licence E", "Licence F", "Licence G"]


def test_the_query_compiles_for_postgres_with_its_own_lower() -> None:
    conn = create_autospec(Connection, instance=True)
    search(conn, "élan")
    statements = [str(call.args[0].compile(dialect=postgresql.dialect())) for call in conn.execute.call_args_list]
    assert len(statements) == 4
    for sql in statements:
        assert "lower(" in sql
        assert SQLITE_FOLD not in sql
        assert "ESCAPE" in sql
