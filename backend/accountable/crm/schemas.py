"""The CRM's request and response models, with the types and the problems of its own fields. The
checks they're built from are in accountable/schemas.py, for every area.
"""

from datetime import date
from typing import Annotated

from pydantic import BaseModel

from accountable.crm import errors, meta
from accountable.errors import CHOOSE_FROM_LIST, ENTER_DATE, ENTER_DATE_AND_TIME, too_long
from accountable.products.schemas import ProductHit
from accountable.schemas import (
    DateUpdate,
    Description,
    DescriptionUpdate,
    Email,
    Flag,
    FlagUpdate,
    Moment,
    MomentUpdate,
    Name,
    NameUpdate,
    Notes,
    OptionalDate,
    OptionalId,
    RecordId,
    RecordIdUpdate,
    Ref,
    Stamped,
    Text60,
    Text120,
    UtcDatetime,
    Website,
    add_field_problems,
    choice,
    required_text,
    whole,
)

add_field_problems(
    {
        "first_name": errors.ENTER_FIRST_NAME,
        "last_name": too_long(60),
        "industry": CHOOSE_FROM_LIST,
        "job_title": too_long(120),
        "organization_id": errors.CHOOSE_ORGANIZATION,
        "main_contact_id": errors.CHOOSE_LISTED_CONTACT,
        "status": CHOOSE_FROM_LIST,
        "stage": CHOOSE_FROM_LIST,
        "type": CHOOSE_FROM_LIST,
        "value": errors.ENTER_VALUE,
        "probability": errors.ENTER_PROBABILITY,
        "close_date": ENTER_DATE,
        "follow_up_on": ENTER_DATE,
        "occurred_at": ENTER_DATE_AND_TIME,
        "done": errors.CHOOSE_DONE,
        "contact_id": errors.CHOOSE_ONE_RECORD,
        "deal_id": errors.CHOOSE_ONE_RECORD,
        "before_id": errors.CHOOSE_CARD,
        "after_id": errors.CHOOSE_CARD,
    }
)

FirstName = Annotated[str, required_text(60)]
Industry = Annotated[str | None, choice(meta.INDUSTRIES, optional=True)]
Status = Annotated[str, choice(meta.STATUS_IDS, optional=False)]
Stage = Annotated[str, choice(meta.STAGE_IDS, optional=False)]
ActivityType = Annotated[str, choice(meta.ACTIVITY_TYPE_IDS, optional=False)]
Value = Annotated[int, whole(0, 100_000_000, optional=False)]
Probability = Annotated[int | None, whole(0, 100, optional=True)]

# For updates, as in accountable/schemas.py.
FirstNameUpdate = Annotated[str | None, required_text(60)]
StatusUpdate = Annotated[str | None, choice(meta.STATUS_IDS, optional=False)]
StageUpdate = Annotated[str | None, choice(meta.STAGE_IDS, optional=False)]
ActivityTypeUpdate = Annotated[str | None, choice(meta.ACTIVITY_TYPE_IDS, optional=False)]
ValueUpdate = Annotated[int | None, whole(0, 100_000_000, optional=False)]


# --- Requests ---------------------------------------------------------------------------


class OrganizationCreate(BaseModel):
    name: Name
    website: Website = None
    industry: Industry = None
    notes: Notes = None


class OrganizationUpdate(BaseModel):
    name: NameUpdate = None
    website: Website = None
    industry: Industry = None
    notes: Notes = None


class ContactCreate(BaseModel):
    first_name: FirstName
    last_name: Text60 = None
    email: Email = None
    phone: Text60 = None
    job_title: Text120 = None
    organization_id: OptionalId = None
    status: Status = "lead"


class ContactUpdate(BaseModel):
    first_name: FirstNameUpdate = None
    last_name: Text60 = None
    email: Email = None
    phone: Text60 = None
    job_title: Text120 = None
    organization_id: OptionalId = None
    status: StatusUpdate = None


class DealCreate(BaseModel):
    name: Name
    organization_id: RecordId
    main_contact_id: OptionalId = None
    stage: Stage = "new"
    value: Value
    probability: Probability = None
    close_date: OptionalDate = None


