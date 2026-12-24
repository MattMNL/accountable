"""Request and response models.

Validators raise Invalid with one of errors.py's problems (Decision 4), and validation_errors()
turns Pydantic's errors into {field: problem}.
"""

import re
from collections.abc import Callable, Sequence
from datetime import UTC, date, datetime
from typing import Annotated, Any, Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, BeforeValidator, PlainSerializer, ValidationInfo

from accountable import errors, meta
from accountable.errors import Invalid, Problem

# A field's own problem, used when a value is missing or of the wrong type.
FIELD_PROBLEMS: dict[str, Problem] = {
    "name": errors.ENTER_NAME,
    "first_name": errors.ENTER_FIRST_NAME,
    "last_name": errors.too_long(60),
    "website": errors.ENTER_WEBSITE,
    "industry": errors.CHOOSE_FROM_LIST,
    "notes": errors.too_long(5000),
    "email": errors.ENTER_EMAIL,
    "phone": errors.too_long(60),
    "job_title": errors.too_long(120),
    "organization_id": errors.CHOOSE_ORGANIZATION,
    "main_contact_id": errors.CHOOSE_LISTED_CONTACT,
    "status": errors.CHOOSE_FROM_LIST,
    "stage": errors.CHOOSE_FROM_LIST,
    "type": errors.CHOOSE_FROM_LIST,
    "value": errors.ENTER_VALUE,
    "probability": errors.ENTER_PROBABILITY,
    "close_date": errors.ENTER_DATE,
    "follow_up_on": errors.ENTER_DATE,
    "occurred_at": errors.ENTER_DATE_AND_TIME,
    "description": errors.ENTER_DESCRIPTION,
    "done": errors.CHOOSE_DONE,
    "contact_id": errors.CHOOSE_ONE_RECORD,
    "deal_id": errors.CHOOSE_ONE_RECORD,
    "before_id": errors.CHOOSE_CARD,
    "after_id": errors.CHOOSE_CARD,
}


def problem_for(field: str | None) -> Problem:
    return FIELD_PROBLEMS.get(field or "", errors.CHECK_VALUE)


def validation_errors(found: Sequence[Any]) -> dict[str, Problem]:
    """Pydantic's errors as {field: problem}, one problem per field."""
    out: dict[str, Problem] = {}
    for err in found:
        loc = [str(part) for part in err.get("loc", ()) if part not in ("body", "query", "path")]
        field = loc[0] if loc else "form"
        if field in out:
            continue
        refused = err.get("ctx", {}).get("error")
        if field == "form":
            out[field] = errors.SEND_OBJECT
        elif isinstance(refused, Invalid):
            out[field] = refused.problem
        else:
            out[field] = problem_for(field)
    return out


# --- Validators -------------------------------------------------------------------------


def _clean(value: Any, field: str) -> str | None:
    if value is None:
        return None
    if isinstance(value, str):
        return value.strip() or None
    raise Invalid(problem_for(field))


def required_text(limit: int) -> BeforeValidator:
    def check(value: Any, info: ValidationInfo) -> str:
        field = info.field_name or ""
        text = _clean(value, field)
        if text is None:
            raise Invalid(problem_for(field))
        if len(text) > limit:
            raise Invalid(errors.too_long(limit))
        return text

    return BeforeValidator(check)


def optional_text(limit: int) -> BeforeValidator:
    def check(value: Any, info: ValidationInfo) -> str | None:
        text = _clean(value, info.field_name or "")
        if text is not None and len(text) > limit:
            raise Invalid(errors.too_long(limit))
        return text

    return BeforeValidator(check)


def _website(value: Any, info: ValidationInfo) -> str | None:
    text = _clean(value, info.field_name or "")
    if text is None:
        return None
    if not re.match(r"^https?://", text, re.IGNORECASE):
        text = "https://" + text
    host = urlsplit(text).hostname or ""
    if len(text) > 300 or re.search(r"\s", text) or not re.fullmatch(r"[^.]+(\.[^.]+)+", host):
        raise Invalid(errors.ENTER_WEBSITE)
    return text


EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$")


def _email(value: Any, info: ValidationInfo) -> str | None:
    text = _clean(value, info.field_name or "")
    if text is None:
        return None
    if len(text) > 254 or not EMAIL_PATTERN.match(text):
        raise Invalid(errors.ENTER_EMAIL)
    return text


def _to_whole(value: Any) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, float) and value.is_integer():
        return int(value)
    if isinstance(value, str) and re.fullmatch(r"\s*\d+\s*", value):
        return int(value)
    return None


def whole(low: int, high: int, *, optional: bool) -> BeforeValidator:
    def check(value: Any, info: ValidationInfo) -> int | None:
        if value is None and optional:
            return None
        number = _to_whole(value)
        if number is None or not low <= number <= high:
            raise Invalid(problem_for(info.field_name))
        return number

    return BeforeValidator(check)


def choice(values: list[str], *, optional: bool) -> BeforeValidator:
    def check(value: Any, info: ValidationInfo) -> str | None:
        if value is None or value == "":
            if optional:
                return None
            raise Invalid(problem_for(info.field_name))
        if value not in values:
            raise Invalid(errors.CHOOSE_FROM_LIST)
        return str(value)

    return BeforeValidator(check)


def _record_id(optional: bool) -> Callable[[Any, ValidationInfo], int | None]:
    def check(value: Any, info: ValidationInfo) -> int | None:
        if value is None or value == "":
            if optional:
                return None
            raise Invalid(problem_for(info.field_name))
        number = _to_whole(value)
        if number is None or number < 1:
            raise Invalid(problem_for(info.field_name))
        return number

    return check


