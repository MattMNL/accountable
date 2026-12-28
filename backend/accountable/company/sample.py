"""The settings of the made-up company in the sample data: Quillmere Software, which sells what's in
the sample deals (SET-5, "Sample data design").

Migration 0004 gives every database the same ones. It has them written out, so it stays as it was
when these change.
"""

from typing import Any

from sqlalchemy import Connection

from accountable import clock, db, users, who
from accountable.company.tables import ONLY_ID, company_settings

QUILLMERE: dict[str, Any] = {
    "name": "Quillmere Software",
    "address": "120 Alder Row, Suite 300\nNew York, NY 10001",
    "email": "billing@quillmere.example",
    "phone": "+1 555-0140",
    "tax_label": "Sales tax",
    "tax_rate_thousandths": 8875,
    "payment_terms_days": 30,
    "quote_prefix": "QT-",
    "invoice_prefix": "INV-",
}


def put_back(conn: Connection) -> None:
    """Replaces the settings with the made-up company's, last changed by "Sample data" (DATA-3)."""
    values = {"id": ONLY_ID, **QUILLMERE, **who.changed(users.SAMPLE_USER_ID, clock.now())}
    db.upsert(conn, company_settings, values, key="id")