class DealUpdate(BaseModel):
    name: NameUpdate = None
    organization_id: RecordIdUpdate = None
    main_contact_id: OptionalId = None
    stage: StageUpdate = None
    value: ValueUpdate = None
    probability: Probability = None
    close_date: DateUpdate = None


class DealMove(BaseModel):
    stage: Stage
    before_id: OptionalId = None
    after_id: OptionalId = None


class ActivityCreate(BaseModel):
    type: ActivityType
    contact_id: OptionalId = None
    deal_id: OptionalId = None
    description: Description
    occurred_at: Moment
    follow_up_on: OptionalDate = None
    done: Flag = False


class ActivityUpdate(BaseModel):
    type: ActivityTypeUpdate = None
    description: DescriptionUpdate = None
    occurred_at: MomentUpdate = None
    follow_up_on: OptionalDate = None
    done: FlagUpdate = None


# --- Responses --------------------------------------------------------------------------


class OrganizationOut(Stamped):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    open_value: int


class ContactOut(Stamped):
    id: int
    first_name: str
    last_name: str | None
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: str


class DealOut(Stamped):
    id: int
    name: str
    organization_id: int
    organization_name: str
    main_contact_id: int | None
    main_contact_name: str | None
    stage: str
    value: int
    probability: int
    probability_by_hand: bool
    close_date: date
    position: int
    furthest_stage: str
    is_late: bool


class OrganizationDetail(OrganizationOut):
    contacts: list[ContactOut]
    deals: list[DealOut]


class ContactDetail(ContactOut):
    deals: list[DealOut]


class ActivityOut(Stamped):
    id: int
    type: str
    contact_id: int | None
    deal_id: int | None
    description: str
    occurred_at: UtcDatetime
    follow_up_on: date | None
    done: bool
    is_overdue: bool


class TimelineEntry(BaseModel):
    key: str
    kind: str
    id: int
    type: str | None
    description: str | None
    from_value: str | None
    to_value: str | None
    occurred_at: UtcDatetime
    recorded_at: UtcDatetime
    follow_up_on: date | None
    done: bool
    is_overdue: bool
    is_upcoming: bool
    editable: bool
    # Who logged the activity, or made the stage or status change (WHO-2).
    by_name: str
    record: Ref
    organization: Ref | None


class TimelinePage(BaseModel):
    entries: list[TimelineEntry]
    next_before: str | None


class MoveResult(BaseModel):
    deal: DealOut
    column: list[DealOut]


class OrganizationImpact(BaseModel):
    deals: int
    activities: int
    contacts: int


class ContactImpact(BaseModel):
    activities: int
    deals: int


class DealImpact(BaseModel):
    activities: int


class SearchHit(Ref):
    detail: str | None


class SearchResults(BaseModel):
    organizations: list[SearchHit]
    contacts: list[SearchHit]
    deals: list[SearchHit]
    products: list[ProductHit]


class Totals(BaseModel):
    count: int
    value: int
    expected: int


class PipelineColumn(Totals):
    stage: str
    deals: list[DealOut]


class Pipeline(BaseModel):
    columns: list[PipelineColumn]
    totals: Totals


class Figures(BaseModel):
    open_value: int
    open_count: int
    expected: int
    won_this_month_value: int
    won_this_month_count: int
    won_last_month_value: int
    won_last_month_count: int
    follow_ups_overdue: int
    follow_ups_due: int


class Month(BaseModel):
    month: str
    value: int
    count: int


class StageTotals(Totals):
    stage: str


class FunnelStep(BaseModel):
    stage: str
    count: int
    value: int
    carried: int | None


class FollowUp(BaseModel):
    id: int
    type: str
    description: str
    follow_up_on: date
    done: bool
    is_overdue: bool
    record: Ref
    organization: Ref | None


class Dashboard(BaseModel):
    today: date
    figures: Figures
    months: list[Month]
    stages: list[StageTotals]
    funnel: list[FunnelStep]
    follow_ups: list[FollowUp]
    recent: list[TimelineEntry]
    late_count: int
