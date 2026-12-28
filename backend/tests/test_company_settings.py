"""The company's settings (docs/specs/settings.md): reading and changing them, and their table."""

import json
from datetime import date
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import insert, update
from sqlalchemy.exc import IntegrityError

from accountable import clock, db, users
from accountable.company.tables import company_settings
from tests.conftest import Clock
from tests.helpers import as_person, ok

ADDRESS = "/api/settings"
DANA = as_person("Dana Ortiz")
SAM = as_person("Sam Reyes", "44444444-5555-4666-8777-888888888888")

QUILLMERE = {
    "name": "Quillmere Software",
    "address": "120 Alder Row, Suite 300\nNew York, NY 10001",
    "email": "billing@quillmere.example",
    "phone": "+1 555-0140",
    "tax_label": "Sales tax",
    "tax_rate": 8.875,
    "payment_terms_days": 30,
    "quote_prefix": "QT-",
    "invoice_prefix": "INV-",
}


def read(client: TestClient) -> dict[str, Any]:
    return ok(client.get(ADDRESS))


def values(settings: dict[str, Any]) -> dict[str, Any]:
    """The settings without who changed them last and when."""
    return {name: settings[name] for name in QUILLMERE}


def test_the_settings_start_as_the_made_up_companys_last_changed_by_sample_data(client: TestClient) -> None:
    settings = read(client)
    assert values(settings) == QUILLMERE
    assert settings["updated_by_name"] == "Sample data"
    assert settings["updated_at"].endswith("Z")
    assert settings.keys() == {*QUILLMERE, "updated_at", "updated_by_name"}


@pytest.mark.parametrize(
    ("name", "value"),
    [
        ("name", "x" * 120),
        ("address", "x" * 500),
        ("email", "x" * 242 + "@example.com"),
        ("phone", "1" * 60),
        ("tax_label", "x" * 60),
        ("tax_rate", 0),
        ("tax_rate", 0.001),
        ("tax_rate", 8.875),
        ("tax_rate", 100),
        ("payment_terms_days", 0),
        ("payment_terms_days", 365),
        ("quote_prefix", "Offerte-26"),
        ("invoice_prefix", "INV-2026-Z"),
    ],
)
def test_each_setting_is_saved_at_its_limits(client: TestClient, name: str, value: Any) -> None:
    assert ok(client.patch(ADDRESS, json={name: value}))[name] == value
    assert values(read(client)) == {**QUILLMERE, name: value}


NAME = ("Enter a name.", {"code": "enter_name"})
EMAIL = ("Enter an email like name@company.com.", {"code": "enter_email"})
RATE = (
    "Enter a percentage from 0 to 100, with up to three decimal places, such as 8.875.",
    {"code": "enter_tax_rate"},
)
TERMS = ("Enter a whole number of days from 0 to 365.", {"code": "enter_payment_terms"})
PREFIX = ("Use only the letters A to Z, digits and hyphens, such as QT-.", {"code": "enter_prefix"})


def too_long(limit: int) -> tuple[str, dict[str, Any]]:
    return (f"Use {limit} characters or fewer.", {"code": "too_long", "limit": limit})


@pytest.mark.parametrize(
    ("name", "value", "problem"),
    [
        ("name", "   ", NAME),
        ("name", None, NAME),
        ("name", "x" * 121, too_long(120)),
        ("address", "x" * 501, too_long(500)),
        ("email", "billing@quillmere", EMAIL),
        ("email", "x" * 243 + "@example.com", EMAIL),
        ("phone", "1" * 61, too_long(60)),
        ("tax_label", "x" * 61, too_long(60)),
        ("tax_rate", 150, RATE),
        ("tax_rate", -1, RATE),
        ("tax_rate", 100.001, RATE),
        ("tax_rate", 8.8755, RATE),
        ("tax_rate", "8.875", RATE),
        ("tax_rate", "", RATE),
        ("tax_rate", True, RATE),
        ("tax_rate", float("nan"), RATE),
        ("tax_rate", float("inf"), RATE),
        ("payment_terms_days", 400, TERMS),
        ("payment_terms_days", -1, TERMS),
        ("payment_terms_days", 1.5, TERMS),
        ("payment_terms_days", "", TERMS),
        ("quote_prefix", "x" * 11, too_long(10)),
        ("quote_prefix", "QT 1", PREFIX),
        ("invoice_prefix", "FACTÚ-", PREFIX),
        ("invoice_prefix", "INV\n-", PREFIX),
    ],
)
def test_a_value_past_its_limits_is_refused_with_its_words_and_code(
    client: TestClient, name: str, value: Any, problem: tuple[str, dict[str, Any]]
) -> None:
    # Written by json.dumps, because the client itself refuses to send NaN and Infinity.
    body = json.dumps({name: value})
    response = client.patch(ADDRESS, content=body, headers={"Content-Type": "application/json"})
    assert response.status_code == 422
    words, code = problem
    assert response.json() == {"errors": {name: words}, "codes": {name: code}}
    assert values(read(client)) == QUILLMERE


