"""`npm run seed`: replaces all the data with the sample data, after asking first (DATA-3).

npm run seed                  asks, then loads the normal sample data
npm run seed -- --yes         skips the question, for scripts
npm run seed -- --size large  loads the large data the speed tests use

It works on the local SQLite file only, whatever the settings say, so it can never replace the
team's data on Supabase (DATA-3).
"""

import argparse
import sys

from sqlalchemy import Connection

from accountable.seed import command, data

QUESTION = "This replaces all your data with the sample data. Type yes to continue: "


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="npm run seed", description=__doc__)
    parser.add_argument("--yes", action="store_true", help="skip the question")
    parser.add_argument("--size", choices=["normal", "large"], default="normal")
    args = parser.parse_args(argv)

    def replace(conn: Connection) -> None:
        data.empty(conn)
        data.fill(conn, size=args.size)

    done = "Sample data loaded. Refresh your browser to see it."
    return command.run(replace, question=QUESTION, done=done, yes=args.yes)


if __name__ == "__main__":
    sys.exit(main())
