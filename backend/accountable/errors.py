"""What can be wrong with a request, and the errors that say so. main.py turns them into 401, 404,
409, 422 and 503 replies.

The server doesn't know the reader's language, so each problem has a code, which the page puts into
words, beside the English words themselves (Decision 43). Each code has a text in the frontend's
catalogues, which a test there checks.
"""

from collections.abc import Mapping
from dataclasses import dataclass, field


@dataclass(frozen=True)
class Problem:
    """What's wrong: its code, its words in English (Decision 4), and the values in them."""

    code: str
    message: str
    values: Mapping[str, str | int] = field(default_factory=dict)

    def for_page(self) -> dict[str, str | int]:
        """The code as the page reads it: `{"code": "too_long", "limit": 120}`."""
        return {"code": self.code, **self.values}


# --- A form's fields ------------------------------------------------------------------------

ENTER_NAME = Problem("enter_name", "Enter a name.")
ENTER_FIRST_NAME = Problem("enter_first_name", "Enter a first name.")
ENTER_WEBSITE = Problem("enter_website", "Enter a web address like company.com.")
ENTER_EMAIL = Problem("enter_email", "Enter an email like name@company.com.")
ENTER_VALUE = Problem("enter_value", "Enter a whole number of dollars from $0 to $100,000,000.")
ENTER_PROBABILITY = Problem("enter_probability", "Enter a whole percentage from 0 to 100.")
ENTER_DATE = Problem("enter_date", "Enter a date.")
ENTER_DATE_AND_TIME = Problem("enter_date_and_time", "Enter a date and time.")
ENTER_DESCRIPTION = Problem("enter_description", "Enter a description.")
CHOOSE_FROM_LIST = Problem("choose_from_list", "Choose one from the list.")
CHOOSE_ORGANIZATION = Problem("choose_organization", "Choose an organization.")
CHOOSE_LISTED_ORGANIZATION = Problem("choose_listed_organization", "Choose an organization from the list.")
CHOOSE_LISTED_CONTACT = Problem("choose_listed_contact", "Choose a contact from the list.")
CHOOSE_LISTED_DEAL = Problem("choose_listed_deal", "Choose a deal from the list.")
CHOOSE_ONE_RECORD = Problem("choose_one_record", "Log the activity on a contact or a deal.")
CHOOSE_DONE = Problem("choose_done", "Choose done or not done.")
CHOOSE_CARD = Problem("choose_card", "Choose a card on the board.")
FIXED_PROBABILITY = Problem("fixed_probability", "Won and Lost have a fixed probability.")
CHECK_VALUE = Problem("check_value", "Check this value.")
SEND_OBJECT = Problem("send_object", "Send the details as a JSON object.")


def too_long(limit: int) -> Problem:
    return Problem("too_long", f"Use {limit:,} characters or fewer.", {"limit": limit})


def choose_contact_at(organization: str) -> Problem:
    """BR-4: the main contact must be one of the organization's contacts."""
    return Problem("choose_contact_at", f"Choose a contact at {organization}.", {"organization": organization})


def name_in_use(name: str) -> Problem:
    return Problem("name_in_use", f"Another organization already has this name: {name}.", {"name": name})


def email_in_use(name: str) -> Problem:
    return Problem("email_in_use", f"Another contact already uses this email: {name}.", {"name": name})


# --- The whole request ------------------------------------------------------------------------

ACTIVITY_NOT_FOUND = Problem("activity_not_found", "Activity not found.")
CONTACT_NOT_FOUND = Problem("contact_not_found", "Contact not found.")
DEAL_NOT_FOUND = Problem("deal_not_found", "Deal not found.")
ORGANIZATION_NOT_FOUND = Problem("organization_not_found", "Organization not found.")
PAGE_NOT_FOUND = Problem("page_not_found", "Page not found.")
SIGNED_OUT = Problem("signed_out", "Sign in to continue.")
SIGN_IN_UNAVAILABLE = Problem(
    "sign_in_unavailable", "Accountable can't reach Supabase to check who you are. Try again in a minute."
)


class NotFound(Exception):
    def __init__(self, problem: Problem) -> None:
        super().__init__(problem.message)
        self.problem = problem


class Duplicate(Exception):
    """A save that would repeat another record's name or email (detail 18)."""

    def __init__(self, field: str, problem: Problem, kind: str, record_id: int, name: str) -> None:
        super().__init__(problem.message)
        self.field = field
        self.problem = problem
        self.kind = kind
        self.record_id = record_id
        self.name = name


class FieldErrors(Exception):
    """Rule errors found after the request's shape was checked, keyed by field."""

    def __init__(self, problems: dict[str, Problem]) -> None:
        super().__init__("; ".join(problem.message for problem in problems.values()))
        self.problems = problems


class Invalid(ValueError):
    """A value that a validator in schemas.py refuses. Pydantic turns a ValueError into a 422 and
    keeps it with the error, so validation_errors() can read the problem back. It lets any other
    error, such as a TypeError, escape as a 500.
    """

    def __init__(self, problem: Problem) -> None:
        super().__init__(problem.message)
        self.problem = problem
