"""What can be wrong with a request about a product. accountable/errors.py says how a problem works."""

from accountable.errors import Problem

# --- A form's fields ------------------------------------------------------------------------

ENTER_PRICE = Problem("enter_price", "Enter a price from $0.00 to $1,000,000.00, such as $49.50.")
CHOOSE_ACTIVE = Problem("choose_active", "Choose active or archived.")


def name_in_use(name: str) -> Problem:
    return Problem("product_name_in_use", f"Another product already has this name: {name}.", {"name": name})


def archived_name_in_use(name: str) -> Problem:
    """The one that has the name isn't in the list the person was looking at, so this says why."""
    return Problem(
        "archived_product_name_in_use",
        f"An archived product already has this name: {name}. Restore it, or use another name.",
        {"name": name},
    )


# --- The whole request ------------------------------------------------------------------------

PRODUCT_NOT_FOUND = Problem("product_not_found", "Product not found.")
