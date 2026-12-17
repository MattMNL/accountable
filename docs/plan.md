# Plan: building the Accountable MVP

This plan builds the MVP in `docs/intent.md` and `docs/spec.md` in nine phases. The spec stays the source of truth for behaviour, words and the look, and requirement IDs such as BR-1 or PIPE-6 refer to it. Mockup C (`docs/mockups/c-spotlight.html` and its two screenshots) is the reference for the dashboard and the pipeline. Where the spec leaves something open, "Decisions" under Order of work settles it.

Each phase ends with something that runs and passes its tests, so each is a good place to commit.

## Files that change

Nothing is built yet, so almost every file is new.

### Repository root

| File | What it holds |
|---|---|
| `package.json` | `"type": "module"`, `frontend` as a workspace, `engines.node >= 24`. Scripts: `dev`, `seed`, `test`, `test:types`, `test:unit`, `test:api`, `test:e2e`. Dev dependencies: `@playwright/test`, `@axe-core/playwright` |
| `package-lock.json` | Made by npm |
| `pyproject.toml` | The `accountable` project for Python 3.12: fastapi, uvicorn[standard] and sqlalchemy, with pytest and httpx in the dev group. Hatchling builds `backend/accountable`, and pytest's `testpaths` is `backend/tests` |
| `.python-version` | `3.12`, so uv installs and uses it |
| `uv.lock` | Made by uv |
| `scripts/servers.mjs` | Starts the backend and Vite on given ports and a given database, and stops them, on Mac, Windows and Linux. Both `dev.mjs` and the end-to-end tests use it |
| `scripts/dev.mjs` | The one command (Phase 1) |
| `scripts/test.mjs` | `npm test`: every set of tests in turn, then a summary (Decision 15) |

### Backend: `backend/accountable/`

