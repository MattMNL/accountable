"""What can be wrong with a request about the CRM's records. accountable/errors.py says how a problem works."""

from accountable.errors import Problem

# --- A form's fields ------------------------------------------------------------------------

ENTER_FIRST_NAME = Problem("enter_first_name", "Enter a first name.")
ENTER_VALUE = Problem("enter_value", "Enter a whole number of dollars from $0 to $100,000,000.")
ENTER_PROBABILITY = Problem("enter_probability", "Enter a whole percentage from 0 to 100.")
CHOOSE_ORGANIZATION = Problem("choose_organization", "Choose an organization.")
CHOOSE_LISTED_ORGANIZATION = Problem("choose_listed_organization", "Choose an organization from the list.")
CHOOSE_LISTED_CONTACT = Problem("choose_listed_contact", "Choose a contact from the list.")
CHOOSE_LISTED_DEAL = Problem("choose_listed_deal", "Choose a deal from the list.")
CHOOSE_ONE_RECORD = Problem("choose_one_record", "Log the activity on a contact or a deal.")
CHOOSE_DONE = Problem("choose_done", "Choose done or not done.")
CHOOSE_CARD = Problem("choose_card", "Choose a card on the board.")
FIXED_PROBABILITY = Problem("fixed_probability", "Won and Lost have a fixed probability.")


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
