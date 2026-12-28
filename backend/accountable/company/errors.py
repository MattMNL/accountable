"""What can be wrong with the company's settings. accountable/errors.py says how a problem works."""

from accountable.errors import Problem

ENTER_TAX_RATE = Problem(
    "enter_tax_rate", "Enter a percentage from 0 to 100, with up to three decimal places, such as 8.875."
)
ENTER_PAYMENT_TERMS = Problem("enter_payment_terms", "Enter a whole number of days from 0 to 365.")
ENTER_PREFIX = Problem("enter_prefix", "Use only the letters A to Z, digits and hyphens, such as QT-.")