| File | What it holds |
|---|---|
| `__init__.py` | Empty |
| `main.py` | The app: a lifespan that creates the database and loads the sample data when the file doesn't exist (DATA-2), the error handlers, and the routers |
| `db.py` | The engine, made on first use from `ACCOUNTABLE_DB_PATH` (by default `data/accountable.db`, creating the folder). Every connection sets `foreign_keys=ON`, `journal_mode=WAL` and `busy_timeout=5000`. Also the five tables with their indexes and check constraints |
| `clock.py` | `today()` and `now()`, the only places the code reads the date and time, so tests can fix them |
| `meta.py` | The stages in order with their usual probabilities, the open stages, statuses, activity types and industries |
| `errors.py` | `NotFound`, `Duplicate` and `FieldErrors`, which `main.py` turns into 404, 409 and 422 replies |
| `schemas.py` | Pydantic request and response models, with the error messages in Decisions |
| `routes/` | One router per area: `meta.py`, `organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py`, `dashboard.py` and `search.py`. A record's timeline and delete endpoints are in its own router. Routes only read the request, open a transaction, call the modules below and return the reply |
| `organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Reading, listing, adding and editing each kind of record, with duplicates and the main contact rule (BR-4) |
| `rules.py` | `change_stage` (BR-1), probability by hand (BR-2), late and overdue (BR-3), status changes (BR-5) and card placement |
| `deletes.py` | Delete impact counts and cascades (DEL-1, DEL-2) |
| `timeline.py` | Timeline queries, rollups and paging (BR-6, TL-1 to TL-4) |
| `search.py` | The top bar's search (SRCH-1) |
| `pipeline.py` | The columns and totals for `GET /api/pipeline` |
| `dashboard.py` | Every dashboard figure and the funnel (BR-7), one small function per figure |
| `seed/__init__.py`, `seed/__main__.py` | The `npm run seed` command: its question, `--yes` and `--size normal` or `--size large` |
| `seed/generator.py` | Builds the sample data through the record modules and `rules` |
| `seed/words.py` | Made-up organization names, people's names, job titles, deal names and activity descriptions |

### Backend tests: `backend/tests/`

`conftest.py` gives each test its own database file in a temporary folder, a `TestClient`, and a fixture that fixes today's date. The test files are listed in Proof.

### Frontend: `frontend/`

| File | What it holds |
|---|---|
| `package.json` | react, react-dom, react-router, @tanstack/react-query, @tanstack/react-table, @tanstack/react-virtual, @dnd-kit/core, @dnd-kit/sortable, @dnd-kit/utilities, recharts, radix-ui, cmdk, react-hook-form, zod, @hookform/resolvers, date-fns, lucide-react, and @fontsource/instrument-sans, @fontsource/instrument-serif and @fontsource/jetbrains-mono. Dev: vite, @vitejs/plugin-react, typescript, vitest, jsdom, @testing-library/react, @testing-library/user-event. Scripts: `dev`, `typecheck`, `test` |
| `vite.config.ts` | Host `127.0.0.1`, port `ACCOUNTABLE_WEB_PORT` (5173) with `strictPort`, `/api` passed to `127.0.0.1` on `ACCOUNTABLE_API_PORT` (8000), `optimizeDeps` for the large libraries, and Vitest's settings |
| `tsconfig.json`, `index.html` | Strict TypeScript; the page |
| `src/main.tsx` | Fonts, styles, the query client, the router and the toasts |
| `src/App.tsx` | The routes inside the app shell |
| `src/styles/tokens.css` | Every colour, size, radius and shadow in the spec as CSS variables, taken from `docs/mockups/shared/tokens.css` without its Google Fonts import |
| `src/styles/global.css` | Base styles, the focus ring, the skip link and reduced motion |
| `src/api/client.ts` | The fetch wrapper: JSON, an `ApiError` carrying `errors` or `duplicate`, and noticing when the server can't be reached (Decision 19) |
| `src/api/keys.ts` | The query keys, and `refreshAfterChange()`, the one list of which queries each kind of change refreshes |
| `src/api/types.ts` | The API's response types |
| `src/components/` | Shared pieces only: `AppShell/` (with Sidebar and TopBar), Button, IconButton, Pill (Late, Overdue, Today and the statuses), StageMarker, Money, DateText, Field, Dialog, ConfirmDelete, Toasts, `DataTable/`, FilterButtons, SearchBox, Skeleton, EmptyState, ServerDownBanner, ChartPanel and Menu, each with a CSS Module |
| `src/features/organizations/` | `api.ts` (query hooks), `OrganizationsPage`, `OrganizationPage`, `OrganizationForm`, `schema.ts` |
| `src/features/contacts/` | `api.ts`, `ContactsPage`, `ContactPage`, `ContactForm`, `schema.ts` |
| `src/features/deals/` | `api.ts`, `DealsPage`, `DealPage`, `DealForm`, `StageControl`, `schema.ts` |
| `src/features/activities/` | `api.ts`, `Timeline`, `TimelineEntry`, `LogActivityForm`, `ActivityDialog`, `schema.ts` |
| `src/features/pipeline/` | `api.ts` (with `useMoveDeal`), `PipelinePage`, `Board`, `Column`, `DealCard`, `CardMenu`, `moves.ts` (moving a card in the cached board, and the totals), `announcements.ts` |
| `src/features/dashboard/` | `api.ts`, `DashboardPage`, `Hero`, `RevenueChart`, `FollowUps`, `PipelineBullets`, `DealsWonChart`, `Funnel`, `RecentActivity`, `summaries.ts` |
| `src/features/search/` | `api.ts`, `GlobalSearch` |
| `src/lib/` | Helpers used across features: `format.ts`, `dates.ts`, `table.ts` and `deletes.ts` |

Tests sit beside what they test, as `name.test.ts` or `name.test.tsx`.

### End-to-end tests: `e2e/`

| File | What it holds |
|---|---|
| `playwright.config.ts` | The installed Chrome (`channel: 'chrome'`), one worker, global setup and teardown |
| `support/servers.ts` | Uses `scripts/servers.mjs` to run the backend on port 8100 and Vite on port 5180 with the tests' own database, and restarts the backend for the restart test |
| `support/global-setup.ts`, `support/global-teardown.ts` | Seed the test database and start the servers, then stop them |
| `support/fixtures.ts` | Fails any test that logs a console error; `reseed()`; helpers to drag a card and to move it by keyboard |
| The spec files in Proof | One file per area |

### Docs

| File | Change |
|---|---|
| `docs/STATUS.md` | The one-time install of Node and uv for Mac, Windows and Linux in plain steps; how to run, reset and test; progress after each phase |
| `docs/spec.md` | The move endpoint's `after_id` (Decision 1) and the repository layout, both already made |
| `docs/plan.md` | This file |

`README.md` stays as it is (`docs/TECH_STACK.md`). `.gitignore` already ignores the database files.

## Order of work

### Code rules

These hold in every phase. They also keep the code ready for Day 4's checks (ESLint with accessibility rules, ruff, a complexity limit of 15, tsc, ty and 80% unit test coverage) and Day 5's move to Postgres on Supabase.

1. **Layers.** In the backend, `routes/` handles HTTP only, the modules below it hold the SQL, and nothing below `routes/` knows about HTTP. In the frontend, components show data and call hooks, while logic worth testing lives in plain `.ts` files with tests beside them: moves and totals, chart summaries, table filtering, form rules.
2. **Portable SQL.** Queries use SQLAlchemy Core expressions only, with no SQLite-only functions, and date maths happens in Python. Only `db.py` knows the database is SQLite.
3. **Small, typed functions.** No function goes over a cyclomatic complexity of 15. Python has type hints throughout, and TypeScript is strict.
4. **Tests never touch your data.** `db.py` reads the database path when it's first used, not on import. The pytest setup and the end-to-end setup both refuse to start unless the path is in a temporary folder. The seed command names the file it's about to replace, above its question.

### Decisions

These settle what the spec leaves open, so the build doesn't have to guess.

1. **Dropping a card last in a column.** BR-1 places a card before `before_id`, or at the top when it's empty, so there was no way to drop a card at the bottom. The move endpoint now takes `{stage, before_id, after_id}`. If `before_id` is set, the card goes just before that card. If only `after_id` is set, it goes just after that card. If neither is set, it goes to the top. The spec says this too.
2. **The clock.** All code gets today and now from `clock.py`, and only pytest fixes them.
3. **SQLite settings.** WAL mode and a 5-second busy timeout let `npm run seed` replace the data while the app runs (DATA-3), without blocking reads.
4. **Error messages.** Pydantic validators raise `ValueError` with the words the user sees. A handler for `RequestValidationError` turns each error into `{"errors": {field: message}}`, strips Pydantic's "Value error, " prefix, and gives type errors the field's own message. Each feature's `schema.ts` uses the same words:

   | Field | Message |
   |---|---|
   | A required name | "Enter a name." For contacts, "Enter a first name." |
   | Text that's too long | "Use 120 characters or fewer." (60 for contact names, 5,000 for notes and descriptions) |
   | An organization name in use | "Another organization already has this name: {name}." (409) |
   | Website | "Enter a web address like company.com." |
   | Email | "Enter an email like name@company.com." |
   | An email in use | "Another contact already uses this email: {name}." (409) |
   | A deal's organization | "Choose an organization." |
   | A deal's value | "Enter a whole number of dollars from $0 to $100,000,000." |
   | Probability | "Enter a whole percentage from 0 to 100." On Won or Lost: "Won and Lost have a fixed probability." |
   | Close date, follow-up date | "Enter a date." |
   | Main contact | "Choose a contact at {organization}." |
   | An activity's description | "Enter a description." |
   | When an activity happened | "Enter a date and time." |
   | Industry, status, stage, type | "Choose one from the list." |

5. **The main contact check (BR-4)** runs only when a save changes the main contact or the organization. So a deal keeps a main contact who has since moved to another organization (detail 5). A save that changes the organization without sending a main contact clears the main contact if they aren't at the new organization.
6. **Date windows.** "Due in the next 7 days" runs from today to 7 days from today, both included. The Won and Lost columns show close dates from 29 days ago to today.
7. **An activity stays on its record.** Editing it can change anything except the contact or deal it's logged on.
8. **Marking a follow-up done on the dashboard** leaves it in the list, struck through, with its button now reading "Undo", until the dashboard is next opened. The figures update at once (detail 12).
9. **The stage control on a deal's page** is a row of six stage buttons with their markers, as one radio group.
10. **Charts.** The revenue line and the deals-won bars use Recharts, with its accessibility layer. The bullet bars and the funnel are small React components in HTML and SVG. Their shapes are simple, and Recharts' own funnel draws trapezoids, not Mockup C's centred bars and bands.
11. **Table state in the address.** Each table's search, sort and filter live in the query string, replaced as you type, so a refresh and the Back button keep them (NAV-3).
12. **Accessibility checks** use `@axe-core/playwright` in the end-to-end tests, as well as the checks by hand.
13. **End-to-end tests run one at a time** (one worker), on a database the setup seeds. Files that change data reseed it first. Running them in parallel can come later.
14. **`dev.mjs` options.** It reads `ACCOUNTABLE_API_PORT` and `ACCOUNTABLE_WEB_PORT`, and takes `--no-open`, so a test can run it on spare ports. Users never need them.
15. **`npm test`** runs `scripts/test.mjs`, which runs `test:types` (`tsc --noEmit`), `test:unit` (Vitest), `test:api` (pytest) and `test:e2e` (Playwright) in turn. Each set runs even when one before it failed, so one run shows everything that's wrong. It ends with a summary of what passed and failed, and exits with 1 if anything failed. AGENTS.md says the same.
16. **Rounding expected revenue.** Python and TypeScript both work it out as (the sum of value × probability + 50) ÷ 100, rounded down. Python's `round` rounds halves to even and JavaScript's `Math.round` rounds them up, so without one formula the server's totals and the board's instant totals could differ by $1.
17. **Times** are stored in SQLite as UTC without a zone, and the API sends them with a `Z`.
18. **What a pipeline card is made of.** The card itself is a plain container. The deal's name is a link and also the card's drag handle: Enter follows the link to the deal, and Space picks the card up. The keyboard sensor's activator accepts only Space, and only on that link. The ⋯ button sits beside the link rather than inside it, so no control is nested in another, which axe reports as an error. A pointer drag can start anywhere on the card after 5 px. The whole card shows the focus ring when its link has the focus.
19. **When the server can't be reached.** A fetch that fails, or a 502, 503 or 504, or a 500 that isn't JSON from Vite's proxy, shows the spec's banner. The next request that succeeds hides it.
20. **Won this month's comparison** reads "Up 14% on November" or "Down 12% on November". When nothing was won last month, it reads "Nothing won in November".
21. **Which names the backend answers to.** Listening on `127.0.0.1` doesn't stop a web page from pointing its own name at this computer and then reading the API as its own site (DNS rebinding). The backend uses Starlette's `TrustedHostMiddleware` to answer only requests addressed to `localhost` or `127.0.0.1`, and refuses the rest with a 400. Vite already refuses other names by default. Vite's proxy passes on the `localhost:5173` it was asked for, and the pytest client uses `http://localhost`.

