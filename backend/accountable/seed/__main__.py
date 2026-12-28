"""`npm run seed`: replaces all the data with the sample data, after asking first (DATA-3).

npm run seed                  asks, then loads the normal sample data
npm run seed -- --yes         skips the question, for scripts
npm run seed -- --size large  loads the large data the speed tests use

It works on the local SQLite file only, whatever the settings say, so it can never replace the
team's data on Supabase (DATA-3).
"""

import argparse
import sys

from accountable import db, migrations
from accountable.company import sample as company_sample
from accountable.crm.seed.generator import empty_tables, load_sample_data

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

    db.keep_to_local_file()
    try:
        path = db.db_path()
    except db.UnsafeTestDatabase as error:
        print(error, file=sys.stderr)
        return 1
    print(f"Database: {path}")
    if not args.yes and not ask():
        print("Cancelled. Nothing was changed.")
        return 0

    migrations.upgrade()
    with db.transaction() as conn:
        empty_tables(conn)
        load_sample_data(conn, size=args.size)
        company_sample.put_back(conn)
    db.reset_engine()
    print("Sample data loaded. Refresh your browser to see it.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
