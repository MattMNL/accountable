from collections import Counter
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from sqlalchemy import func, select

from accountable import db, users
from accountable.company import sample
from accountable.company.tables import company_settings
from accountable.crm import meta, tables
from accountable.crm.seed import generator
from accountable.products import seed as product_seed
from accountable.products.tables import products
from accountable.seed import __main__ as command
from accountable.seed import data
from tests.conftest import TODAY, Clock

SAMPLE = users.SAMPLE_USER_ID


def seed() -> None:
    with db.transaction() as conn:
        data.empty(conn)
        data.fill(conn)


def rows(table: Any) -> list[Any]:
    with db.read() as conn:
        return list(conn.execute(select(table).order_by(table.c.id)))


def count(table: Any) -> int:
    with db.read() as conn:
        return int(conn.execute(select(func.count()).select_from(table)).scalar_one())


@pytest.fixture
def seeded() -> None:
    seed()


def test_the_exact_numbers(seeded: None) -> None:
    orgs = rows(tables.organizations)
    assert len(orgs) == 25
    assert len({o.industry for o in orgs}) == 10

    people = rows(tables.contacts)
    assert len(people) == 80
    statuses = Counter(p.status for p in people)
    assert set(statuses) == {"lead", "qualified", "customer"}
    assert 30 <= statuses["lead"] <= 50
    assert 15 <= statuses["qualified"] <= 25
    assert 15 <= statuses["customer"] <= 25
    assert any(p.organization_id is None for p in people)
    assert all(p.job_title for p in people if p.organization_id)

    deals = rows(tables.deals)
    stages = Counter(d.stage for d in deals)
    assert stages == {"new": 8, "qualified": 8, "proposal": 7, "negotiation": 7, "won": 20, "lost": 10}
    open_deals = [d for d in deals if d.stage in meta.OPEN_STAGES]
    late = [d for d in open_deals if d.close_date < TODAY]
    assert len(late) == 3
    assert all(d.close_date <= TODAY + timedelta(days=125) for d in open_deals)
    recent = TODAY - timedelta(days=29)
    assert sum(1 for d in deals if d.stage == "won" and d.close_date >= recent) == 4
    assert sum(1 for d in deals if d.stage == "lost" and d.close_date >= recent) == 2
    assert len({d.close_date.month for d in deals if d.stage == "won"}) >= 10
    assert len({d.furthest_stage for d in deals if d.stage == "lost"}) >= 3
    assert all(5_000 <= d.value <= 150_000 for d in deals)
    assert sum(1 for d in open_deals if d.probability != meta.USUAL_PROBABILITY[d.stage]) == 2


def test_the_activities_and_follow_ups(seeded: None, fixed_clock: Clock) -> None:
    acts = rows(tables.activities)
    assert len(acts) == 200
    assert {a.type for a in acts} == set(meta.ACTIVITY_TYPE_IDS)
    open_follow_ups = [a for a in acts if a.follow_up_on and not a.done]
    due = [a for a in open_follow_ups if TODAY <= a.follow_up_on <= TODAY + timedelta(days=7)]
    overdue = [a for a in open_follow_ups if a.follow_up_on < TODAY]
    assert len(due) == 6
    assert sum(1 for a in due if a.follow_up_on == TODAY) == 1
    assert len(overdue) == 3
    # Older follow-ups are done.
    assert all(a.done for a in acts if a.follow_up_on and a.follow_up_on < TODAY - timedelta(days=4))
    planned = [a for a in acts if a.occurred_at > fixed_clock.now]
    assert len(planned) == 3 and all(a.type == "meeting" for a in planned)
    assert all(a.occurred_at >= fixed_clock.now - timedelta(days=366) for a in acts)
    assert all(a.created_at <= fixed_clock.now for a in acts)


def test_each_deals_history_agrees_with_it(seeded: None) -> None:
    events = rows(tables.events)
    by_deal: dict[int, list[Any]] = {}
    for event in events:
        if event.kind == "stage_changed":
            by_deal.setdefault(event.deal_id, []).append(event)
    for deal in rows(tables.deals):
        chain = sorted(by_deal.get(deal.id, []), key=lambda e: (e.occurred_at, e.id))
        path = ["new"] + [e.to_value for e in chain]
        assert all(e.from_value == before for e, before in zip(chain, path, strict=False)), deal.id
        assert path[-1] == deal.stage
        furthest = max((s for s in path if s in meta.FUNNEL_STAGES), key=meta.stage_rank)
        assert deal.furthest_stage == furthest
        assert all(e.occurred_at >= deal.created_at for e in chain)


