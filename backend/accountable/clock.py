"""The only place the code reads the date and the time, so tests can fix them.

Today is the team's date, in Amsterdam, wherever the server runs: Render's clock is on UTC (detail 6).
Times are kept in UTC without a zone.
"""

from datetime import UTC, date, datetime, time
from zoneinfo import ZoneInfo

TEAM_ZONE = ZoneInfo("Europe/Amsterdam")


def now() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None, microsecond=0)


def team_date(moment: datetime) -> date:
    """The team's date at a time in UTC without a zone."""
    return moment.replace(tzinfo=UTC).astimezone(TEAM_ZONE).date()


def day_start(day: date) -> datetime:
    """When a day starts for the team, in UTC without a zone."""
    return datetime.combine(day, time(), tzinfo=TEAM_ZONE).astimezone(UTC).replace(tzinfo=None)


def today() -> date:
    return team_date(now())
