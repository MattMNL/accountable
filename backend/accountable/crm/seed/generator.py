"""Builds the sample data (spec, "Sample data design") through the record modules and rules.

- A fixed random seed, so the data is the same each time apart from its dates.
- Every date is set relative to today, so "due this week", "late" and "the last 30 days" are
  true whenever it's loaded.
- Each deal's history is replayed through rules.change_stage at back-dated times, so stage
  events, furthest stages and customers agree with it. Positions are set once at the end.
- All of it is added by the "Sample data" user (WHO-2).
"""

import random
import re
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta

from sqlalchemy import Connection, delete, select, update

from accountable import clock, users
from accountable.crm import meta, rules
from accountable.crm.activities import create_many
from accountable.crm.contacts import create_contact
from accountable.crm.deals import create_deal, update_deal
from accountable.crm.organizations import create_organization
from accountable.crm.seed import words
from accountable.crm.tables import activities, contacts, deals, events, organizations

SEED = 2026
BY = users.SAMPLE_USER_ID


@dataclass(frozen=True)
class Size:
    organizations: int
    contacts: int
    without_organization: int
    open_by_stage: dict[str, int]
    late: int
    won: int
    lost: int
    won_recent: int
    lost_recent: int
    activities: int
    due_soon: list[int]
    overdue: list[int]
    planned_meetings: int
    later_follow_ups: int
    done_follow_ups: int
    hand_probabilities: int


NORMAL = Size(
    organizations=25,
    contacts=80,
    without_organization=4,
    open_by_stage={"new": 8, "qualified": 8, "proposal": 7, "negotiation": 7},
    late=3,
    won=20,
    lost=10,
    won_recent=4,
    lost_recent=2,
    activities=200,
    due_soon=[0, 1, 2, 3, 5, 7],
    overdue=[1, 3, 4],
    planned_meetings=3,
    later_follow_ups=4,
    done_follow_ups=30,
    hand_probabilities=2,
)

LARGE = Size(
    organizations=1000,
    contacts=3000,
    without_organization=60,
    open_by_stage={"new": 100, "qualified": 100, "proposal": 100, "negotiation": 100},
    late=20,
    won=1100,
    lost=500,
    won_recent=100,
    lost_recent=50,
    activities=10_000,
    due_soon=[0, 1, 2, 3, 4, 5, 6, 7] * 4,
    overdue=[1, 2, 3, 4, 5, 6, 8, 10] * 2,
    planned_meetings=10,
    later_follow_ups=40,
    done_follow_ups=1500,
    hand_probabilities=20,
)

SIZES = {"normal": NORMAL, "large": LARGE}


@dataclass
class Org:
    id: int
    name: str
    domain: str
    created: datetime
    people: list["Person"] = field(default_factory=list)


@dataclass
class Person:
    id: int
    first_name: str
    org: Org | None
    created: datetime


@dataclass
class Deal:
    id: int
    name: str
    org: Org
    main_contact: Person | None
    stage: str
    created: datetime
    closed: datetime | None


def empty_tables(conn: Connection) -> None:
    for table in [activities, events, deals, contacts, organizations]:
        conn.execute(delete(table))


def load_sample_data(conn: Connection, size: str = "normal") -> None:
    users.ensure_sample_user(conn)
    Generator(conn, SIZES[size]).run()


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", text.lower().replace("&", "and"))


def in_sentence(deal_name: str) -> str:
    """A deal's name as it reads inside a sentence: "the annual platform subscription"."""
    return deal_name if deal_name[:2].isupper() else deal_name[0].lower() + deal_name[1:]


