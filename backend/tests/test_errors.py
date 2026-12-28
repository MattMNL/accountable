"""Every error the server sends has its English words, as before, and a code with any values, so the
page can say it in the reader's language (Decision 43).
"""

import re
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

import accountable
from accountable import auth, errors
from accountable.schemas import add_field_problems, problem_for
from tests.helpers import archive, make_contact, make_deal, make_org, make_product, ok

CHOOSE = ("Choose one from the list.", {"code": "choose_from_list"})
ONE_RECORD = ("Log the activity on a contact or a deal.", {"code": "choose_one_record"})
DATE = ("Enter a date.", {"code": "enter_date"})
CARD = ("Choose a card on the board.", {"code": "choose_card"})
NAME = ("Enter a name.", {"code": "enter_name"})
FIRST_NAME = ("Enter a first name.", {"code": "enter_first_name"})
DESCRIPTION = ("Enter a description.", {"code": "enter_description"})
ORGANIZATION = ("Choose an organization.", {"code": "choose_organization"})
VALUE = ("Enter a whole number of dollars from $0 to $100,000,000.", {"code": "enter_value"})
PROBABILITY = ("Enter a whole percentage from 0 to 100.", {"code": "enter_probability"})
PRICE = ("Enter a price from $0.00 to $1,000,000.00, such as $49.50.", {"code": "enter_price"})
DATE_AND_TIME = ("Enter a date and time.", {"code": "enter_date_and_time"})


def too_long(limit: int, words: str) -> tuple[str, dict[str, Any]]:
    return (f"Use {words} characters or fewer.", {"code": "too_long", "limit": limit})


def problems(response: Any) -> dict[str, tuple[str, dict[str, Any]]]:
    """The words and the code of each field's error."""
    body = response.json()
    assert body["errors"].keys() == body["codes"].keys()
    return {field: (words, body["codes"][field]) for field, words in body["errors"].items()}