def test_won_deals_main_contacts_are_customers_with_status_events(seeded: None) -> None:
    people = {p.id: p for p in rows(tables.contacts)}
    to_customer = {e.contact_id for e in rows(tables.events) if e.kind == "status_changed" and e.to_value == "customer"}
    won = [d for d in rows(tables.deals) if d.stage == "won" and d.main_contact_id]
    assert won
    for deal in won:
        assert people[deal.main_contact_id].status == "customer"
        assert deal.main_contact_id in to_customer
    # No status ever goes down.
    rank = {"lead": 0, "qualified": 1, "customer": 2}
    for event in rows(tables.events):
        if event.kind == "status_changed":
            assert rank[event.to_value] > rank[event.from_value]


def test_about_a_dozen_products_two_of_them_archived(seeded: None, fixed_clock: Clock) -> None:
    sample = rows(products)
    assert len(sample) == 12
    assert [p.name for p in sample if not p.is_active] == [
        "Starter licence, one seat per month",
        "On-site server installation",
    ]
    assert {"Team licence, one seat per year", "Training day"} <= {p.name for p in sample if p.is_active}
    # From tens of dollars for a licence to thousands for a service, and some with cents.
    assert min(p.unit_price_cents for p in sample) < 10_000 and max(p.unit_price_cents for p in sample) > 100_000
    assert any(p.unit_price_cents % 100 for p in sample)
    assert all(p.description for p in sample)
    # An archived one was last changed when it was archived, and the others when they were added.
    assert all((p.updated_at > p.created_at) == (not p.is_active) for p in sample)
    assert all(p.updated_at < fixed_clock.now for p in sample)


def test_the_large_data_has_a_thousand_products(database: Path) -> None:
    with db.transaction() as conn:
        product_seed.load_sample_data(conn, size="large")
    made = rows(products)
    assert len(made) == 1_000
    assert len({p.name.lower() for p in made}) == 1_000
    assert 50 <= sum(1 for p in made if not p.is_active) <= 200


def crm_rows() -> list[list[Any]]:
    return [rows(t) for t in [tables.organizations, tables.contacts, tables.deals, tables.activities, tables.events]]


def test_the_products_leave_the_crms_sample_data_as_it_is(seeded: None) -> None:
    together = crm_rows()
    with db.transaction() as conn:
        data.empty(conn)
        generator.load_sample_data(conn)
    assert count(products) == 0
    assert crm_rows() == together


def offsets(today: date, now: datetime) -> dict[str, list[Any]]:
    return {
        "deals": [
            (d.name, d.value, d.stage, d.close_date - today, d.created_at - now, d.position) for d in rows(tables.deals)
        ],
        "activities": [
            (a.description, a.occurred_at - now, a.created_at - now, a.follow_up_on and a.follow_up_on - today, a.done)
            for a in rows(tables.activities)
        ],
        "events": [(e.kind, e.from_value, e.to_value, e.occurred_at - now) for e in rows(tables.events)],
        "contacts": [(c.first_name, c.last_name, c.email, c.status) for c in rows(tables.contacts)],
        "products": [
            (p.name, p.unit_price_cents, p.is_active, p.created_at - now, p.updated_at - now) for p in rows(products)
        ],
    }


def test_dates_move_with_today_and_the_rest_stays_the_same(fixed_clock: Clock) -> None:
    seed()
    first = offsets(fixed_clock.today, fixed_clock.now)
    fixed_clock.set(date(2027, 3, 9))
    seed()
    second = offsets(fixed_clock.today, fixed_clock.now)
    assert first == second


