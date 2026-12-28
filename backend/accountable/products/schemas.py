"""The products' request and response models. The checks they're built from are in
accountable/schemas.py, for every area, apart from the price's own.
"""

from typing import Annotated, Any

from pydantic import BaseModel, BeforeValidator

from accountable.errors import Invalid
from accountable.products import errors
from accountable.products.tables import MAX_CENTS
from accountable.schemas import FlagUpdate, Name, NameUpdate, Ref, Stamped, add_field_problems, optional_text

add_field_problems({"unit_price_cents": errors.ENTER_PRICE, "is_active": errors.CHOOSE_ACTIVE})


def _cents(value: Any) -> int:
    """A price is a whole number of cents and nothing else (Decision 49). The check that other whole
    numbers use also takes "4950" and 4950.0, which could be dollars, so this one refuses them.
    """
    if type(value) is not int or not 0 <= value <= MAX_CENTS:
        raise Invalid(errors.ENTER_PRICE)
    return value


Description = Annotated[str | None, optional_text(500)]
Cents = Annotated[int, BeforeValidator(_cents)]
# For updates, as in accountable/schemas.py.
CentsUpdate = Annotated[int | None, BeforeValidator(_cents)]


# --- Requests ---------------------------------------------------------------------------


class ProductCreate(BaseModel):
    name: Name
    description: Description = None
    unit_price_cents: Cents


class ProductUpdate(BaseModel):
    name: NameUpdate = None
    description: Description = None
    unit_price_cents: CentsUpdate = None
    # Archives or restores it (PROD-5).
    is_active: FlagUpdate = None


# --- Responses --------------------------------------------------------------------------


class ProductOut(Stamped):
    id: int
    name: str
    description: str | None
    unit_price_cents: int
    is_active: bool


class ProductHit(Ref):
    """A product the top bar's search found. The page writes its price, in the reader's language."""

    unit_price_cents: int