def _date(optional: bool) -> Callable[[Any, ValidationInfo], date | None]:
    def check(value: Any, info: ValidationInfo) -> date | None:
        if value is None or value == "":
            if optional:
                return None
            raise Invalid(problem_for(info.field_name))
        if isinstance(value, date) and not isinstance(value, datetime):
            return value
        try:
            return date.fromisoformat(str(value).strip())
        except ValueError:
            raise Invalid(problem_for(info.field_name)) from None

    return check


def _datetime(value: Any, info: ValidationInfo) -> datetime:
    problem = problem_for(info.field_name)
    if isinstance(value, datetime):
        moment = value
    elif isinstance(value, str) and value.strip():
        try:
            moment = datetime.fromisoformat(value.strip())
        except ValueError:
            raise Invalid(problem) from None
    else:
        raise Invalid(problem)
    if moment.tzinfo is not None:
        moment = moment.astimezone(UTC).replace(tzinfo=None)
    return moment.replace(microsecond=0)


def _bool(value: Any, info: ValidationInfo) -> bool:
    if isinstance(value, bool):
        return value
    raise Invalid(problem_for(info.field_name))


Name = Annotated[str, required_text(120)]
FirstName = Annotated[str, required_text(60)]
Description = Annotated[str, required_text(5000)]
Text60 = Annotated[str | None, optional_text(60)]
Text120 = Annotated[str | None, optional_text(120)]
Notes = Annotated[str | None, optional_text(5000)]
Website = Annotated[str | None, BeforeValidator(_website)]
Email = Annotated[str | None, BeforeValidator(_email)]
Industry = Annotated[str | None, choice(meta.INDUSTRIES, optional=True)]
Status = Annotated[str, choice(meta.STATUS_IDS, optional=False)]
Stage = Annotated[str, choice(meta.STAGE_IDS, optional=False)]
ActivityType = Annotated[str, choice(meta.ACTIVITY_TYPE_IDS, optional=False)]
Value = Annotated[int, whole(0, 100_000_000, optional=False)]
Probability = Annotated[int | None, whole(0, 100, optional=True)]
RecordId = Annotated[int, BeforeValidator(_record_id(optional=False))]
OptionalId = Annotated[int | None, BeforeValidator(_record_id(optional=True))]
RequiredDate = Annotated[date, BeforeValidator(_date(optional=False))]
OptionalDate = Annotated[date | None, BeforeValidator(_date(optional=True))]
Moment = Annotated[datetime, BeforeValidator(_datetime)]
Flag = Annotated[bool, BeforeValidator(_bool)]

# For updates: a field that's sent is checked even when it's null, so null can't clear a
# required field.
NameUpdate = Annotated[str | None, required_text(120)]
FirstNameUpdate = Annotated[str | None, required_text(60)]
DescriptionUpdate = Annotated[str | None, required_text(5000)]
StatusUpdate = Annotated[str | None, choice(meta.STATUS_IDS, optional=False)]
StageUpdate = Annotated[str | None, choice(meta.STAGE_IDS, optional=False)]
ActivityTypeUpdate = Annotated[str | None, choice(meta.ACTIVITY_TYPE_IDS, optional=False)]
ValueUpdate = Annotated[int | None, whole(0, 100_000_000, optional=False)]
RecordIdUpdate = Annotated[int | None, BeforeValidator(_record_id(optional=False))]
DateUpdate = Annotated[date | None, BeforeValidator(_date(optional=False))]
MomentUpdate = Annotated[datetime | None, BeforeValidator(_datetime)]
FlagUpdate = Annotated[bool | None, BeforeValidator(_bool)]


# --- Requests ---------------------------------------------------------------------------
# Create models need their required fields. Update models take any subset: a field that's
# sent is checked and saved, and a field that's left out is left as it is.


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


def changes(model: BaseModel) -> dict[str, Any]:
    """The fields the request actually sent."""
    return model.model_dump(exclude_unset=True)


# --- Responses --------------------------------------------------------------------------


def _utc_text(value: datetime) -> str:
    return value.replace(tzinfo=None, microsecond=0).isoformat() + "Z"


UtcDatetime = Annotated[datetime, PlainSerializer(_utc_text, return_type=str)]


class ConfigOut(BaseModel):
    """What the sign-in screen needs to find Supabase (Decision 31)."""

    mode: Literal["supabase", "local"]
    supabase_url: str | None
    publishable_key: str | None


class Ref(BaseModel):
    kind: str
    id: int
    name: str


class OrganizationOut(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    open_value: int
    created_at: UtcDatetime
    updated_at: UtcDatetime
    created_by_name: str
    updated_by_name: str


class ContactOut(BaseModel):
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
    created_at: UtcDatetime
    updated_at: UtcDatetime
    created_by_name: str
    updated_by_name: str


class DealOut(BaseModel):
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
    created_at: UtcDatetime
    updated_at: UtcDatetime
    created_by_name: str
    updated_by_name: str


class OrganizationDetail(OrganizationOut):
    contacts: list[ContactOut]
    deals: list[DealOut]


class ContactDetail(ContactOut):
    deals: list[DealOut]


class ActivityOut(BaseModel):
    id: int
    type: str
    contact_id: int | None
    deal_id: int | None
    description: str
    occurred_at: UtcDatetime
    follow_up_on: date | None
    done: bool
    is_overdue: bool
    created_at: UtcDatetime
    updated_at: UtcDatetime
    created_by_name: str
    updated_by_name: str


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
