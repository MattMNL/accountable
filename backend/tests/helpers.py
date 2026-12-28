"""Short ways to make records through the API in tests."""

from typing import Any

from fastapi.testclient import TestClient

from accountable import local_auth

_counter = {"n": 0}


def _next() -> int:
    _counter["n"] += 1
    return _counter["n"]


def ok(response: Any, status: int = 200) -> Any:
    assert response.status_code == status, response.text
    return response.json()


def make_org(client: TestClient, name: str | None = None, **fields: Any) -> dict[str, Any]:
    body = {"name": name or f"Org {_next()}", **fields}
    return ok(client.post("/api/organizations", json=body), 201)


def make_contact(client: TestClient, first_name: str | None = None, **fields: Any) -> dict[str, Any]:
    body = {"first_name": first_name or f"Person{_next()}", **fields}
    return ok(client.post("/api/contacts", json=body), 201)


def make_deal(client: TestClient, organization_id: int, name: str | None = None, **fields: Any) -> dict[str, Any]:
    body = {"name": name or f"Deal {_next()}", "organization_id": organization_id, "value": 10_000, **fields}
    return ok(client.post("/api/deals", json=body), 201)


def make_activity(client: TestClient, headers: dict[str, str] | None = None, **fields: Any) -> dict[str, Any]:
    body = {"type": "note", "description": f"Note {_next()}", "occurred_at": "2026-12-15T09:00:00Z", **fields}
    return ok(client.post("/api/activities", json=body, headers=headers), 201)


def make_product(client: TestClient, name: str | None = None, **fields: Any) -> dict[str, Any]:
    body = {"name": name or f"Product {_next()}", "unit_price_cents": 4950, **fields}
    return ok(client.post("/api/products", json=body), 201)


def archive(client: TestClient, product_id: int) -> dict[str, Any]:
    return ok(client.patch(f"/api/products/{product_id}", json={"is_active": False}))


def move(client: TestClient, deal_id: int, stage: str, **fields: Any) -> dict[str, Any]:
    return ok(client.post(f"/api/deals/{deal_id}/move", json={"stage": stage, **fields}))


def get_deal(client: TestClient, deal_id: int) -> dict[str, Any]:
    return ok(client.get(f"/api/deals/{deal_id}"))


def get_contact(client: TestClient, contact_id: int) -> dict[str, Any]:
    return ok(client.get(f"/api/contacts/{contact_id}"))


def as_person(name: str, person_id: str = "33333333-4444-4555-8666-777777777777") -> dict[str, str]:
    """Headers that sign a request in as another person on the team, named `name`."""
    token = local_auth.access_token(
        sub=person_id, email=f"{name.lower().replace(' ', '.')}@example.com", user_metadata={"display_name": name}
    )
    return {"Authorization": f"Bearer {token}"}


def who(record: dict[str, Any]) -> tuple[str, str]:
    """Who added a record, and who last changed it."""
    return record["created_by_name"], record["updated_by_name"]
