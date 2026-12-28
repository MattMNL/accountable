"""The price list (PROD-1 to PROD-5, detail 30)."""

from datetime import date
from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.conftest import Clock
from tests.helpers import archive, as_person, make_product, ok, who

SAM = as_person("Sam Reyes")
PRICE = "Enter a price from $0.00 to $1,000,000.00, such as $49.50."


def test_a_product_is_added_read_and_edited(client: TestClient) -> None:
    product = make_product(client, "  Training day ", description="One trainer, on site.", unit_price_cents=145_000)
    assert product["name"] == "Training day"
    assert product["description"] == "One trainer, on site."
    assert product["unit_price_cents"] == 145_000
    assert product["is_active"] is True
    assert product["created_at"].endswith("Z")
    address = f"/api/products/{product['id']}"
    assert ok(client.get(address)) == product

    edited = ok(client.patch(address, json={"name": "Training days", "description": None, "unit_price_cents": 4950}))
    assert (edited["name"], edited["description"], edited["unit_price_cents"]) == ("Training days", None, 4950)
    # A field that isn't sent stays as it is.
    assert ok(client.patch(address, json={"unit_price_cents": 5000}))["name"] == "Training days"
    assert ok(client.get(address))["unit_price_cents"] == 5000


def test_the_list_has_every_product_by_name_archived_ones_too(client: TestClient) -> None:
    for name in ["training day", "Élan add-on", "Data migration", "API access"]:
        make_product(client, name)
    archived = make_product(client, "Old licence")
    archive(client, archived["id"])
    listed = ok(client.get("/api/products"))
    assert [(product["name"], product["is_active"]) for product in listed] == [
        ("API access", True),
        ("Data migration", True),
        ("Old licence", False),
        ("training day", True),
        ("Élan add-on", True),
    ]


def test_who_added_and_last_changed_a_product(client: TestClient, fixed_clock: Clock) -> None:
    product = make_product(client, "Training day")
    assert who(product) == ("Test User", "Test User")
    fixed_clock.set(date(2026, 12, 16))
    edited = ok(client.patch(f"/api/products/{product['id']}", json={"unit_price_cents": 1}, headers=SAM))
    assert who(edited) == ("Test User", "Sam Reyes")
    assert edited["created_at"] == product["created_at"]
    assert edited["updated_at"] == "2026-12-16T10:40:00Z"
    assert who(ok(client.get("/api/products"))[0]) == ("Test User", "Sam Reyes")


@pytest.mark.parametrize("cents", [0, 4950, 100_000_000])
def test_a_price_is_whole_cents_up_to_a_million_dollars(client: TestClient, cents: int) -> None:
    product = make_product(client, unit_price_cents=cents)
    assert product["unit_price_cents"] == cents
    other = make_product(client)
    assert ok(client.patch(f"/api/products/{other['id']}", json={"unit_price_cents": cents}))["unit_price_cents"] == (
        cents
    )


@pytest.mark.parametrize("body", ["-1", "100000001", "49.5", "4950.0", '"4950"', '"49.50"', "true", "null", "[4950]"])
def test_any_other_price_is_refused(client: TestClient, body: str) -> None:
    """Sent as they're written here, because 4950.0 is a number that Python would write as 4950."""
    headers = {"Content-Type": "application/json"}
    added = client.post("/api/products", content=f'{{"name": "Wrong", "unit_price_cents": {body}}}', headers=headers)
    assert (added.status_code, added.json()["errors"]) == (422, {"unit_price_cents": PRICE})
    assert ok(client.get("/api/products")) == []

    product = make_product(client, unit_price_cents=700)
    address = f"/api/products/{product['id']}"
    edited = client.patch(address, content=f'{{"unit_price_cents": {body}}}', headers=headers)
    assert (edited.status_code, edited.json()["errors"]) == (422, {"unit_price_cents": PRICE})
    assert ok(client.get(address))["unit_price_cents"] == 700


def test_a_product_needs_a_price(client: TestClient) -> None:
    response = client.post("/api/products", json={"name": "Training day"})
    assert response.status_code == 422
    assert response.json()["errors"] == {"unit_price_cents": PRICE}


def refused_name(response: Any) -> str:
    assert response.status_code == 409, response.text
    return response.json()["errors"]["name"]