### Decided against

- **Bun instead of npm:** the course and Playwright work with npm and Node, and installs are a small part of the time this project takes.
- **A state library such as Redux or Zustand:** TanStack Query holds the server's data, and the rest is state inside components.
- **Tailwind or a component kit such as MUI:** the spec's CSS Modules and tokens keep the brand exact, and Radix gives behaviour without a look of its own.
- **@hello-pangea/dnd for the board:** its keyboard model matches PIPE-4 without extra work. But the spec chose dnd-kit, which is more widely used and more flexible, and whose keyboard sensor can match the same model.
- **Paging, sorting and filtering tables on the server:** loading every row once is quicker at a few thousand rows, as the spec says.
- **Fractional card positions** (keys that sort between two others, so a move changes one row): renumbering a column is simpler, and quick at this size.
- **Generating TypeScript types from FastAPI's OpenAPI:** it adds a build step to keep in step. Types are written by hand, and the end-to-end tests catch any drift.
- **Database migrations now:** `create_all` is enough for a database that starts fresh. Migrations come with the move to Supabase.
- **An API endpoint that only tests use to reset the data:** the tests run the real seed command, so the app has no back door.
- **Measuring speed on a production build:** users run the dev server, so that's what the speed tests measure.

### Phase 1: The skeleton and the one command

