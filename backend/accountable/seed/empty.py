"""`npm run empty`: deletes every record, after asking first, so you can start with your own (DATA-5).

npm run empty           asks, then deletes every record
npm run empty -- --yes  skips the question, for scripts

The people who have signed in stay, and so do the company's settings (SET-5). It works on the local
SQLite file only, whatever the mode, so it can never empty the team's data on Supabase.
"""

import argparse
import sys

from accountable.seed import command, data

QUESTION = "This deletes every record and leaves Accountable empty. You can't undo this. Type yes to continue: "


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="npm run empty", description=__doc__)
    parser.add_argument("--yes", action="store_true", help="skip the question")
    args = parser.parse_args(argv)
    done = "Every record deleted. Refresh your browser to see it."
    return command.run(data.empty, question=QUESTION, done=done, yes=args.yes)


if __name__ == "__main__":
    sys.exit(main())