@pytest.mark.parametrize(("name", "again"), [("Training day", "TRAINING Day"), ("Café plan", "CAFÉ PLAN")])
def test_two_products_cant_share_a_name_whatever_its_capitals(client: TestClient, name: str, again: str) -> None:
    first = make_product(client, name)
    second = make_product(client, "Something else")
    message = f"Another product already has this name: {name}."

    added = client.post("/api/products", json={"name": again, "unit_price_cents": 100})
    assert refused_name(added) == message
    assert added.json()["duplicate"] == {
        "kind": "product",
        "id": first["id"],
        "name": name,
        "field": "name",
        "message": message,
    }
    assert refused_name(client.patch(f"/api/products/{second['id']}", json={"name": again})) == message
    assert len(ok(client.get("/api/products"))) == 2


def test_an_archived_product_keeps_its_name_and_the_message_says_so(client: TestClient) -> None:
    archived = make_product(client, "Starter licence")
    archive(client, archived["id"])
    other = make_product(client, "Other")
    message = "An archived product already has this name: Starter licence. Restore it, or use another name."
    added = client.post("/api/products", json={"name": "STARTER licence", "unit_price_cents": 100})
    assert refused_name(added) == message
    assert added.json()["duplicate"]["id"] == archived["id"]
    assert refused_name(client.patch(f"/api/products/{other['id']}", json={"name": "starter licence"})) == message


def test_a_product_can_be_saved_under_its_own_name(client: TestClient) -> None:
    product = make_product(client, "Training day")
    address = f"/api/products/{product['id']}"
    assert ok(client.patch(address, json={"name": "Training day", "unit_price_cents": 5}))["unit_price_cents"] == 5
    assert ok(client.patch(address, json={"name": "TRAINING DAY"}))["name"] == "TRAINING DAY"


def test_a_name_is_required_and_long_texts_are_refused(client: TestClient) -> None:
    for body in [{}, {"name": None}, {"name": "   "}]:
        response = client.post("/api/products", json={"unit_price_cents": 100, **body})
        assert (response.status_code, response.json()["errors"]) == (422, {"name": "Enter a name."}), body
    long = client.post("/api/products", json={"name": "x" * 121, "description": "y" * 501, "unit_price_cents": 100})
    assert long.status_code == 422
    assert long.json()["errors"] == {
        "name": "Use 120 characters or fewer.",
        "description": "Use 500 characters or fewer.",
    }
    longest = make_product(client, "x" * 120, description="y" * 500)
    assert (len(longest["name"]), len(longest["description"])) == (120, 500)
    # An edit can't clear the name either.
    cleared = client.patch(f"/api/products/{longest['id']}", json={"name": None})
    assert cleared.json()["errors"] == {"name": "Enter a name."}


def test_a_product_is_archived_and_restored_and_each_says_who_did_it(client: TestClient, fixed_clock: Clock) -> None:
    product = make_product(client, "Training day", description="One trainer.")
    address = f"/api/products/{product['id']}"
    fixed_clock.set(date(2026, 12, 16))
    archived = ok(client.patch(address, json={"is_active": False}, headers=SAM))
    assert archived["is_active"] is False
    assert who(archived) == ("Test User", "Sam Reyes")
    assert archived["updated_at"] == "2026-12-16T10:40:00Z"
    # The rest of it is kept, its page still opens, and it can still be edited (detail 30).
    assert (archived["name"], archived["description"]) == ("Training day", "One trainer.")
    assert ok(client.patch(address, json={"unit_price_cents": 900}))["is_active"] is False

    fixed_clock.set(date(2026, 12, 17))
    restored = ok(client.patch(address, json={"is_active": True}, headers=as_person("Kim Vos", "44444444")))
    assert restored["is_active"] is True
    assert who(restored) == ("Test User", "Kim Vos")
    assert restored["updated_at"] == "2026-12-17T10:40:00Z"


def test_a_product_cant_be_deleted(client: TestClient) -> None:
    product = make_product(client)
    assert client.delete(f"/api/products/{product['id']}").status_code == 405
    assert ok(client.get(f"/api/products/{product['id']}")) == product


def test_an_unknown_product_is_404(client: TestClient) -> None:
    assert client.get("/api/products/999").status_code == 404
    assert client.patch("/api/products/999", json={"name": "X"}).status_code == 404