def test_the_command_names_the_file_and_cancels_unless_yes(
    database: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    for answer in ["no", "", "y", "yes please"]:
        monkeypatch.setattr("builtins.input", lambda _question, a=answer: a)
        assert command.main([]) == 0
        out = capsys.readouterr().out
        assert f"Database: {database.resolve()}" in out
        assert "Cancelled. Nothing was changed." in out
        assert count(tables.organizations) == 0

    questions: list[str] = []
    monkeypatch.setattr("builtins.input", lambda question: questions.append(question) or "yes")
    assert command.main([]) == 0
    assert questions == ["This replaces all your data with the sample data. Type yes to continue: "]
    assert "Sample data loaded. Refresh your browser to see it." in capsys.readouterr().out
    assert count(tables.organizations) == 25


def test_yes_skips_the_question_and_replaces_the_data(monkeypatch: pytest.MonkeyPatch) -> None:
    seed()
    with db.transaction() as conn:
        conn.execute(tables.organizations.delete().where(tables.organizations.c.id == -1))
        conn.execute(tables.activities.delete())
        conn.execute(products.delete().where(products.c.id > 3))
    monkeypatch.setattr("builtins.input", lambda _q: pytest.fail("asked a question"))
    assert command.main(["--yes"]) == 0
    assert count(tables.activities) == 200
    assert count(tables.organizations) == 25
    assert count(products) == 12


OWN_SETTINGS = {"name": "Northwind Traders", "address": None, "tax_rate_thousandths": 0, "quote_prefix": "NW-"}


def change_settings() -> None:
    dana = "11111111-2222-4333-8444-555555555555"
    with db.transaction() as conn:
        conn.execute(db.users.insert().values(id=dana, email="dana@northwind.example", name="Dana Ortiz"))
        changed = {**OWN_SETTINGS, "updated_at": datetime(2026, 12, 1), "updated_by": dana}
        conn.execute(company_settings.update().values(**changed))


def test_yes_puts_the_made_up_companys_settings_back(fixed_clock: Clock) -> None:
    change_settings()
    assert command.main(["--yes"]) == 0
    [row] = rows(company_settings)
    assert {name: getattr(row, name) for name in sample.QUILLMERE} == sample.QUILLMERE
    assert (row.updated_by, row.updated_at) == (SAMPLE, fixed_clock.now)


def test_no_leaves_the_settings_alone(monkeypatch: pytest.MonkeyPatch) -> None:
    change_settings()
    before = rows(company_settings)
    monkeypatch.setattr("builtins.input", lambda _question: "no")
    assert command.main([]) == 0
    assert rows(company_settings) == before
    assert before[0].name == "Northwind Traders"


def test_the_command_refuses_a_test_database_outside_a_temp_folder(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(Path.home() / "accountable-never.db"))
    db.reset_engine()
    assert command.main(["--yes"]) == 1
    assert "temporary folder" in capsys.readouterr().err


def test_a_new_database_gets_the_sample_data(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    from accountable.main import prepare_database

    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(tmp_path / "first-run.db"))
    db.reset_engine()
    assert prepare_database() is True
    assert count(tables.deals) == 60
    db.reset_engine()
    assert prepare_database() is False
    assert count(tables.deals) == 60


def test_the_sample_data_is_added_by_sample_data(seeded: None) -> None:
    for table in [tables.organizations, tables.contacts, tables.deals, tables.activities, products]:
        assert {(row.created_by, row.updated_by) for row in rows(table)} == {(SAMPLE, SAMPLE)}, table.name
    assert {event.created_by for event in rows(tables.events)} == {SAMPLE}


def test_the_command_keeps_to_the_local_file_in_supabase_mode(
    database: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    # As if run by hand on a computer set up for Supabase: the address can't be reached, so
    # the test fails if the command tries it.
    monkeypatch.delenv("ACCOUNTABLE_TESTING")
    monkeypatch.setattr(db, "_keep_to_local_file", False)
    for name, value in {
        "ACCOUNTABLE_MODE": "supabase",
        "DATABASE_URL": "postgresql://postgres@db.example.invalid/postgres",
        "SUPABASE_URL": "https://project.supabase.example",
        "SUPABASE_PUBLISHABLE_KEY": "publishable-for-tests",
    }.items():
        monkeypatch.setenv(name, value)
    assert command.main(["--yes"]) == 0
    assert f"Database: {database.resolve()}" in capsys.readouterr().out
    assert db.is_sqlite()
    assert count(tables.organizations) == 25
    db.reset_engine()