- Root `package.json` with the workspace, `pyproject.toml` and `.python-version`. Python packages are added with `uv add` and `uv add --dev`, never pip.
- `db.py` with the five tables from the spec's "Data model":
  - their indexes, including unique ones on `lower(name)` for organizations and `lower(email)` for contacts
  - check constraints for the fixed lists, and for an activity having exactly one of contact and deal
- `main.py`, `errors.py`, the `meta` route and the lifespan.
- The frontend:
  - Vite, React and strict TypeScript
  - `tokens.css` and `global.css`
  - the Fontsource weights: Instrument Sans 400, 500 and 600; Instrument Serif 400; JetBrains Mono 400 and 500
  - the shell as in Mockup C: the sidebar on the page background with the wordmark, five links and a white pill for the open page; the top bar with the search field, which opens nothing yet; "Skip to content" first; a route for every page, each empty for now
- `scripts/servers.mjs`: start the backend (`uv run uvicorn accountable.main:app --host 127.0.0.1 --port …`) and Vite (`npm run dev --workspace frontend`) with the given ports and database. On Windows, npm needs `shell: true`, and stopping uses `taskkill /T /F` to stop each process's children too.
- `scripts/dev.mjs`, with only Node's built-ins:
  1. Check for Node 24 or later and run `uv --version`. If either is missing, say what to install, point to `docs/STATUS.md` and stop.
  2. Run `npm install` if `node_modules/.package-lock.json` is missing or older than `package-lock.json`. Then run `uv sync`.
  3. If a port is in use, say "Port 5173 is in use. Accountable may already be running at http://localhost:5173." and stop.
  4. Start both servers through `servers.mjs`.
  5. Ask for `/api/meta` through Vite every 250 ms, for up to 60 seconds. When it answers, print the address and open the browser (`open`, `start` or `xdg-open`), unless `--no-open` is given.
  6. Ctrl+C, or either server stopping, stops both and exits.
- The test runners: Vitest in `frontend`, pytest at the root, and Playwright with `e2e/support/`. Each has one smoke test.
- **Done when** `npm run dev` opens the empty shell at http://localhost:5173 and `npm test` passes. Tests: `test_startup.py`, `test_meta.py` and the shell part of `navigation.spec.ts`.

### Phase 2: Records, rules and their API

- `schemas.py` with the messages in Decisions; the four record modules; `rules.py`; their routes, including `PATCH` and `POST /move` for deals.
- Lists return the extra fields the tables need:
  - organizations: their contact count, open deal count and open value
  - contacts: their organization's name
  - deals: the organization's and main contact's names, and `is_late`
- `change_stage(conn, deal_id, stage, *, before_id=None, after_id=None, at=None, place=True)` is the only code that changes a stage. Each of BR-1's five steps is its own small function.
  - `at` sets the time of the event, and the close date for Won and Lost, so the seed can replay history
  - `place=False` leaves positions for the seed to set once at the end
  - a move within the same stage only changes the place
- A new deal starts at New, or at the stage it's added in. Its close date is 30 days from today, it has its stage's usual probability, and it goes to the top of its column.
- Changing a contact's status adds a status event (BR-5).
- **Done when** these pass: `test_organizations.py`, `test_contacts.py`, `test_deals.py`, `test_stage_rules.py` and `test_activities.py`.

### Phase 3: Timelines, deletes, search, the pipeline and the dashboard API

- `timeline.py`:
  - each timeline is one `union_all` of activities and events, newest first by `occurred_at`, then by ID
  - `before` is an opaque cursor, and `limit` is 50
  - each entry carries its record (kind, ID and name), `editable`, `is_upcoming` and `is_overdue`
- `deletes.py`: the impact endpoints return the counts, and each delete runs in one transaction, in the order DEL-1 describes.
- `search.py`: case-insensitive `LIKE`, with `%` and `_` escaped. Contacts match on first name, last name, full name and email. It returns up to 5 of each kind, by name.
- `pipeline.py`: six columns, cards by position, Won and Lost within the 30-day window, and totals for each column and the board.
- `dashboard.py` (BR-7) returns, in one reply:
  - the four figures
  - the 12 months, with zeros for months with nothing won
  - the open pipeline by stage
  - the funnel, with the percentage carried on at each stage
  - the follow-ups
  - the 10 newest entries, with activities by `created_at` and events by `occurred_at`
  - the number of late deals, for the open pipeline panel's footer
- **Done when** these pass: `test_timelines.py`, `test_deletes.py`, `test_search.py`, `test_pipeline_api.py` and `test_dashboard.py`.

### Phase 4: Sample data and the reset command

- `seed/generator.py` follows the spec's "Sample data design":
  - a fixed random seed, and every date relative to `clock.today()`
  - each deal's history replayed through `change_stage` with back-dated times, and each record's `created_at` back-dated too
  - positions set at the end, each column by close date
- The normal data, in exact numbers so tests can rely on them:
  - 25 organizations across 10 industries
  - 80 contacts
  - 30 open deals (8 New, 8 Qualified, 7 Proposal, 7 Negotiation). Three are late, and the rest close over the next 4 months
  - 20 won and 10 lost deals spread over 12 months, with 4 won and 2 lost in the last 30 days, and lost deals reaching different furthest stages
  - customers: the main contacts of won deals, plus enough others to reach about a quarter of contacts
  - about 200 activities over 12 months, of all four types. Six follow-ups are due in the next 7 days, one of them today, and 3 are overdue. Older follow-ups are done, and 2 or 3 meetings are planned in the future
