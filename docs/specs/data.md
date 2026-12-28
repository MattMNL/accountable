# Data, commands and sample data

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Rules in detail

- **Detail 22. Sample data dates** are set from the day it's loaded. That way "due this week", "late" and "the last 30 days" are true whenever you load it.
- **Detail 23. How much sample data.** About 25 organizations, 80 contacts, 60 deals, 200 activities and a dozen products. The large data set is used only by the tests, in their own database.
- **Detail 24. The first run.** Once Node 24 or later and uv are installed, `npm run dev` does everything else: it installs any missing packages, prepares the database, with the sample data if it's new, starts the app and opens the browser at the dashboard (RUN-1). `npm run dev` needs Supabase's three settings in `.env` first; `npm run dev:local` needs nothing (AUTH-6). `docs/STATUS.md` explains the one-time install and the Supabase setup in plain steps for Mac, Windows and Linux.

## Requirements

- **DATA-1** In Supabase mode the team's data is kept in Postgres on Supabase. In local mode, and in the tests, it's kept in a SQLite file on the computer, which git ignores (AUTH-6). The code is the same for both (Decision 33).
- **DATA-2** Each time it starts, the app brings the database's tables up to date (Decision 33). When the database is new, it then fills it with the sample data, so Supabase gets the sample data on its first start. A database that already has its tables is never filled: one from before there were products starts with none, and one that `npm run empty` has emptied stays empty. The company's settings come with the tables, so a database that already has data gets them too (SET-5).
- **DATA-3** `npm run seed` warns that it will replace all the data with the sample data, and does so only if you type `yes`. It works while the app is running; refresh the browser afterwards. It works on the local SQLite file only, whatever the settings say, so it can never replace the team's data on Supabase.
- **DATA-4** The sample data is for a business selling B2B software and services, with deals from about $5,000 to $150,000. It's in English, whichever language the app is shown in (LANG-4). It contains:
  - organizations across several industries
  - contacts at every status, with job titles that fit
  - deals at every stage: deals won and lost spread over the past 12 months, some of them in the last 30 days; open deals expected to close in the months ahead; and a few running late
  - activities, with some follow-ups due in the next 7 days and some overdue
  - products that fit the deals, such as licences, support plans and training days, with realistic prices, one or two of them archived
  - the settings of the made-up company that sells all this (SET-5)

  Its dates are set from the day it's loaded, and the timelines and the funnel agree with each deal's history.
- **DATA-5** `npm run empty` deletes every record, so you can start with your own: organizations, contacts, deals, activities, their timelines and products. The people who have signed in stay, and so do the company's settings, which are never missing (SET-5). Like `npm run seed`, it warns first and goes ahead only if you type `yes`, works while the app is running, and works on the local SQLite file only, whatever the settings say.
- **RUN-1** One documented command, `npm run dev`, starts Accountable on Mac, Linux and Windows once Node 24 or later and uv are installed and `.env` has Supabase's settings. It installs anything missing, starts the app and opens the browser on the dashboard. `npm run dev:local` does the same in local mode.

## Data model

All tables use SQLAlchemy Core. `users` is defined in `db.py`, the CRM's tables in `crm/tables.py`, products in `products/tables.py` and the company's settings in `company/tables.py`. Datetimes are stored in UTC without a zone, sent by the API with a `Z` and shown in local time (Decision 17). Close dates and follow-up dates are calendar dates without a time.

Each table is in the file of its area: organizations in [organizations.md](organizations.md), contacts in [contacts.md](contacts.md), deals in [deals.md](deals.md), activities and events in [activities.md](activities.md), products in [products.md](products.md), the company's settings in [settings.md](settings.md), and users in [sign-in.md](sign-in.md). Organizations, contacts, deals, activities and products also have `created_by` and `updated_by`, events `created_by`, and the settings `updated_by`, each a required link to `users` (Decision 32).

- The tables have indexes on every foreign key, on `deals(stage, position)`, on `activities(done, follow_up_on)` and on `events(occurred_at)`.
- On SQLite, every connection turns on foreign keys as a safety net, with WAL mode and a 5-second busy timeout (Decision 3). Postgres always checks them. The deletes themselves are done explicitly in code (DEL-2), so that they match the counts in the dialog exactly.

## Decisions

- **Decision 3. Database settings.**
  - On SQLite, WAL mode and a 5-second busy timeout let `npm run seed` and `npm run empty` change the data while the app runs (DATA-3, DATA-5), without blocking reads. A transaction that writes starts with `BEGIN IMMEDIATE`, so two writers queue instead of failing.
  - On Postgres, the app connects through Supabase's session pooler, which Render can reach over IPv4, with a pool of 3 connections and 2 more at a push, each checked before use and renewed every 5 minutes. A read runs as one `REPEATABLE READ` transaction, so a page's figures agree with each other. Moving a card locks the deals of the column it lands in (`SELECT … FOR UPDATE`), so two people moving cards into one column don't give two cards the same place (BR-1).
