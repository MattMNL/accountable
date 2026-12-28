"""What `npm run seed` and `npm run empty` share: they name the database file, ask first, and change
only the local SQLite file, whatever the settings say, so they can never touch the team's data on
Supabase (DATA-3, DATA-5).
"""

import sys
from collections.abc import Callable

from sqlalchemy import Connection

from accountable import db, migrations


def ask(question: str) -> bool:
    try:
        answer = input(question)
    except EOFError:
        print()
        return False
    return answer.strip().lower() == "yes"


def run(change: Callable[[Connection], None], *, question: str, done: str, yes: bool) -> int:
    """Asks `question`, unless `yes` skips it, then makes the change in one transaction and says `done`.
    Returns the command's exit code.
    """
    db.keep_to_local_file()
    try:
        path = db.db_path()
    except db.UnsafeTestDatabase as error:
        print(error, file=sys.stderr)
        return 1
    print(f"Database: {path}")
    if not yes and not ask(question):
        print("Cancelled. Nothing was changed.")
        return 0

    migrations.upgrade()
    with db.transaction() as conn:
        change(conn)
    db.reset_engine()
    print(done)
    return 0