@pytest.mark.parametrize(
    ("path", "body", "expected"),
    [
        ("/api/organizations", {}, {"name": NAME}),
        (
            "/api/organizations",
            {"name": "x" * 121, "website": "nowhere", "industry": "Mining", "notes": "x" * 5001},
            {
                "name": too_long(120, "120"),
                "website": ("Enter a web address like company.com.", {"code": "enter_website"}),
                "industry": CHOOSE,
                "notes": too_long(5000, "5,000"),
            },
        ),
        ("/api/organizations", {"name": 5, "notes": 5}, {"name": NAME, "notes": too_long(5000, "5,000")}),
        ("/api/contacts", {}, {"first_name": FIRST_NAME}),
        (
            "/api/contacts",
            {
                "first_name": "x" * 61,
                "last_name": "x" * 61,
                "email": "nobody",
                "phone": "1" * 61,
                "job_title": "x" * 121,
                "organization_id": "x",
                "status": "friend",
            },
            {
                "first_name": too_long(60, "60"),
                "last_name": too_long(60, "60"),
                "email": ("Enter an email like name@company.com.", {"code": "enter_email"}),
                "phone": too_long(60, "60"),
                "job_title": too_long(120, "120"),
                "organization_id": ORGANIZATION,
                "status": CHOOSE,
            },
        ),
        (
            "/api/contacts",
            {"first_name": "Dana", "organization_id": 999},
            {
                "organization_id": (
                    "Choose an organization from the list.",
                    {"code": "choose_listed_organization"},
                )
            },
        ),
        ("/api/deals", {}, {"name": NAME, "organization_id": ORGANIZATION, "value": VALUE}),
        (
            "/api/deals",
            {
                "name": "Renewal",
                "organization_id": 1,
                "main_contact_id": "x",
                "stage": "",
                "value": "48.5",
                "probability": 101,
                "close_date": "soon",
            },
            {
                "main_contact_id": ("Choose a contact from the list.", {"code": "choose_listed_contact"}),
                "stage": CHOOSE,
                "value": VALUE,
                "probability": PROBABILITY,
                "close_date": DATE,
            },
        ),
        ("/api/deals", {"name": "Renewal", "organization_id": 999, "value": 5}, {"organization_id": ORGANIZATION}),
        (
            "/api/activities",
            {},
            {
                "type": CHOOSE,
                "description": DESCRIPTION,
                "occurred_at": DATE_AND_TIME,
            },
        ),
        (
            "/api/activities",
            {
                "type": "note",
                "description": "Called",
                "occurred_at": "noon",
                "follow_up_on": "soon",
                "done": "yes",
                "contact_id": "x",
                "deal_id": "x",
            },
            {
                "occurred_at": DATE_AND_TIME,
                "follow_up_on": DATE,
                "done": ("Choose done or not done.", {"code": "choose_done"}),
                "contact_id": ONE_RECORD,
                "deal_id": ONE_RECORD,
            },
        ),
        (
            "/api/activities",
            {"type": "note", "description": "Called", "occurred_at": "2026-12-15T09:00:00Z"},
            {"record": ONE_RECORD},
        ),
        (
            "/api/activities",
            {"type": "note", "description": "Called", "occurred_at": "2026-12-15T09:00:00Z", "contact_id": 999},
            {"contact_id": ("Choose a contact from the list.", {"code": "choose_listed_contact"})},
        ),
        (
            "/api/activities",
            {"type": "note", "description": "Called", "occurred_at": "2026-12-15T09:00:00Z", "deal_id": 999},
            {"deal_id": ("Choose a deal from the list.", {"code": "choose_listed_deal"})},
        ),
        (
            "/api/deals/1/move",
            {"stage": "new", "before_id": "x", "after_id": "x"},
            {"before_id": CARD, "after_id": CARD},
        ),
        ("/api/products", {}, {"name": NAME, "unit_price_cents": PRICE}),
        (
            "/api/products",
            {"name": "x" * 121, "description": "x" * 501, "unit_price_cents": "49.50"},
            {"name": too_long(120, "120"), "description": too_long(500, "500"), "unit_price_cents": PRICE},
        ),
        (
            "/api/organizations",
            ["not", "an", "object"],
            {"form": ("Send the details as a JSON object.", {"code": "send_object"})},
        ),
    ],
)
def test_a_form_error_has_its_words_and_its_code(
    client: TestClient, path: str, body: Any, expected: dict[str, Any]
) -> None:
    response = client.post(path, json=body)
    assert response.status_code == 422
    assert problems(response) == expected


def test_a_duplicate_has_the_other_records_name_with_its_code(client: TestClient) -> None:
    make_org(client, "Northwind Traders")
    name = client.post("/api/organizations", json={"name": "northwind traders"})
    assert name.status_code == 409
    assert problems(name) == {
        "name": (
            "Another organization already has this name: Northwind Traders.",
            {"code": "name_in_use", "name": "Northwind Traders"},
        )
    }
    make_contact(client, "Dana", last_name="Ortiz", email="dana@northwind.example")
    email = client.post("/api/contacts", json={"first_name": "Other", "email": "dana@northwind.example"})
    assert email.status_code == 409
    assert problems(email) == {
        "email": (
            "Another contact already uses this email: Dana Ortiz.",
            {"code": "email_in_use", "name": "Dana Ortiz"},
        )
    }


def test_a_product_name_in_use_says_so_in_its_own_words_when_that_one_is_archived(client: TestClient) -> None:
    product = make_product(client, "Training day")
    active = client.post("/api/products", json={"name": "training DAY", "unit_price_cents": 100})
    assert active.status_code == 409
    assert problems(active) == {
        "name": (
            "Another product already has this name: Training day.",
            {"code": "product_name_in_use", "name": "Training day"},
        )
    }
    archive(client, product["id"])
    archived = client.post("/api/products", json={"name": "training DAY", "unit_price_cents": 100})
    assert archived.status_code == 409
    assert problems(archived) == {
        "name": (
            "An archived product already has this name: Training day. Restore it, or use another name.",
            {"code": "archived_product_name_in_use", "name": "Training day"},
        )
    }