- The large data uses the same generator at 1,000 organizations, 3,000 contacts, 2,000 deals (about 400 open) and 10,000 activities. Names stay unique by combining the word lists, with a number where needed.
- The command:
  - prints the database file it's about to replace, then asks the spec's question; anything but `yes` prints "Cancelled. Nothing was changed."
  - `--yes` skips the question and `--size large` loads the large data
  - empties the tables and refills them in one transaction, then prints "Sample data loaded. Refresh your browser to see it."
- The lifespan loads the normal data into a new database (DATA-2).
- **Done when** `test_seed.py` passes, and `npm run dev` from a fresh clone lands on the app with data behind it.

### Phase 5: Frontend foundations

- `api/client.ts`, `api/keys.ts` and `api/types.ts`. Any change to an organization, contact, deal or activity refreshes the lists, the record, timelines, the pipeline and the dashboard, through `refreshAfterChange()`.
- The `lib/` helpers and their tests.
- The shared components:
  - Toasts that screen readers announce
  - ServerDownBanner (Decision 19)
  - Skeleton, shown only after 300 ms
  - Dialog on Radix: it keeps the focus, closes with Escape and returns the focus
  - ConfirmDelete: Cancel has the focus first, the delete button is in `--raspberry-strong`, and the words come from `lib/deletes.ts`
  - DataTable:
    - real `<table>` markup, with headings that stay in view
    - sortable headings as buttons with `aria-sort`
    - virtual rows, using spacer rows above and below so the markup stays a table
    - rows 44 px tall, with Edit and Delete icon buttons that have names and tooltips
    - "Showing 12 of 3,000 contacts"
- **Done when** the Vitest tests for `lib/`, DataTable and ConfirmDelete pass.

### Phase 6: Tables, forms, record pages and search

- The three table pages, with their toolbars and the first sort order from the spec.
- Forms in dialogs, with React Hook Form and Zod:
  - the server's errors go onto their fields, and the focus moves to the first one
  - a 409 shows its message with a link to the record that already exists
  - DealForm offers only the organization's contacts as main contact, and warns when changing the organization will clear the main contact
  - the probability can't be changed on Won or Lost
- Record pages as the spec's "Record pages" describes. After a delete, the page goes back to its table.
- The timeline:
  - the Log activity form at its top, where Ctrl+Enter saves
  - entries as the spec's "Timeline entries" describes, with a Done checkbox on follow-ups
  - Edit and Delete for logged activities only, and "Show more"
- GlobalSearch: cmdk in a dialog, opened by Ctrl+K or ⌘K from anywhere. It stops the browser using the shortcut too, as Firefox otherwise does. Results come 150 ms after the last key, grouped, and Enter opens one.
- The empty, loading and saved states for all of the above.
- The speed tests for tables and search, on the large data.
- **Done when** these pass: the form and search component tests, `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts`, `activities.spec.ts`, `search.spec.ts`, `navigation.spec.ts`, and the table and search tests in `perf.spec.ts`.

### Phase 7: The pipeline board

This is the riskiest phase (see Risks).

- As Mockup C and PIPE-1 to PIPE-7 describe, with each card built as Decision 18 says.
- dnd-kit:
  - one `DndContext`, with one `SortableContext` per column and `closestCorners` collision detection
  - a pointer sensor that starts after 5 px of movement, so a click still follows the link
  - a keyboard sensor that starts and drops on Space, cancels on Escape, and starts only from a card's link
  - a `DragOverlay` for the lifted card, with the column under it highlighted
  - announcements in the spec's words, written in `announcements.ts`
- On a drop, the board works out `before_id` or `after_id` from where the card landed, and sends nothing if the card didn't move.
- `useMoveDeal`:
  - it stops the pipeline queries and applies `moves.ts` to the cache, which updates the stage, the usual probability, the place and every total
  - if saving fails, it puts the cache back and shows "Couldn't move {deal}. It's back where it was."
  - either way, it then calls `refreshAfterChange()`
- The ⋯ menu (a Radix dropdown) has Open, Edit, Move to with the other stages, and Delete deal.
- Each column's "Add deal" opens DealForm with that stage set, and the new card goes to the top.
- The speed test for the board, on the large data.
- **Done when** the DealCard component test, `pipeline.spec.ts` and the board's test in `perf.spec.ts` pass.

### Phase 8: The dashboard

- As Mockup C, DASH-1 to DASH-8 and the spec's "Dashboard" screen describe.
- The Midnight hero holds the four figures and RevenueChart: a Recharts `ComposedChart` with a 14% area and a 2 px line. It takes its axis and grid colours from the tokens, and has its own tooltip and "Show as table".
- FollowUps: date blocks, the Overdue and Today pills, and Mark done with Undo (Decision 8).
- PipelineBullets with its legend and its footer of late deals.
- DealsWonChart: a `BarChart` with bars at most 24 px wide, 4 px rounded tops and labels on the busiest months.
- Funnel: centred bars joined by bands that say what share carried on.
- RecentActivity in two columns, with "2 hours ago" times and the full date in a tooltip.
- Each chart has its one-line summary from `summaries.ts`, and an empty state.
- The dashboard's data is fetched again on every visit (DASH-8).
- The speed test for the dashboard, on the large data.
- **Done when** the FollowUps component test, `dashboard.spec.ts` and the dashboard's test in `perf.spec.ts` pass, and the page matches `docs/mockups/c-spotlight-dashboard.png` by eye.

