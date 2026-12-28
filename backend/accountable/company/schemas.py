"""The settings' request and response models, with the checks on the tax rate and the prefixes (SET-2).
The other checks are in accountable/schemas.py, for every area.
"""

import re
from decimal import Decimal
from typing import Annotated, Any

from pydantic import BaseModel, BeforeValidator

from accountable.company import errors
from accountable.errors import Invalid, too_long
from accountable.schemas import (
    Email,
    NameUpdate,
    Text60,
    UtcDatetime,
    add_field_problems,
    optional_text,
    whole,
)

add_field_problems(
    {
        "address": too_long(500),
        "tax_label": too_long(60),
        "tax_rate": errors.ENTER_TAX_RATE,
        "payment_terms_days": errors.ENTER_PAYMENT_TERMS,
        "quote_prefix": errors.ENTER_PREFIX,
        "invoice_prefix": errors.ENTER_PREFIX,
    }
)

DECIMAL_PLACES = 3


def _tax_rate(value: Any) -> Decimal | None:
    """A percentage, exactly as it was sent. It goes through its text, because 8.875 * 1000 as a float
    could be a hair off (Decision 51). A fourth decimal place is refused, never rounded away.
    """
    if value is None:
        return None
    # NaN and Infinity, which JSON from Python can hold, aren't between 0 and 100 either.
    if isinstance(value, bool) or not isinstance(value, int | float) or not 0 <= value <= 100:
        raise Invalid(errors.ENTER_TAX_RATE)
    rate = Decimal(str(value))
    if rate != round(rate, DECIMAL_PLACES):
        raise Invalid(errors.ENTER_TAX_RATE)
    return rate


def _prefix_characters(text: str | None) -> str | None:
    if text is not None and not re.fullmatch(r"[A-Za-z0-9-]+", text):
        raise Invalid(errors.ENTER_PREFIX)
    return text


Address = Annotated[str | None, optional_text(500)]
TaxRate = Annotated[Decimal | None, BeforeValidator(_tax_rate)]
PaymentTerms = Annotated[int | None, whole(0, 365, optional=True)]
# Pydantic runs the last of these first, so the characters are checked in text that's been cleaned.
Prefix = Annotated[str | None, BeforeValidator(_prefix_characters), optional_text(10)]


class SettingsUpdate(BaseModel):
    """Any of the settings. One that's left out stays as it is, and null clears one, except the name."""

    name: NameUpdate = None
    address: Address = None
    email: Email = None
    phone: Text60 = None
    tax_label: Text60 = None
    tax_rate: TaxRate = None
    payment_terms_days: PaymentTerms = None
    quote_prefix: Prefix = None
    invoice_prefix: Prefix = None


class SettingsOut(BaseModel):
    """The settings, with who last changed them and when (SET-4)."""

    name: str
    address: str | None
    email: str | None
    phone: str | None
    tax_label: str | None
    tax_rate: float | None
    payment_terms_days: int | None
    quote_prefix: str | None
    invoice_prefix: str | None
    updated_at: UtcDatetime
    updated_by_name: str
