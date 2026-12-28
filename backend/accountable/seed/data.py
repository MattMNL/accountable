"""Every area's data at once: the sample data (DATA-4), for the app's first start and `npm run seed`,
and emptying the tables, for `npm run seed` and `npm run empty` (DATA-5). A new area is added here.
"""

from sqlalchemy import Connection

from accountable import users
from accountable.crm.seed import generator as crm
from accountable.products import seed as products


def empty(conn: Connection) -> None:
    """Deletes every record. The people who have signed in stay."""
    for area in (crm, products):
        area.empty_tables(conn)


def fill(conn: Connection, size: str = "normal") -> None:
    """Adds the sample data to empty tables, as the "Sample data" user (WHO-2)."""
    users.ensure_sample_user(conn)
    for area in (crm, products):
        area.load_sample_data(conn, size=size)
