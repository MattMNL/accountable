"""Reading, listing, adding and editing deals (DEAL-1 to DEAL-5), with the main contact rule
(BR-4) and probabilities set by hand (BR-2). Stage changes go through rules.change_stage.
"""

from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy import Connection, insert, select, update

from accountable import clock, meta, rules, users
from accountable.changes import differing
from accountable.contacts import full_name
from accountable.db import contacts, deals, organizations
from accountable.errors import FieldErrors, NotFound
from accountable.schemas import FIXED_PROBABILITY_MESSAGE

NEW_DEAL_CLOSES_IN = timedelta(days=30)
CHOOSE_ORGANIZATION = "Choose an organization."

main_contact = contacts.alias("main_contact")


def deal_query() -> Any:
    """Deals with their organization's and main contact's names, and who added and last changed
    each one (WHO-1).
    """
    query = (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            main_contact.c.first_name.label("main_contact_first_name"),
            main_contact.c.last_name.label("main_contact_last_name"),
        )
        .join(organizations, organizations.c.id == deals.c.organization_id)
        .outerjoin(main_contact, main_contact.c.id == deals.c.main_contact_id)
    )
    return users.with_names(query, deals)


def shape_deal(row: Any, today: date) -> dict[str, Any]:
    item = dict(row._mapping)
    first = item.pop("main_contact_first_name")
    last = item.pop("main_contact_last_name")
    item["main_contact_name"] = full_name(first, last) if first else None
    item["is_late"] = rules.is_late(item["stage"], item["close_date"], today)
    item["probability_by_hand"] = item["probability"] != meta.USUAL_PROBABILITY[item["stage"]]
    return item


def list_deals(
    conn: Connection,
    *,
    organization_id: int | None = None,
    main_contact_id: int | None = None,
) -> list[dict[str, Any]]:
    query = deal_query()
    if organization_id is not None:
        query = query.where(deals.c.organization_id == organization_id)
    if main_contact_id is not None:
        query = query.where(deals.c.main_contact_id == main_contact_id)
    today = clock.today()
    rows = conn.execute(query.order_by(deals.c.close_date, deals.c.id))
    return [shape_deal(row, today) for row in rows]


def get_deal(conn: Connection, deal_id: int) -> dict[str, Any]:
    row = conn.execute(deal_query().where(deals.c.id == deal_id)).first()
    if row is None:
        raise NotFound("Deal")
    return shape_deal(row, clock.today())


def column(conn: Connection, stage: str) -> list[dict[str, Any]]:
    today = clock.today()
    rows = conn.execute(deal_query().where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id))
    return [shape_deal(row, today) for row in rows]


def _organization_name(conn: Connection, organization_id: int) -> str:
    name = conn.execute(select(organizations.c.name).where(organizations.c.id == organization_id)).scalar()
    if name is None:
        raise FieldErrors({"organization_id": CHOOSE_ORGANIZATION})
    return str(name)


def _is_at(conn: Connection, contact_id: int, organization_id: int) -> bool:
    found = conn.execute(select(contacts.c.organization_id).where(contacts.c.id == contact_id)).first()
    return found is not None and found.organization_id == organization_id


def _check_main_contact(conn: Connection, contact_id: int, organization_id: int, organization: str) -> None:
    """BR-4: the main contact must be one of the organization's contacts."""
    if not _is_at(conn, contact_id, organization_id):
        raise FieldErrors({"main_contact_id": f"Choose a contact at {organization}."})


def _check_probability(stage: str, probability: int | None) -> None:
    """BR-2: Won and Lost have a fixed probability."""
    if probability is not None and stage in meta.CLOSED_STAGES and probability != meta.USUAL_PROBABILITY[stage]:
        raise FieldErrors({"probability": FIXED_PROBABILITY_MESSAGE})