### Phase 9: Proof and finishing

- The remaining end-to-end tests: `run`, `persistence`, `reset`, `accessibility` and `layout`. Then fix what they find.
- `docs/STATUS.md`: the install steps for Mac, Windows and Linux, the three commands, and what's done.
- **Done when** `npm test` passes in full and the checks by hand in Proof are ready for the Test stage.

## Risks

The riskiest step is Phase 7, the pipeline board. The first two risks are about it.

1. **Drag and drop is the hardest part** (PIPE-3 to PIPE-6, A11Y-1). Several columns, keyboard moves, announcements, instant totals and putting a card back after a failed save all meet in one place. *Mitigation:* the maths in `moves.ts` is pure code with unit tests, and the board comes after an API that's already tested. The end-to-end helper drags in several small mouse moves, as dnd-kit needs, and keyboard moves have tests of their own. Speed on the large data is measured in this phase, not left to the end.
2. **One element that is a link, a drag handle and a keyboard target.** dnd-kit's defaults put a `button` role and its key handling on the whole card, which would nest the ⋯ button inside it and let Space on the menu pick the card up. *Mitigation:* Decision 18 keeps the link and the menu button side by side and accepts Space only on the link. A component test and axe check this.
3. **Tests could wipe your own data.** Every test run reseeds a database, and a wrong path would replace yours. *Mitigation:* code rule 4. The setups refuse to run outside a temporary folder, and the seed command names the file it's about to replace.
4. **The sample data's history must agree with the rules** (DATA-4). *Mitigation:* the generator replays every deal through `change_stage`, and `test_seed.py` checks the chain of stage events, `furthest_stage` and the customers. Setting positions once at the end also matters for speed: renumbering a large column on every replayed move would make the large data take minutes.
5. **Dates and time zones.** A date such as a close date moves back a day if it's read as UTC: `new Date('2026-12-15')` is December 14 in America. *Mitigation:* the frontend reads dates with date-fns `parseISO`, which treats them as local, and `dates.test.ts` checks it. The server's today is the computer's own date. Times travel in UTC with a `Z`. Tests fix the date, including month ends and the turn of the year.
6. **Two sets of totals.** The board works out its totals at once, and the server sends its own a moment later. If they're rounded differently, a figure flickers by $1. *Mitigation:* Decision 16, with the same test cases in Vitest and pytest.
7. **The speed targets in development mode.** Users run Vite's dev server and React's development build, which are slower than a production build, and Vite prepares its packages on the first visit. *Mitigation:* the speed tests visit each page once before measuring, and measure inside the page, from the action to the change on screen. They take the middle result of three tries. Tables are virtual and sort and filter in memory, and `optimizeDeps` lists the large libraries.
8. **The one command on Windows and Linux** (RUN-1) can't be tested on this Mac. On Windows, npm is `npm.cmd` and stopping a group of processes works differently. A newly installed uv may also not be found until a new terminal is opened. *Mitigation:* all the platform differences sit in `servers.mjs`, which the tests use on every run. `docs/STATUS.md` says to open a new terminal after installing. If another computer is available, try the command on it in the Test stage.
9. **Python 3.12 isn't on this Mac,** which has 3.13 and 3.14. *Mitigation:* `.python-version` makes uv download 3.12 at the first `uv sync`, which needs the internet once, like `npm install`.
10. **Resetting the data while the app runs.** If a connection holds a lock, the seed has to wait. *Mitigation:* WAL mode, the busy timeout and one short transaction. `reset.spec.ts` runs the seed while the test app is running.
11. **Validation in two places can drift apart:** Zod in the browser and Pydantic on the server. *Mitigation:* both use the words in Decisions, and Vitest and pytest each check them. The server always has the final say, and its errors always show.
12. **The brand's light colours** (A11Y-3). Sea Green and Marigold are too light for text, and the muted ink falls below AA on some column tints. *Mitigation:* the tokens follow the spec's colour table, and axe runs on every page.
13. **Rework for Day 4 and Day 5.** Day 4 adds a complexity limit, accessibility lint rules and 80% unit test coverage, and Day 5 moves to Postgres. Code that ignores them now would need reworking then. *Mitigation:* the code rules, and the component tests in Proof.
14. **Flaky end-to-end tests** from timing or data left over from another test. *Mitigation:* one worker, a reseed before files that change data, and waiting for elements rather than for fixed times. Slow and failing saves are made on purpose by intercepting requests.
15. **The size of the MVP** for one build session. *Mitigation:* every phase ends working and tested, so a build that stops part-way leaves finished pieces, and the next session carries on from the next phase.

## Proof