class Generator:
    def __init__(self, conn: Connection, size: Size) -> None:
        self.conn = conn
        self.size = size
        self.rng = random.Random(SEED)
        self.today: date = clock.today()
        self.now: datetime = clock.now()
        self.orgs: list[Org] = []
        self.people: list[Person] = []
        self.deals: list[Deal] = []
        self.logged: list[dict[str, object]] = []

    def run(self) -> None:
        self.add_organizations()
        self.add_contacts()
        qualified = self.qualify_early()
        self.add_closed_deals()
        self.add_open_deals()
        self.set_probabilities_by_hand()
        self.add_customers(qualified)
        self.add_activities()
        self.set_positions()

    # --- Helpers ------------------------------------------------------------------------

    def days_ago(self, days: float) -> datetime:
        return self.now - timedelta(days=days)

    def between(self, start: datetime, end: datetime) -> datetime:
        if end <= start:
            return start
        return start + (end - start) * self.rng.random()

    def money(self) -> int:
        """A deal's value: $5,000 to $150,000, most of them under $60,000."""
        low, high = self.rng.choice([(5_000, 20_000)] * 3 + [(20_000, 60_000)] * 3 + [(60_000, 150_000)])
        return self.rng.randrange(low, high + 1, 500)

    # --- Organizations and contacts ------------------------------------------------------

    def organization_names(self) -> list[tuple[str, str]]:
        names = list(words.ORGANIZATIONS[: self.size.organizations])
        used = {name for name, _ in names}
        industries = list(words.NAME_ENDS)
        while len(names) < self.size.organizations:
            industry = self.rng.choice(industries)
            name = f"{self.rng.choice(words.NAME_STARTS)} {self.rng.choice(words.NAME_ENDS[industry])}"
            number = 2
            candidate = name
            while candidate in used:
                candidate = f"{name} {number}"
                number += 1
            used.add(candidate)
            names.append((candidate, industry))
        return names

    def add_organizations(self) -> None:
        for name, industry in self.organization_names():
            created = self.days_ago(self.rng.uniform(530, 700))
            notes = self.rng.choice(words.ORGANIZATION_NOTES) if self.rng.random() < 0.3 else None
            domain = f"{slug(name)}.example"
            data = {"name": name, "website": f"https://www.{domain}", "industry": industry, "notes": notes}
            org_id = create_organization(self.conn, data, by=BY, at=created)
            self.orgs.append(Org(org_id, name, domain, created))

    def add_contacts(self) -> None:
        attached = self.size.contacts - self.size.without_organization
        homes: list[Org | None] = list(self.orgs)
        homes += [self.rng.choice(self.orgs) for _ in range(attached - len(self.orgs))]
        self.rng.shuffle(homes)
        homes += [None] * self.size.without_organization
        names: set[tuple[str, str]] = set()
        emails: set[str] = set()
        for org in homes:
            first, last = self.rng.choice(words.FIRST_NAMES), self.rng.choice(words.LAST_NAMES)
            while (first, last) in names and len(names) < len(words.FIRST_NAMES) * len(words.LAST_NAMES):
                first, last = self.rng.choice(words.FIRST_NAMES), self.rng.choice(words.LAST_NAMES)
            names.add((first, last))
            email = self.email(first, last, org, emails)
            created = (org.created if org else self.days_ago(600)) + timedelta(days=self.rng.uniform(10, 50))
            data = {
                "first_name": first,
                "last_name": last,
                "email": email,
                "phone": f"+1 555-01{self.rng.randrange(100):02d}" if self.rng.random() < 0.75 else None,
                "job_title": self.rng.choice(words.JOB_TITLES) if org or self.rng.random() < 0.5 else None,
                "organization_id": org.id if org else None,
            }
            person = Person(create_contact(self.conn, data, by=BY, at=created), first, org, created)
            self.people.append(person)
            if org:
                org.people.append(person)

    def email(self, first: str, last: str, org: Org | None, used: set[str]) -> str | None:
        if org is None and self.rng.random() < 0.5:
            return None
        domain = org.domain if org else "mail.example"
        base = f"{slug(first)}.{slug(last)}"
        email, number = f"{base}@{domain}", 2
        while email in used:
            email, number = f"{base}{number}@{domain}", number + 1
        used.add(email)
        return email

    def qualify_early(self) -> list[Person]:
        """Some contacts become qualified soon after they're added, before any deal is won."""
        with_org = [p for p in self.people if p.org]
        count = min(len(with_org), round(self.size.contacts * 0.35))
        chosen = self.rng.sample(with_org, count)
        for person in chosen:
            moment = person.created + timedelta(days=self.rng.uniform(5, 20))
            rules.change_status(self.conn, person.id, "qualified", by=BY, at=moment)
        return chosen

    def add_customers(self, qualified: list[Person]) -> None:
        """Main contacts of won deals are customers already. Add others until about a quarter
        of contacts are customers, qualified ones first.
        """
        status = {row.id: row.status for row in self.conn.execute(select(contacts.c.id, contacts.c.status))}
        missing = round(self.size.contacts * 0.25) - sum(1 for s in status.values() if s == "customer")
        candidates = [p for p in qualified if status[p.id] != "customer"]
        candidates += [p for p in self.people if p.org and status[p.id] == "lead"]
        for person in candidates[: max(0, missing)]:
            rules.change_status(self.conn, person.id, "customer", by=BY, at=self.days_ago(self.rng.uniform(15, 300)))

    # --- Deals --------------------------------------------------------------------------

    def main_contact(self, org: Org) -> Person | None:
        if not org.people or self.rng.random() < 0.15:
            return None
        return self.rng.choice(org.people)

    def new_deal(self, org: Org, created: datetime, close_date: date) -> tuple[int, str, Person | None]:
        name = self.rng.choice(words.DEAL_NAMES)
        person = self.main_contact(org)
        data = {
            "name": name,
            "organization_id": org.id,
            "main_contact_id": person.id if person else None,
            "stage": "new",
            "value": self.money(),
            "close_date": close_date,
        }
        return create_deal(self.conn, data, by=BY, at=created, place=False), name, person

    def replay(self, deal_id: int, path: list[str], start: datetime, end: datetime) -> None:
        """Moves the deal along its path, the last move at `end`."""
        step = (end - start) / max(1, len(path))
        for index, stage in enumerate(path, 1):
            moment = start + step * index
            if index < len(path):
                moment -= step * self.rng.uniform(0, 0.4)
            rules.change_stage(self.conn, deal_id, stage, by=BY, at=moment, place=False)

    def spread(self, total: int, recent: int) -> list[int]:
        """Days ago for closed deals: `recent` of them in the last 30 days, the rest spread
        over the 11 months before, inside the dashboard's 12 months.
        """
        if recent <= 30:
            offsets = sorted(self.rng.sample(range(30), recent))
        else:
            offsets = sorted(self.rng.randrange(30) for _ in range(recent))
        rest = total - recent
        offsets += [30 + int((i + self.rng.random()) * 300 / rest) for i in range(rest)]
        return offsets

    def won_path(self) -> list[str]:
        paths = [["qualified", "proposal", "negotiation", "won"]] * 3
        paths += [["qualified", "proposal", "won"], ["proposal", "negotiation", "won"]]
        return list(self.rng.choice(paths))

    def add_closed_deals(self) -> None:
        for offset in self.spread(self.size.won, self.size.won_recent):
            self.closed_deal(offset, self.won_path())
        reached = meta.OPEN_STAGES
        for index, offset in enumerate(self.spread(self.size.lost, self.size.lost_recent)):
            furthest = reached[index % len(reached)]
            self.closed_deal(offset, reached[1 : reached.index(furthest) + 1] + ["lost"])

    def closed_deal(self, offset: int, path: list[str]) -> None:
        org = self.rng.choice(self.orgs)
        closed_on = self.today - timedelta(days=offset)
        closed = min(self.days_ago(offset) - timedelta(hours=self.rng.uniform(1, 8)), self.now)
        created = closed - timedelta(days=self.rng.uniform(25, 110))
        expected = closed_on + timedelta(days=self.rng.randint(-10, 20))
        deal_id, name, person = self.new_deal(org, created, expected)
        self.replay(deal_id, path, created, closed)
        # The close date is the day it closed, in local time.
        self.conn.execute(update(deals).where(deals.c.id == deal_id).values(close_date=closed_on))
        self.deals.append(Deal(deal_id, name, org, person, path[-1], created, closed))

    def add_open_deals(self) -> None:
        stages = [stage for stage, count in self.size.open_by_stage.items() for _ in range(count)]
        late = set(self.rng.sample(range(len(stages)), self.size.late))
        on_time = len(stages) - len(late)
        ahead = [5 + int((i + self.rng.random()) * 115 / on_time) for i in range(on_time)]
        self.rng.shuffle(ahead)
        lively = 0
        for index, stage in enumerate(stages):
            org = self.rng.choice(self.orgs)
            if index in late:
                created = self.days_ago(self.rng.uniform(40, 150))
                close_date = self.today - timedelta(days=self.rng.randint(1, 20))
            else:
                created = self.days_ago(self.rng.uniform(10, 150))
                close_date = self.today + timedelta(days=ahead.pop())
            deal_id, name, person = self.new_deal(org, created, close_date)
            path = meta.OPEN_STAGES[1 : meta.OPEN_STAGES.index(stage) + 1]
            if path:
                # A couple of deals moved in the last day, so recent activity looks current.
                recent = lively < 2 and stage in ("proposal", "negotiation")
                lively += recent
                last = (
                    self.now - timedelta(hours=self.rng.uniform(1, 20))
                    if recent
                    else self.between(created + (self.now - created) * 0.3, self.now - timedelta(days=1))
                )
                self.replay(deal_id, path, created, last)
            self.deals.append(Deal(deal_id, name, org, person, stage, created, None))

    def set_probabilities_by_hand(self) -> None:
        candidates = [d for d in self.deals if d.stage in ("qualified", "proposal", "negotiation")]
        for deal in self.rng.sample(candidates, min(len(candidates), self.size.hand_probabilities)):
            usual = meta.USUAL_PROBABILITY[deal.stage]
            update_deal(self.conn, deal.id, {"probability": usual + self.rng.choice([-15, -10, 10, 15])}, by=BY)

    def set_positions(self) -> None:
        """Each column ordered by close date, set once at the end."""
        for stage in meta.STAGE_IDS:
            ids = self.conn.execute(
                select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.close_date, deals.c.id)
            ).scalars()
            rules.renumber(self.conn, list(ids))

    # --- Activities ---------------------------------------------------------------------

    def add_activities(self) -> None:
        size = self.size
        for offset in size.due_soon:
            self.follow_up(self.today + timedelta(days=offset), self.days_ago(self.rng.uniform(1, 12)))
        for offset in size.overdue:
            self.follow_up(self.today - timedelta(days=offset), self.days_ago(offset + self.rng.uniform(2, 14)))
        for _ in range(size.later_follow_ups):
            self.follow_up(
                self.today + timedelta(days=self.rng.randint(10, 40)), self.days_ago(self.rng.uniform(1, 20))
            )
        for _ in range(size.planned_meetings):
            self.planned_meeting()
        for _ in range(size.done_follow_ups):
            self.done_follow_up()
        planned = len(size.due_soon) + len(size.overdue) + size.later_follow_ups
        planned += size.planned_meetings + size.done_follow_ups
        for index in range(size.activities - planned):
            # The first few happened in the last two days, and they cover all four types.
            recent = index < 8
            kind = meta.ACTIVITY_TYPE_IDS[index] if index < 4 else None
            self.past_activity(kind, recent)
        create_many(self.conn, self.logged, by=BY)

    def pick_type(self) -> str:
        return self.rng.choices(meta.ACTIVITY_TYPE_IDS, weights=[25, 30, 30, 15])[0]

    def current_record(self) -> tuple[Deal | None, Person | None]:
        """A record for something still to do: an open deal, or a contact at an organization."""
        if self.rng.random() < 0.6:
            return self.rng.choice([d for d in self.deals if d.closed is None]), None
        return None, self.rng.choice([p for p in self.people if p.org])

    def any_record(self) -> tuple[Deal | None, Person | None]:
        if self.rng.random() < 0.6:
            return self.rng.choice(self.deals), None
        return None, self.rng.choice(self.people)

    def describe(self, kind: str, deal: Deal | None, person: Person | None, follow_up: bool) -> str:
        org = deal.org if deal else person.org if person else None
        if deal:
            someone = deal.main_contact or (self.rng.choice(org.people) if org and org.people else None)
            first = someone.first_name if someone else "the team"
            deal_name = deal.name
        else:
            assert person is not None
            first = person.first_name
            deal_name = self.rng.choice(words.DEAL_NAMES)
        templates = (words.FOLLOW_UP_DESCRIPTIONS if follow_up else words.DESCRIPTIONS)[kind]
        text = self.rng.choice(templates).format(
            first=first, deal=in_sentence(deal_name), org=org.name if org else "their company"
        )
        return text[0].upper() + text[1:]

    def log(
        self,
        kind: str,
        deal: Deal | None,
        person: Person | None,
        occurred: datetime,
        *,
        follow_up_on: date | None = None,
        done: bool = False,
        logged: datetime | None = None,
    ) -> None:
        description = self.describe(kind, deal, person, follow_up_on is not None)
        data: dict[str, object] = {
            "type": kind,
            "contact_id": person.id if person else None,
            "deal_id": deal.id if deal else None,
            "description": description,
            "occurred_at": occurred,
            "follow_up_on": follow_up_on,
            "done": done,
        }
        data["created_at"] = logged or min(occurred + timedelta(minutes=self.rng.uniform(5, 90)), self.now)
        self.logged.append(data)

    def earliest(self, deal: Deal | None, person: Person | None) -> datetime:
        created = deal.created if deal else person.created if person else self.now
        return max(created, self.days_ago(365))

    def follow_up(self, due: date, occurred: datetime) -> None:
        deal, person = self.current_record()
        occurred = min(max(occurred, self.earliest(deal, person)), self.now - timedelta(hours=1))
        self.log(self.pick_type(), deal, person, occurred, follow_up_on=due)

    def planned_meeting(self) -> None:
        deal, person = self.current_record()
        occurred = self.now + timedelta(days=self.rng.uniform(1.5, 10))
        logged = max(self.days_ago(self.rng.uniform(0.5, 4)), self.earliest(deal, person))
        self.log("meeting", deal, person, occurred, logged=logged)

    def done_follow_up(self) -> None:
        deal, person = self.any_record()
        latest = min(deal.closed or self.now, self.now) if deal else self.now
        occurred = self.between(self.earliest(deal, person), min(latest, self.days_ago(15)))
        due = min(occurred.date() + timedelta(days=self.rng.randint(2, 10)), self.today - timedelta(days=5))
        self.log(self.pick_type(), deal, person, occurred, follow_up_on=due, done=True)

    def past_activity(self, kind: str | None, recent: bool) -> None:
        if recent:
            deal, person = self.current_record()
            occurred = self.now - timedelta(hours=self.rng.uniform(0.3, 40))
        else:
            deal, person = self.any_record()
            latest = (deal.closed or self.now) if deal else self.now
            occurred = self.between(self.earliest(deal, person), latest)
        self.log(kind or self.pick_type(), deal, person, occurred)