def create_deal(
    conn: Connection, data: dict[str, Any], *, by: str, at: datetime | None = None, place: bool = True
) -> int:
    """A new deal starts at New, or the stage it's added in, closing in 30 days, at the top
    of its column (PIPE-5, detail 7). One added as Won or Lost closes today. `by` is the user
    who adds it.
    """
    organization_id = data["organization_id"]
    organization = _organization_name(conn, organization_id)
    contact_id = data.get("main_contact_id")
    if contact_id is not None:
        _check_main_contact(conn, contact_id, organization_id, organization)
    stage = data.get("stage") or "new"
    _check_probability(stage, data.get("probability"))
    probability = data.get("probability")
    moment = at or clock.now()
    today = moment.date() if at is not None else clock.today()
    default_close = today if stage in meta.CLOSED_STAGES else today + NEW_DEAL_CLOSES_IN
    new_id = conn.execute(
        insert(deals)
        .values(
            name=data["name"],
            organization_id=organization_id,
            main_contact_id=contact_id,
            stage=stage,
            value=data["value"],
            probability=meta.USUAL_PROBABILITY[stage] if probability is None else probability,
            close_date=data.get("close_date") or default_close,
            position=0,
            furthest_stage=stage if stage in meta.FUNNEL_STAGES else "new",
            created_at=moment,
            updated_at=moment,
            created_by=by,
            updated_by=by,
        )
        .returning(deals.c.id)
    ).scalar_one()
    deal_id = int(new_id)
    if stage == "won" and contact_id is not None:
        rules.change_status(conn, contact_id, "customer", by=by, at=moment)
    if place:
        rules.place_card(conn, deal_id, stage)
    return deal_id


def _main_contact_change(
    conn: Connection, deal: Any, changes: dict[str, Any], organization_id: int, organization: str
) -> dict[str, Any]:
    """Decision 5: the main contact is checked only when the save changes it or the
    organization. A new organization without a main contact sent clears one who isn't there.
    """
    organization_changed = organization_id != deal.organization_id
    if "main_contact_id" in changes:
        contact_id = changes["main_contact_id"]
        if contact_id is not None and (contact_id != deal.main_contact_id or organization_changed):
            _check_main_contact(conn, contact_id, organization_id, organization)
        return {"main_contact_id": contact_id}
    if (
        organization_changed
        and deal.main_contact_id is not None
        and not _is_at(conn, deal.main_contact_id, organization_id)
    ):
        return {"main_contact_id": None}
    return {}


def update_deal(conn: Connection, deal_id: int, changes: dict[str, Any], *, by: str) -> None:
    deal = conn.execute(select(deals).where(deals.c.id == deal_id)).first()
    if deal is None:
        raise NotFound("Deal")
    organization_id = changes.get("organization_id") or deal.organization_id
    organization = _organization_name(conn, organization_id)
    stage = changes.get("stage") or deal.stage
    _check_probability(stage, changes.get("probability"))

    values: dict[str, Any] = {key: changes[key] for key in ("name", "value") if key in changes}
    values["organization_id"] = organization_id
    values.update(_main_contact_change(conn, deal, changes, organization_id, organization))
    close_date = changes.get("close_date")
    close_date_changed = close_date is not None and close_date != deal.close_date
    if close_date_changed:
        values["close_date"] = close_date
    values = differing(deal._mapping, values)
    stamp = {"updated_at": clock.now(), "updated_by": by}
    if values:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**values, **stamp))

    if stage != deal.stage:
        rules.change_stage(conn, deal_id, stage, by=by)
        # A close date changed in the same save is kept over the one the stage change set.
        if close_date_changed:
            conn.execute(update(deals).where(deals.c.id == deal_id).values(close_date=close_date))
    if "probability" in changes and stage in meta.OPEN_STAGES:
        # Null puts back the stage's usual probability.
        probability = changes["probability"]
        if probability is None:
            probability = meta.USUAL_PROBABILITY[stage]
        current = deal.probability if stage == deal.stage else meta.USUAL_PROBABILITY[stage]
        if probability != current:
            conn.execute(update(deals).where(deals.c.id == deal_id).values(probability=probability, **stamp))


def move_deal(
    conn: Connection, deal_id: int, stage: str, *, before_id: int | None, after_id: int | None, by: str
) -> None:
    rules.change_stage(conn, deal_id, stage, before_id=before_id, after_id=after_id, by=by)
