"""What every area's requests and responses are built from: the checks on what's sent, the types of
the fields most records have, and who added and last changed a record.

Validators raise Invalid with one of errors.py's problems (Decision 4), and validation_errors()
turns Pydantic's errors into {field: problem}. Each area has its own models, in its own schemas.py.
"""

import re
from collections.abc import Callable, Mapping, Sequence
from datetime import UTC, date, datetime
from typing import Annotated, Any, Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, BeforeValidator, PlainSerializer, ValidationInfo

from accountable import errors
from accountable.errors import Invalid, Problem

# A field's own problem, used when a value is missing or of the wrong type. These are the fields any
# area's records may have.
FIELD_PROBLEMS: dict[str, Problem] = {
    "name": errors.ENTER_NAME,
    "website": errors.ENTER_WEBSITE,
    "notes": errors.too_long(5000),
    "email": errors.ENTER_EMAIL,
    "phone": errors.too_long(60),
    "description": errors.ENTER_DESCRIPTION,
}


def add_field_problems(problems: Mapping[str, Problem]) -> None:
    """Adds an area's own fields to FIELD_PROBLEMS. A field's name has one problem in the whole app, so
    this refuses to change what another area's field says.
    """
    for field, problem in problems.items():
        if FIELD_PROBLEMS.get(field, problem) != problem:
            raise ValueError(f"The field {field!r} already has another problem: {FIELD_PROBLEMS[field].message}")
    FIELD_PROBLEMS.update(problems)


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
Description = Annotated[str, required_text(5000)]
Text60 = Annotated[str | None, optional_text(60)]
Text120 = Annotated[str | None, optional_text(120)]
Notes = Annotated[str | None, optional_text(5000)]
Website = Annotated[str | None, BeforeValidator(_website)]
Email = Annotated[str | None, BeforeValidator(_email)]
RecordId = Annotated[int, BeforeValidator(_record_id(optional=False))]
OptionalId = Annotated[int | None, BeforeValidator(_record_id(optional=True))]
RequiredDate = Annotated[date, BeforeValidator(_date(optional=False))]
OptionalDate = Annotated[date | None, BeforeValidator(_date(optional=True))]
Moment = Annotated[datetime, BeforeValidator(_datetime)]
Flag = Annotated[bool, BeforeValidator(_bool)]

# For updates: a field that's sent is checked even when it's null, so null can't clear a
# required field.
NameUpdate = Annotated[str | None, required_text(120)]
DescriptionUpdate = Annotated[str | None, required_text(5000)]
RecordIdUpdate = Annotated[int | None, BeforeValidator(_record_id(optional=False))]
DateUpdate = Annotated[date | None, BeforeValidator(_date(optional=False))]
MomentUpdate = Annotated[datetime | None, BeforeValidator(_datetime)]
FlagUpdate = Annotated[bool | None, BeforeValidator(_bool)]


# --- Requests ---------------------------------------------------------------------------
# Create models need their required fields. Update models take any subset: a field that's
# sent is checked and saved, and a field that's left out is left as it is.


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


class Stamped(BaseModel):
    """Who added a record and who last changed it, and when (WHO-2): every record's reply has them.
    `who.with_names` reads the names.
    """

    created_at: UtcDatetime
    updated_at: UtcDatetime
    created_by_name: str
    updated_by_name: str
