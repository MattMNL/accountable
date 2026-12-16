"""The only place the code reads the date and the time, so tests can fix them.

Today is the computer's own local date. Times are kept in UTC without a zone.
"""

from datetime import UTC, date, datetime


def today() -> date:
    return date.today()


def now() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None, microsecond=0)
