"""The fixed lists both ends share: stages, statuses, activity types and industries."""

from typing import Final

STAGES: Final[list[dict[str, object]]] = [
    {"id": "new", "name": "New", "probability": 10},
    {"id": "qualified", "name": "Qualified", "probability": 25},
    {"id": "proposal", "name": "Proposal", "probability": 50},
    {"id": "negotiation", "name": "Negotiation", "probability": 75},
    {"id": "won", "name": "Won", "probability": 100},
    {"id": "lost", "name": "Lost", "probability": 0},
]
STAGE_IDS: Final[list[str]] = [str(s["id"]) for s in STAGES]
STAGE_NAMES: Final[dict[str, str]] = {str(s["id"]): str(s["name"]) for s in STAGES}
USUAL_PROBABILITY: Final[dict[str, int]] = {str(s["id"]): int(str(s["probability"])) for s in STAGES}

OPEN_STAGES: Final[list[str]] = ["new", "qualified", "proposal", "negotiation"]
CLOSED_STAGES: Final[list[str]] = ["won", "lost"]
# The order a deal moves forward in. Lost is never further along than anything.
FUNNEL_STAGES: Final[list[str]] = ["new", "qualified", "proposal", "negotiation", "won"]

STATUSES: Final[list[dict[str, str]]] = [
    {"id": "lead", "name": "Lead"},
    {"id": "qualified", "name": "Qualified"},
    {"id": "customer", "name": "Customer"},
]
STATUS_IDS: Final[list[str]] = [s["id"] for s in STATUSES]
STATUS_NAMES: Final[dict[str, str]] = {s["id"]: s["name"] for s in STATUSES}

ACTIVITY_TYPES: Final[list[dict[str, str]]] = [
    {"id": "note", "name": "Note"},
    {"id": "call", "name": "Call"},
    {"id": "email", "name": "Email"},
    {"id": "meeting", "name": "Meeting"},
]
ACTIVITY_TYPE_IDS: Final[list[str]] = [t["id"] for t in ACTIVITY_TYPES]

INDUSTRIES: Final[list[str]] = [
    "Software & IT",
    "Financial services",
    "Healthcare",
    "Manufacturing",
    "Retail & e-commerce",
    "Education",
    "Professional services",
    "Logistics & transport",
    "Media & marketing",
    "Real estate & construction",
    "Energy & utilities",
    "Hospitality & travel",
    "Non-profit",
    "Public sector",
    "Other",
]


def stage_rank(stage: str) -> int:
    """How far along the funnel a stage is. Lost ranks below every stage."""
    return FUNNEL_STAGES.index(stage) if stage in FUNNEL_STAGES else -1


def expected_revenue(pairs: list[tuple[int, int]]) -> int:
    """The sum of value x probability / 100, rounded half up (Decision 16).

    Works in whole numbers so Python and TypeScript give the same dollar figure.
    """
    total = sum(value * probability for value, probability in pairs)
    return (total + 50) // 100


def as_dict() -> dict[str, object]:
    return {
        "stages": STAGES,
        "open_stages": OPEN_STAGES,
        "statuses": STATUSES,
        "activity_types": ACTIVITY_TYPES,
        "industries": INDUSTRIES,
    }