`npm test` runs all of these. Each line says what the test checks, and which requirement IDs or success criteria it covers (SC1 to SC10 are the intent's success criteria).

### Unit tests: Vitest

Logic in `frontend/src/lib/` and the features:

- `lib/format.test.ts`: money such as `$48,500` and `$0`, without cents (GEN-5); axis money such as `$50K` and `$1.2M`; counts such as "1 deal" and "3 deals"; percentages such as "25%".
- `lib/dates.test.ts`: "Dec 15" in the current year and "Jan 28, 2027" otherwise; times such as "3:30 PM"; "2 hours ago" within a day and a date after that; a date never shifts by a day; future times count as upcoming (TL-1).
- `lib/table.test.ts`: search across every text column, ignoring capitals (TBL-1); sorting both ways for text, numbers, dates and empty values (TBL-2); the counts on the Contacts status filter and the Deals stage filter, including Open (CON-2, DEAL-5); "Showing 12 of 3,000 contacts" (TBL-5).
- `lib/deletes.test.ts`: the delete question for each kind of record, with its counts, in the singular or plural, and with no line for a count of zero (DEL-1).
- `features/*/schema.test.ts`: each form's rules and messages match the table in Decisions (TBL-6, ORG-1, CON-1, DEAL-1, ACT-1).
- `features/pipeline/moves.test.ts`: expected revenue with Decision 16's rounding, on the same cases as pytest; totals for each column and the board, with only count and value for Won and Lost (PIPE-6); a move between columns, within a column, to the top, and before or after a card, with the usual probability set and every total updated; a move to the same place changes nothing.
- `features/pipeline/announcements.test.ts`: "Picked up Northwind renewal. Proposal, position 3 of 12." and the messages for moving, dropping and cancelling (PIPE-4).
- `features/dashboard/summaries.test.ts`: each chart's one-line summary (A11Y-6), the funnel's percentages, and Decision 20's comparison words.

Components, with Testing Library:

- `components/DataTable/DataTable.test.tsx`: heading buttons sort and set `aria-sort`; the row count line; Edit and Delete have names.
- `components/ConfirmDelete.test.tsx`: Cancel has the focus first; the words; Escape closes and returns the focus (A11Y-5).
- `features/organizations/OrganizationForm.test.tsx`: the server's errors appear under their fields and the focus moves to the first; a 409 shows a link to the existing organization (TBL-6).
- `features/search/GlobalSearch.test.tsx`: Ctrl+K and ⌘K open it; results are grouped; the arrow keys and Enter choose one (SRCH-1).
- `features/pipeline/DealCard.test.tsx`: Enter follows the link; the ⋯ button isn't inside the link; Space on the ⋯ button opens the menu and doesn't pick up the card; the Late badge and a probability set by hand show (PIPE-7).
- `features/dashboard/FollowUps.test.tsx`: overdue ones marked, soonest first; Mark done strikes one through and Undo brings it back (DASH-7, detail 12).

### Unit tests: pytest (`backend/tests/`)

- `test_startup.py`: the first start creates and seeds a new database and leaves an existing one alone (DATA-2); foreign keys and WAL are on; the app refuses a test database path outside a temporary folder; the API answers requests addressed to `localhost` and `127.0.0.1`, and refuses any other name (GEN-4, Decision 21).
- `test_meta.py`: the stages with their probabilities, statuses, activity types and industries.
- `test_organizations.py`: add and edit; the required-field and length messages; a duplicate name, ignoring capitals, returns 409 naming the existing organization (ORG-1, detail 18); `https://` is added to a website that lacks it; industry only from the list (detail 19); the list's contact count, open deal count and open value (ORG-2).
- `test_contacts.py`: first name required and last name optional, shown as "First Last" (detail 17); a valid email that's unique ignoring capitals, with a 409 naming the contact (CON-1); Lead for a new contact; saving without an organization; a status change adds "Status changed from Lead to Qualified" (BR-5, detail 16).
- `test_deals.py`: required fields and value limits (DEAL-1, detail 4); a new deal starts at New or the given stage, closing in 30 days, at the top of its column (PIPE-5, detail 7); the main contact rule, including a contact who moved organization staying on (BR-4, detail 5); late from the day after the close date (DEAL-4, BR-3).
- `test_stage_rules.py`, BR-1 in every case:
  - the usual probability (DEAL-2)
  - a probability set by hand is kept until the stage changes, and refused on Won and Lost (BR-2, detail 3)
  - Won and Lost set today's close date, and reopening a deal keeps it, showing late if it has passed (DEAL-3, detail 2)
  - `furthest_stage` rises, and Lost never raises it
  - winning makes the main contact a customer with one status event, adds none if they already are, and works without a main contact (DEAL-8)
  - a move within the same stage only changes the place
  - placing before a card, after a card and at the top, with positions renumbered from 0
  - the move endpoint, `PATCH` and the stage control all give the same result (DEAL-7, detail 1)
  - expected revenue rounds as Decision 16 says
- `test_activities.py`: logging on a contact or a deal, never both (ACT-1); the messages; editing, including marking done and back, with no timeline entry (detail 12); deleting; overdue from the day after the follow-up date, with one due today not yet overdue (detail 6).
- `test_timelines.py`:
  - the deal, contact and organization timelines hold exactly the entries BR-6 lists, each once (ORG-3, CON-3, DEAL-6)
  - a new main contact takes the deal's activities to their own timeline (detail 15)
  - stage changes aren't on a contact's timeline
  - newest first, with future entries marked upcoming (TL-1)
  - each entry names its record (TL-3)
  - 50 to a page, and a cursor for the rest (TL-4)
  - automatic entries can't be edited or deleted (TL-2, detail 13)
- `test_deletes.py`: the impact counts and the cascade for an organization, a contact, a deal and an activity, exactly as DEL-1 says; a failure part-way through leaves everything as it was (DEL-2).
- `test_search.py`: names containing the text, ignoring capitals; contacts by first name, last name, full name and email; up to 5 of each kind; `%` and `_` match only themselves (SRCH-1).
- `test_pipeline_api.py`: six columns in order with cards by position; Won and Lost hold close dates from 29 days ago to today only (PIPE-2); totals for each column and the board (PIPE-6).
- `test_dashboard.py`, with a fixed date and data made for each test:
  - the open pipeline's value and count, and expected revenue (DASH-1)
  - won this month and last month
  - follow-ups overdue and due, at the edges of the 7 days
  - 12 months by close date, with zeros for empty months (DASH-2, DASH-3)
  - open value by stage (DASH-4)
  - the funnel's window, values and percentages, with a lost deal counting up to its furthest stage (DASH-5)
  - the 10 newest entries, leaving out new records (DASH-6, detail 14)
  - follow-ups soonest first (DASH-7)
  - the late deal count
  - the same checks on the first day of a month and of a year
- `test_seed.py`:
  - the exact numbers in Phase 4, and at least one of every case DATA-4 asks for
  - dates move with today: data seeded on two different days has the same offsets (detail 22)
  - each deal's stage events run from New to its current stage, `furthest_stage` agrees with them, and won deals' main contacts are customers with status events
  - the same data on two runs, apart from dates
  - the command names the database file, cancels on anything but `yes`, replaces the data on `yes`, and skips the question with `--yes` (DATA-3)
  - `--size large` makes 1,000 organizations, 3,000 contacts, 2,000 deals and 10,000 activities

### End-to-end tests: Playwright (`e2e/`)

- `run.spec.ts` (SC1, RUN-1, DATA-2): `node scripts/dev.mjs --no-open` on spare ports and a new database starts the app, the dashboard shows the sample data, and Ctrl+C stops both servers.
- `navigation.spec.ts` (NAV-1 to NAV-3, A11Y-1):
  - the sidebar's links, with the open page marked, and the app opening on the Dashboard
  - every page and record has its own address
  - refresh and Back keep your place, including a table's search and sort
  - "Skip to content" comes first
  - it visits every page, so the console check covers them all
- `organizations.spec.ts`, `contacts.spec.ts` and `deals.spec.ts` (SC2, SC3, TBL-1 to TBL-6, DEL-1):
  - add each kind of record, find it with the table's search, sort by each heading, edit it and delete it
  - the form messages and the duplicate messages
  - a contact saved without an organization, and a deal refused without one
  - each delete dialog's words and counts, then exactly that effect
  - Contacts filtered by status and Deals by stage, with counts
  - each record's page shows its linked records, and an organization's timeline shows its contacts' and deals' entries
- `search.spec.ts` (SC2, SRCH-1): Ctrl+K and ⌘K open the search from any page; results are grouped, up to 5 of each kind; a contact is found by email; the arrow keys and Enter open the record's page.
- `activities.spec.ts` (SC5, ACT-1, ACT-2, TL-1 to TL-4):
  - log a note, call, email and meeting on a contact and on a deal; they show newest first, and Ctrl+Enter saves
  - a stage change appears on the deal's timeline, and a deal's activity on its main contact's timeline
  - winning a deal makes its main contact a customer, with "Status changed to Customer" on their timeline
  - a follow-up is marked done and back from the timeline
  - edit and delete an activity; a future one reads "Upcoming"
- `pipeline.spec.ts` (SC4, PIPE-1 to PIPE-7, DEAL-3, DEAL-7):
  - dragging a card to another column changes its stage and probability, and the Deals table shows both
  - dropping on Won sets today's close date
  - a card dropped higher, lower or last in its own column, or between two cards in another, stays there after a refresh
  - Space, the arrow keys and Space move a card, Escape cancels, and the screen reader text says where it is
  - "Move to" in the card's menu does the same
  - the totals change before the server answers (the request is held back), and a failed save puts the card back with a message (the request is made to fail)
  - a deal added in a column starts at that stage, at the top
  - late deals show a Late badge, and Won and Lost show only the last 30 days
- `dashboard.spec.ts` (SC5, SC6, ACT-3, DASH-1 to DASH-8):
  - every figure matches the records it comes from; both charts cover 12 months
  - marking a deal won and adding a follow-up change the figures
  - a new follow-up shows until it's marked done, Undo brings it back, and one marked done on a timeline leaves the dashboard
  - each chart can be shown as a table
  - follow-ups are soonest first, with overdue ones marked
- `persistence.spec.ts` (SC2, GEN-2): a change is still there after a refresh and after the backend restarts; while the backend is stopped, the banner says how to start it again.
- `reset.spec.ts` (SC2, DATA-3): with the app running, answering "no" to `npm run seed` changes nothing, and "yes" brings back the sample data.
- `accessibility.spec.ts` (SC8, A11Y-1 to A11Y-6):
  - axe finds no WCAG AA problems on any page, including the board with a card's menu open
  - the main tasks can be done with the keyboard alone, and focus is visible on every control
  - dialogs keep the focus, close with Escape and return the focus
  - late, overdue, stage and status always have a word or an icon
- `layout.spec.ts` (SC7, GEN-3): at 1280 px nothing scrolls sideways except the board. Screenshots of the dashboard and the pipeline are saved with the report, to compare with Mockup C's.
- `perf.spec.ts` (SC9, PERF-1 to PERF-3), on the large data. It grows a test with each phase that adds a page:
  - every page shows its data within 1 second
  - a table's search, sort and filter update within 100 ms
  - the top bar's results appear within 300 ms of the last key
  - a moved card's totals change at once
  - afterwards it loads the normal data again
- Every test fails if the browser logs a console error (`support/fixtures.ts`).

### Checks by hand, in the Test stage

- Compare the running app with Mockup C's screenshots, using Playwright, and fix what differs.
- Use every section and action as a salesperson would, in Chrome, Edge, Firefox and Safari (SC10).
- Move pipeline cards with the keyboard while VoiceOver is on.
