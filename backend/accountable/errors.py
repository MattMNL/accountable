"""Errors the record modules raise. main.py turns them into 404, 409 and 422 replies."""


class NotFound(Exception):
    def __init__(self, kind: str) -> None:
        super().__init__(f"{kind} not found")
        self.kind = kind


class Duplicate(Exception):
    """A save that would repeat another record's name or email (detail 18)."""

    def __init__(self, field: str, message: str, kind: str, record_id: int, name: str) -> None:
        super().__init__(message)
        self.field = field
        self.message = message
        self.kind = kind
        self.record_id = record_id
        self.name = name


class FieldErrors(Exception):
    """Rule errors found after the request's shape was checked, keyed by field."""

    def __init__(self, errors: dict[str, str]) -> None:
        super().__init__("; ".join(errors.values()))
        self.errors = errors
