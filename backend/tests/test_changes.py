"""A save that changes nothing changes no one (detail 27), even when the form sends every field."""

from datetime import date
from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.conftest import Clock
from tests.helpers import as_person, make_activity, make_contact, make_deal, make_org, make_product, ok, who

SAM = as_person("Sam Reyes")


def _records(client: TestClient) -> dict[str, tuple[str, dict[str, Any], tuple[str, ...], dict[str, Any]]]:
    """Each kind of record: its address, itself, the fields its form can send, and a real change."""
    org = make_org(client, "Northwind Traders", website="northwind.example", notes="Renewal in May.")
    contact = make_contact(client, "Dana", email="dana@northwind.example", organization_id=org["id"])
    deal = make_deal(client, org["id"], main_contact_id=contact["id"], close_date="2026-12-20")
    activity = make_activity(client, contact_id=contact["id"], follow_up_on="2026-12-20")
    return {
        "organizations": ("organizations", org, ("name", "website", "industry", "notes"), {"notes": "Moved to June."}),
        "contacts": (
            "contacts",
            contact,
            ("first_name", "last_name", "email", "phone", "job_title", "organization_id", "status"),
            {"job_title": "Buyer"},
        ),
        "deals": (
            "deals",
            deal,
            ("name", "organization_id", "main_contact_id", "value", "stage", "probability", "close_date"),
            {"probability": 35},
        ),
        "activities": (
            "activities",
            activity,
            ("type", "description", "occurred_at", "follow_up_on", "done"),
            {"done": True},
        ),
        "products": (
            "products",
            make_product(client, "Training day", description="One trainer, on site."),
            ("name", "description", "unit_price_cents", "is_active"),
            {"unit_price_cents": 145_000},
        ),
    }


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals", "activities", "products"])
def test_saving_a_form_unchanged_keeps_who_changed_it_and_when(
    client: TestClient, fixed_clock: Clock, kind: str
) -> None:
    path, record, fields, change = _records(client)[kind]
    address = f"/api/{path}/{record['id']}"
    everything = {field: record[field] for field in fields}
    fixed_clock.set(date(2026, 12, 16))
    unchanged = ok(client.patch(address, json=everything, headers=SAM))
    assert (who(unchanged), unchanged["updated_at"]) == (who(record), record["updated_at"])

    changed = ok(client.patch(address, json={**everything, **change}, headers=SAM))
    assert who(changed) == ("Test User", "Sam Reyes")
    assert changed["updated_at"] != record["updated_at"]