def test_archiving_takes_only_true_or_false(client: TestClient) -> None:
    product = make_product(client)
    for value in [None, "false", 0]:
        response = client.patch(f"/api/products/{product['id']}", json={"is_active": value})
        assert response.status_code == 422
        assert problems(response) == {"is_active": ("Choose active or archived.", {"code": "choose_active"})}
    assert ok(client.get(f"/api/products/{product['id']}"))["is_active"] is True


def test_the_deal_rules_have_codes(client: TestClient) -> None:
    organization = make_org(client, "Northwind")
    elsewhere = make_contact(client)
    deal = make_deal(client, organization["id"])
    contact = client.patch(f"/api/deals/{deal['id']}", json={"main_contact_id": elsewhere["id"]})
    assert problems(contact) == {
        "main_contact_id": (
            "Choose a contact at Northwind.",
            {"code": "choose_contact_at", "organization": "Northwind"},
        )
    }
    won = client.post(
        "/api/deals",
        json={"name": "Renewal", "organization_id": organization["id"], "value": 5, "stage": "won", "probability": 50},
    )
    assert problems(won) == {
        "probability": ("Won and Lost have a fixed probability.", {"code": "fixed_probability"}),
    }


@pytest.mark.parametrize(
    ("path", "words", "code"),
    [
        ("/api/organizations/999", "Organization not found.", "organization_not_found"),
        ("/api/contacts/999", "Contact not found.", "contact_not_found"),
        ("/api/deals/999", "Deal not found.", "deal_not_found"),
        ("/api/activities/999", "Activity not found.", "activity_not_found"),
        ("/api/products/999", "Product not found.", "product_not_found"),
        ("/api/organizations/999/delete-impact", "Organization not found.", "organization_not_found"),
        ("/api/deals/999/delete-impact", "Deal not found.", "deal_not_found"),
    ],
)
def test_a_missing_record_has_a_code(client: TestClient, path: str, words: str, code: str) -> None:
    response = client.delete(path) if path.startswith("/api/activities") else client.get(path)
    assert response.status_code == 404
    assert response.json() == {"detail": words, "code": {"code": code}}


def test_signing_in_has_codes(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    refused = client.get("/api/deals", headers={"Authorization": "Bearer nonsense"})
    assert refused.status_code == 401
    assert refused.json() == {"detail": "Sign in to continue.", "code": {"code": "signed_out"}}

    def unreachable(_token: str) -> dict[str, Any]:
        raise auth.SignInUnavailable("no route")

    monkeypatch.setattr(auth, "verify", unreachable)
    down = client.get("/api/deals")
    assert down.status_code == 503
    assert down.json() == {
        "detail": "Accountable can't reach Supabase to check who you are. Try again in a minute.",
        "code": {"code": "sign_in_unavailable"},
    }


def test_every_problem_is_made_in_an_errors_py() -> None:
    """The frontend's test reads the codes from the top level's and each area's errors.py, to check that
    each has a text in every language."""
    modules = Path(accountable.__file__).parent.rglob("*.py")
    files = {path.name for path in modules if re.search(r"\bProblem\(", path.read_text(encoding="utf-8"))}
    assert files == {"errors.py"}


def test_an_area_cant_change_what_another_areas_field_says() -> None:
    add_field_problems({"value": problem_for("value")})
    with pytest.raises(ValueError, match="'value' already has another problem"):
        add_field_problems({"a_new_field": errors.ENTER_DATE, "value": errors.ENTER_NAME})
    assert problem_for("value").code == "enter_value"
    assert problem_for("a_new_field") == errors.CHECK_VALUE