- **Decision 14. `dev.mjs` options.** It reads `ACCOUNTABLE_API_PORT` and `ACCOUNTABLE_WEB_PORT`, and takes `--no-open`, so a test can run it on spare ports. Users never need them.
- **Decision 17. Times** are stored as UTC without a zone, and the API sends them with a `Z`.
- **Decision 33. Migrations.** Alembic builds and updates the tables on both databases, with its migrations in `backend/accountable/migrations/`.
  - `migrations.upgrade()` runs them when the app starts and before `npm run seed` and `npm run empty`, all in one transaction, so a failed upgrade leaves the database as it was.
  - `0001_initial` holds the tables as they were before migrations. `0002_users` adds `users`, "Sample data", and the `created_by` and `updated_by` columns, which the rows already there get as "Sample data". `0003_products` adds an empty `products` table. `0004_company_settings` adds the company's settings, filled in for the made-up company (Decision 50).
  - A SQLite file made before migrations has no `alembic_version` table, so it's marked as at `0001` and then upgraded.
  - SQLite changes a table by rebuilding it. The migrations run with its foreign keys off, and check them before the commit. The rebuild loses the indexes on `lower()`, which `0002` makes again.
  - An older version of the app can't start on a database that a newer one has brought up to date, because it doesn't know the newer migration. That goes for the live app, and for going back to an older release. So a branch with a new migration runs only in local mode until it's merged.
  - A new migration goes in `versions/`. A pytest test checks that the migrations build exactly the tables in the code, and another that they compile for Postgres.
- **Decision 34. Row-level security.** Supabase lets anyone with the publishable key read and change the tables in the `public` schema through its own API. Migration `0002` turns on row-level security, with no policies, on every table, `alembic_version` included, so that key can't read or change any of them. `0003` does the same for `products` and `0004` for `company_settings`, as every migration that adds a table must. The backend connects as the database's owner, which row-level security doesn't bind.

## Sample data design

- **Code:** the products are a fixed list in `backend/accountable/products/`, because a name and its price have to make sense together. The rest comes from a generator in `backend/accountable/crm/seed/` with a fixed random seed, so that the sample data is the same each time apart from its dates.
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
  - About a dozen products, one or two of them archived. Their names use the deals' words and say what the price is for, such as "Team licence, one seat per year" or "Training day". Prices run from tens of dollars for a licence to thousands for a service, and some have cents.
- **The company:** Quillmere Software, a made-up business in New York that sells the software and services in the deals. Every value is made up, apart from the tax rate, which is New York City's.

  | Setting | Value |
  |---|---|
  | Company name | Quillmere Software |
  | Address | 120 Alder Row, Suite 300<br>New York, NY 10001 |
  | Email | billing@quillmere.example |
  | Phone | +1 555-0140 |
  | Tax label and rate | Sales tax, 8.875% |
  | Payment terms | 30 days |
  | Prefixes | QT- and INV- |

- **Large data:** `--size large` makes 1,000 organizations, 3,000 contacts, 2,000 deals (about 400 of them open) and 10,000 activities with the same generator, and 1,000 products. Only the speed tests use it, in the tests' database.
- **Reset:** `npm run seed` empties the tables and refills them in one transaction, so a running app keeps working. It puts the made-up company's settings back too.

## Commands

- **`npm run dev`** runs `scripts/dev.mjs`, which uses only what comes with Node:
  1. It checks that Node is 24 or later and that uv is installed, and if one is missing, explains how to install it.
  2. It checks that `.env` has `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. If one is missing, it stops, names it, and points to `.env.example` and to `npm run dev:local`. It looks only at the names and never shows a value.
  3. It runs `npm install` if packages are missing, and `uv sync`.
  4. It starts the backend, which uvicorn gives the settings in `.env`, and Vite, and opens the browser at the dashboard once the app answers.
  5. Ctrl+C stops both.
- **`npm run dev:local`** does the same in local mode: on the SQLite file, signed in as the test user, with none of Supabase's settings, even ones the shell has set (AUTH-6). It says how to sign in.
- **`npm run build`** builds the frontend into `frontend/dist`, and **`npm start`** runs `scripts/start.mjs`: the built app as Render runs it, one FastAPI server on port 8000 serving the API and the pages, in Supabase mode with the settings in `.env` (Decision 36).
- **`.env.example`** names the three settings, with no values, and says where in Supabase to find each one.
- **`npm run seed`** runs the seed command with uv. It names the database file it's about to replace, then asks "This replaces all your data with the sample data. Type yes to continue:", and anything other than `yes` cancels. `--yes` skips the question, for scripts, and `--size large` loads the large data.
- **`npm run empty`** works like the seed command. It names the database file, then asks "This deletes every record and leaves Accountable empty. You can't undo this. Type yes to continue:", and anything other than `yes` cancels. `--yes` skips the question.
- **The SQLite file's location** can be changed with the `ACCOUNTABLE_DB_PATH` variable. The tests use it to keep their own database.
