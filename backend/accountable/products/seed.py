"""The sample products (DATA-4): software and services at prices that suit the sample deals, two of them
archived. The large data adds made-up ones, for the speed tests (PERF-1).

None of it is random, so it leaves the CRM's sample data, which comes from a fixed random seed, as it is.
"""

from dataclasses import dataclass
from datetime import timedelta
from itertools import islice, product
from typing import Any

from sqlalchemy import Connection, delete, insert

from accountable import clock, users, who
from accountable.products.tables import products

# How many products each size of the sample data has in all.
SIZES = {"normal": 12, "large": 1000}


@dataclass(frozen=True)
class Sample:
    name: str
    cents: int
    description: str
    # How many days ago it was added, and archived if it was.
    added: int
    archived: int | None = None


SAMPLES = [
    Sample("Team licence, one seat per month", 4_950, "The full platform for one person, paid monthly.", 380),
    Sample("Team licence, one seat per year", 49_500, "The full platform for one person, with two months free.", 380),
    Sample(
        "Enterprise licence, one seat per year",
        89_900,
        "Everything in the team licence, with single sign-on and an audit log.",
        372,
    ),
    Sample("Analytics add-on, one seat per month", 1_250, "Dashboards and scheduled reports.", 240),
    Sample("Standard support plan, per month", 14_950, "Help by email on working days, within one day.", 365),
    Sample("Premium support plan, per year", 780_000, "Help by phone at any hour, within one hour.", 365),
    Sample("Onboarding package", 450_000, "Setup, imported data and two training sessions for a new team.", 350),
    Sample("Training day", 145_000, "One day for up to 12 people, at their office or online.", 350),
    Sample("Integration workshop", 195_000, "One day with an engineer, connecting the platform to other systems.", 310),
    Sample("Data migration, per day", 128_000, "Moving records from an older system, checked with the customer.", 310),
    Sample(
        "Starter licence, one seat per month",
        1_995,
        "A smaller licence for up to five people. The team licence replaced it.",
        380,
        archived=150,
    ),
    Sample(
        "On-site server installation",
        325_000,
        "The platform on the customer's own servers. It's offered online only now.",
        375,
        archived=90,
    ),
]

# For the large data: each subject, kind and term makes one name.
SUBJECTS = [
    "Accounting",
    "Billing",
    "Booking",
    "Calendar",
    "Contracts",
    "Customer portal",
    "Delivery",
    "Documents",
    "Expenses",
    "Field service",
    "Forecasting",
    "Helpdesk",
    "Inventory",
    "Invoicing",
    "Maintenance",
    "Marketing",
    "Payroll",
    "Planning",
    "Procurement",
    "Quality control",
    "Recruitment",
    "Reporting",
    "Scheduling",
    "Security",
    "Warehouse",
]
KINDS = ["add-on", "connector", "dashboard", "licence", "module", "support plan", "template pack", "training course"]
TERMS = ["per month", "per quarter", "per year", "one seat per month", "one seat per year"]


def made_up(count: int) -> list[Sample]:
    """`count` products with names of their own, one in ten of them archived."""
    names = islice(product(SUBJECTS, KINDS, TERMS), count)
    return [
        Sample(
            f"{subject} {kind}, {term}",
            # Spread over $5.00 to $5,000.00, in steps of 50 cents.
            500 + (number * 7919) % 9_991 * 50,
            f"The {subject.lower()} {kind}, paid {term}.",
            added=30 + number % 330,
            archived=number % 30 if number % 10 == 9 else None,
        )
        for number, (subject, kind, term) in enumerate(names)
    ]


def _row(sample: Sample) -> dict[str, Any]:
    now = clock.now()
    row = {
        "name": sample.name,
        "description": sample.description,
        "unit_price_cents": sample.cents,
        "is_active": sample.archived is None,
        **who.added(users.SAMPLE_USER_ID, now - timedelta(days=sample.added)),
    }
    if sample.archived is not None:
        row |= who.changed(users.SAMPLE_USER_ID, now - timedelta(days=sample.archived))
    return row


def empty_tables(conn: Connection) -> None:
    conn.execute(delete(products))


def load_sample_data(conn: Connection, size: str = "normal") -> None:
    samples = [*SAMPLES, *made_up(SIZES[size] - len(SAMPLES))]
    conn.execute(insert(products), [_row(sample) for sample in samples])
