"""`npm run seed`: replaces all the data with the sample data, after asking first (DATA-3).

    npm run seed                  asks, then loads the normal sample data
    npm run seed -- --yes         skips the question, for scripts
    npm run seed -- --size large  loads the large data the speed tests use
"""

import argparse
import sys

from accountable import db
from accountable.seed.generator import empty_tables, load_sample_data

QUESTION = "This replaces all your data with the sample data. Type yes to continue: "


def ask() -> bool:
    try:
        answer = input(QUESTION)
    except EOFError:
        print()
        return False
    return answer.strip().lower() == "yes"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="npm run seed", description=__doc__)
    parser.add_argument("--yes", action="store_true", help="skip the question")
    parser.add_argument("--size", choices=["normal", "large"], default="normal")
    args = parser.parse_args(argv)

    try:
        path = db.db_path()
    except db.UnsafeTestDatabase as error:
        print(error, file=sys.stderr)
        return 1
    print(f"Database: {path}")
    if not args.yes and not ask():
        print("Cancelled. Nothing was changed.")
        return 0

    db.create_all()
    with db.transaction() as conn:
        empty_tables(conn)
        load_sample_data(conn, size=args.size)
    db.reset_engine()
    print("Sample data loaded. Refresh your browser to see it.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