def test_one_refused_value_saves_none_of_the_others(client: TestClient) -> None:
    before = read(client)
    response = client.patch(ADDRESS, json={"name": "Northwind Traders", "tax_rate": 150, "payment_terms_days": 400})
    assert response.status_code == 422
    assert response.json()["errors"].keys() == {"tax_rate", "payment_terms_days"}
    assert read(client) == before


def test_null_clears_every_setting_but_the_name(client: TestClient) -> None:
    others = {name: None for name in QUILLMERE if name != "name"}
    assert values(ok(client.patch(ADDRESS, json=others))) == {"name": "Quillmere Software", **others}
    assert values(read(client)) == {"name": "Quillmere Software", **others}


@pytest.mark.parametrize("name", ["tax_rate", "payment_terms_days"])
def test_blank_is_kept_apart_from_zero(client: TestClient, name: str) -> None:
    """Detail 30: blank isn't set, 0% is a tax of nothing, and 0 days is due at once."""
    for value in [0, None, 0]:
        ok(client.patch(ADDRESS, json={name: value}))
        found = read(client)[name]
        assert (found, found is None) == (value, value is None)


def test_rates_across_the_whole_range_come_back_exactly_as_they_went_in(client: TestClient) -> None:
    """Decision 50. Times 1,000 as floats, some of these, such as 1.001 and 16.1, are a hair off."""
    rates = [1.001, 8.2, 16.1, 99.999, *(thousandths / 1000 for thousandths in range(7, 100_000, 1_999))]
    for rate in rates:
        assert ok(client.patch(ADDRESS, json={"tax_rate": rate}))["tax_rate"] == rate


def test_the_address_keeps_its_line_breaks(client: TestClient) -> None:
    lines = "Northwind Traders\nAttn: Accounts\n\n14 Quay Street\nBoston, MA 02110"
    ok(client.patch(ADDRESS, json={"address": lines}))
    assert read(client)["address"] == lines


def test_two_people_who_change_different_settings_both_keep_their_change(client: TestClient) -> None:
    """Decision 51. Both see the same settings, because there's one set (SET-1)."""
    ok(client.patch(ADDRESS, json={"tax_label": "VAT"}, headers=DANA))
    ok(client.patch(ADDRESS, json={"payment_terms_days": 14}, headers=SAM))
    seen_by_dana = ok(client.get(ADDRESS, headers=DANA))
    assert values(seen_by_dana) == {**QUILLMERE, "tax_label": "VAT", "payment_terms_days": 14}
    assert ok(client.get(ADDRESS, headers=SAM)) == seen_by_dana


def test_a_change_sets_who_and_when_from_the_token_never_from_the_request(
    client: TestClient, fixed_clock: Clock
) -> None:
    fixed_clock.set(date(2026, 12, 16))
    body = {"phone": "+1 555-0199", "updated_by": "someone", "updated_by_name": "Someone", "updated_at": "2020-01-01"}
    changed = ok(client.patch(ADDRESS, json=body, headers=DANA))
    assert (changed["updated_by_name"], changed["updated_at"]) == ("Dana Ortiz", "2026-12-16T10:40:00Z")
    assert read(client) == changed


def test_sending_everything_unchanged_changes_no_one(client: TestClient, fixed_clock: Clock) -> None:
    """Detail 27."""
    before = read(client)
    fixed_clock.set(date(2026, 12, 16))
    assert ok(client.patch(ADDRESS, json=QUILLMERE, headers=SAM)) == before
    assert ok(client.patch(ADDRESS, json={}, headers=SAM)) == before


@pytest.mark.parametrize("row_id", [0, 2])
def test_the_table_refuses_a_second_row(row_id: int) -> None:
    """Decision 49: there's one set of settings. The migrations built this database."""
    row = {"id": row_id, "name": "Another", "updated_at": clock.now(), "updated_by": users.SAMPLE_USER_ID}
    with pytest.raises(IntegrityError, match="company_settings_one_row"), db.transaction() as conn:
        conn.execute(insert(company_settings).values(**row))


@pytest.mark.parametrize(
    ("column", "value", "check"),
    [
        ("tax_rate_thousandths", -1, "company_settings_tax_rate"),
        ("tax_rate_thousandths", 100_001, "company_settings_tax_rate"),
        ("payment_terms_days", -1, "company_settings_payment_terms"),
        ("payment_terms_days", 366, "company_settings_payment_terms"),
    ],
)
def test_the_table_refuses_a_rate_or_terms_out_of_range(column: str, value: int, check: str) -> None:
    with pytest.raises(IntegrityError, match=check), db.transaction() as conn:
        conn.execute(update(company_settings).values({column: value}))
