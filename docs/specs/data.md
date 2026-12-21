# Data, commands and sample data

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Rules in detail

- **Detail 22. Sample data dates** are set from the day it's loaded. That way "due this week", "late" and "the last 30 days" are true whenever you load it.
- **Detail 23. How much sample data.** About 25 organizations, 80 contacts, 60 deals and 200 activities. The large data set is used only by the tests, in their own database.
- **Detail 24. The first run.** Once Node 24 or later and uv are installed, `npm run dev` does everything else: it installs any missing packages, creates the database with the sample data, starts the app and opens the browser at the dashboard (RUN-1). `docs/STATUS.md` explains the one-time install in plain steps for Mac, Windows and Linux.

## Requirements

- **DATA-1** The data is kept in a SQLite file on the computer, which git ignores.
- **DATA-2** On first start, when there's no database yet, the app creates it and fills it with the sample data.
- **DATA-3** `npm run seed` warns that it will replace all the data with the sample data, and does so only if you type `yes`. It works while the app is running; refresh the browser afterwards.
- **DATA-4** The sample data is for a business selling B2B software and services, with deals from about $5,000 to $150,000. It contains:
  - organizations across several industries
  - contacts at every status, with job titles that fit
  - deals at every stage: deals won and lost spread over the past 12 months, some of them in the last 30 days; open deals expected to close in the months ahead; and a few running late
  - activities, with some follow-ups due in the next 7 days and some overdue

  Its dates are set from the day it's loaded, and the timelines and the funnel agree with each deal's history.
- **RUN-1** One documented command, `npm run dev`, starts Accountable on Mac, Linux and Windows once Node 24 or later and uv are installed. It installs anything missing, starts the app and opens the browser on the dashboard.

## Data model

All tables use SQLAlchemy Core. Datetimes are stored in UTC without a zone, sent by the API with a `Z` and shown in local time (Decision 17). Close dates and follow-up dates are calendar dates without a time.

Each table is in the file of its area: organizations in [organizations.md](organizations.md), contacts in [contacts.md](contacts.md), deals in [deals.md](deals.md), and activities and events in [activities.md](activities.md).

- The tables have indexes on every foreign key, on `deals(stage, position)`, on `activities(done, follow_up_on)` and on `events(occurred_at)`.
- Every connection turns on SQLite's foreign keys as a safety net, with WAL mode and a 5-second busy timeout (Decision 3). The deletes themselves are done explicitly in code (DEL-2), so that they match the counts in the dialog exactly.

## Decisions

- **Decision 3. SQLite settings.** WAL mode and a 5-second busy timeout let `npm run seed` replace the data while the app runs (DATA-3), without blocking reads.
- **Decision 14. `dev.mjs` options.** It reads `ACCOUNTABLE_API_PORT` and `ACCOUNTABLE_WEB_PORT`, and takes `--no-open`, so a test can run it on spare ports. Users never need them.
- **Decision 17. Times** are stored in SQLite as UTC without a zone, and the API sends them with a `Z`.

## Sample data design

- **Code:** a generator in `backend/accountable/seed/` with a fixed random seed, so that the sample data is the same each time apart from its dates.
  - Every date is set relative to the day it runs.
  - It writes through the same rules as the API, so the history is consistent: stage events follow each deal's path, `furthest_stage` matches it, and the main contacts of won deals are customers.
- **Size and mix:**
  - About 25 organizations across at least 8 industries. The names are made up, and none of them is a real company.
  - About 80 contacts: roughly half leads, a quarter qualified and a quarter customers.
  - About 60 deals:
    - about 30 open, spread across the four stages, with close dates over the next 4 months, 3 or 4 of them late
    - about 20 won and 10 lost, spread over the past 12 months, with at least 4 won and 2 lost in the last 30 days
  - About 200 activities over the past 12 months, a mix of all four types, with 5 to 7 follow-ups due in the next 7 days and 3 or 4 overdue.
  - Deal names fit the business, such as "Annual platform subscription", "Onboarding package" or "Premium support renewal", with values from $5,000 to $150,000.
- **Large data:** `--size large` makes 1,000 organizations, 3,000 contacts, 2,000 deals (about 400 of them open) and 10,000 activities with the same generator. Only the speed tests use it, in the tests' database.
- **Reset:** `npm run seed` empties the tables and refills them in one transaction, so a running app keeps working.

## Commands

- **`npm run dev`** runs `scripts/dev.mjs`, which uses only what comes with Node:
  1. It checks that Node is 24 or later and that uv is installed, and if one is missing, explains how to install it.
  2. It runs `npm install` if packages are missing, and `uv sync`.
  3. It starts the backend and Vite, and opens the browser at the dashboard once the app answers.
  4. Ctrl+C stops both.
- **`npm run seed`** runs the seed command with uv. It names the database file it's about to replace, then asks "This replaces all your data with the sample data. Type yes to continue:", and anything other than `yes` cancels. `--yes` skips the question, for scripts, and `--size large` loads the large data.
- **The database's location** can be changed with the `ACCOUNTABLE_DB_PATH` variable. The tests use it to keep their own database.
