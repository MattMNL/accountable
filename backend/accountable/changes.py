"""What a save changes. A save that changes nothing changes no one (detail 27)."""

from collections.abc import Mapping
from typing import Any


def differing(current: Mapping[str, Any], sent: Mapping[str, Any]) -> dict[str, Any]:
    """The fields sent whose value isn't the one the record already has."""
    return {key: value for key, value in sent.items() if current[key] != value}
