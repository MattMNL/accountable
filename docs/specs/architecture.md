# How it's built

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Architecture

```
Browser: React app (Vite dev server on port 5173, or the built pages)
   │  /api/* with the person's token          │  sign-in, with the publishable key
   ▼                                           ▼
FastAPI backend (Uvicorn)                  Supabase Auth (local mode: the backend's /auth/v1)
   │  checks the token against Supabase's published keys, once fetched
   │  SQLAlchemy Core
   ▼
Postgres on Supabase (local mode and the tests: SQLite file data/accountable.db)
```

- **Where it runs** (AUTH-6):
  - `npm run dev`: Vite on `localhost:5173` passes `/api` on to the backend on `127.0.0.1:8000`, which uses Supabase.
  - `npm run dev:local`: the same, but on the SQLite file, and Vite also passes `/auth` on, where the backend signs in the test user.
  - `npm start` and Render: one server, FastAPI, serves the API and the built pages from `frontend/dist`, using Supabase (Decision 36).
- The backend owns every rule: stage changes, probabilities, close dates, status changes, delete cascades, the dashboard's figures and the funnel. The frontend shows what the API returns. The one exception is the pipeline totals, which the frontend works out itself to update them at once (PIPE-6) and which use the same formula (Decision 16).
- The code of each business area, today the CRM, the products and the company's settings, is in a folder of its own on both sides, and what every area needs is at the top level (Decision 47).
- In the backend, `routes/` handles HTTP only. The modules beside it hold the queries and know nothing about HTTP. Queries use SQLAlchemy Core expressions that work on both databases, and date maths happens in Python, so only `db.py` and the migrations know which database it is. Where the two differ, `db.py` hides it, such as `fold()` for case (Decision 35).
- Every router but `/api/config` and local mode's `/auth/v1` needs `auth.current_user`, which checks the token and gives the person to the routes that record who did something (AUTH-1, WHO-1).
- In the frontend, components show data and call hooks. Logic worth testing, such as moves and totals, chart summaries, table filtering and form rules, lives in plain `.ts` files with tests beside them.
- On a computer, both servers listen on `127.0.0.1` only, and answer only requests addressed to `localhost` or `127.0.0.1`, so a web page can't reach the data by pointing its own name at this computer (DNS rebinding, Decision 21). On Render the backend also answers its own onrender.com address.
- The end-to-end tests use ports of their own, from 26600 up, and their own database, in local mode, so they can run while the app is open, and in several worktrees at once (Decision 48), and never reach Supabase.

## Repository layout

```
package.json            scripts: dev, dev:local, build, start, seed, empty, test, check, format;
                        frontend/ is a workspace
.env.example            the names of Supabase's three settings, which go in the git-ignored .env
render.yaml             the Render service (Decision 36)
eslint.config.js, .prettierrc.json, .prettierignore, .gitleaks.toml
                        the checks' settings (Decision 23)
lefthook.yml            the git pre-commit hook (Decision 24)
.github/workflows/ci.yml
                        CI: gitleaks, then npm run check:quick, on every push (Decision 25)
.claude/settings.json, .claude/hooks/
                        Claude Code's hooks: the checks when it stops, and .env kept safe (Decision 24)
.claude/agents/         the reviewer, ui-check and ios-check subagents (Decision 28)
.claude/skills/brand/   the brand skill: Accountable's fonts, colours and tone, for any UI work
.mcp.json               the Playwright MCP server, which ui-check drives (Decision 28)
pyproject.toml, uv.lock, .python-version
scripts/dev.mjs         the one command, npm run dev and dev:local (Node built-ins only)
scripts/start.mjs       npm start: the built app, as Render runs it
scripts/servers.mjs     starts and stops both servers, and checks the settings, for dev.mjs, start.mjs
                        and the tests
scripts/steps.mjs       runs npm scripts in turn, then a summary, for test.mjs and check.mjs
scripts/current-run.mjs keeps two runs of the checks in one folder from overlapping (Decision 23)
scripts/turns.mjs       lets the tests of several worktrees share the computer (Decision 48)
scripts/test.mjs        npm test: every set of tests
scripts/check.mjs       npm run check and check:quick: the checks, then the tests
scripts/ios.mjs         npm run ios: the app in Safari on a simulated iPhone and iPad (Decision 46)
scripts/check-citations.mjs
                        npm run check:citations: code cites the spec, not a change's plan, and each ID is
                        defined once (Decision 23)
backend/accountable/
  main.py               FastAPI app, error handlers, the names it answers to, and routers
  settings.py           the mode and Supabase's settings (AUTH-6)
  db.py                 engine, the users table, connection setup, and comparing text: fold() and
                        contains()
  migrations/           Alembic's env.py and the migrations in versions/ (Decision 33)
  auth.py               checks a request's token and gives its person (AUTH-1, Decision 29)
  local_auth.py         local mode's sign-in, for the test user (Decision 30)
  users.py              people, their names and "Sample data" (AUTH-5, Decision 32)
  who.py                who added and last changed a record: the columns, a save's values and the
                        names in the replies (WHO-1, WHO-2)
  static.py             serves the built frontend (Decision 36)
  clock.py              today and now
  changes.py            what a save changes, so one that changes nothing changes no one (detail 27)
  errors.py, schemas.py the errors any area can give, and the checks on what's sent
  routes/               /api/config
  seed/                 the seed and empty commands, and every area's sample data at once (data.py)
  crm/                  the CRM (Decision 47)
    tables.py, meta.py  its tables; stages, statuses, activity types, industries
    errors.py, schemas.py
                        its own errors, and its Pydantic request and response models
    routes/             its routers, HTTP only
    organizations.py, contacts.py, deals.py, activities.py
                        reading and writing each kind of record
    rules.py            stage changes, status changes, late and overdue
    deletes.py          delete impact and cascades
    timeline.py         timeline queries and rollups
    search.py, pipeline.py, dashboard.py
                        search, the board's columns, dashboard figures and funnel
    seed/               the sample data generator
  products/             the products (Decision 47): their table, errors, schemas, routes, reading and
                        writing, search and sample data
  company/              the company's settings (Decision 47): their table, checks and errors, reading
                        and saving them, the made-up company's, and their route
backend/tests/          pytest
frontend/src/
  App.tsx               the pages and their addresses, from every area
  api/                  fetch client, refreshing queries, and the types every area's records share
  auth/                 the session and the sign-in screen
  components/           buttons, badges, dialogs, asking before a delete, form fields and the errors
                        beside them, data table and its cards, money and date formats
  lib/                  formatting, dates, table search and sort, form checks and a save's errors,
                        each kind of record's addresses (paths.ts), the colour mode (theme.ts), the
                        language (language.ts), the layout (screen.ts), telling a double click from
                        two presses (clicks.ts) and contrast maths (contrast.ts)
  crm/                  the CRM (Decision 47): a folder each for organizations, contacts, deals,
                        activities, the pipeline, the dashboard and the search, with its pages,
                        forms, query hooks and logic
    api/                its query keys and what each change refreshes, and its types
    components/         its stage markers and pills
    lib/                its fixed lists, table filters and delete messages
  products/             the products (Decision 47): their pages, form, query hooks and logic
  company/              the company's settings (Decision 47): the page, its form's checks and its
                        query hooks
  locales/              the catalogues: every text in English, Dutch and Spanish (Decision 42)
  styles/               tokens.css (brand variables, light and dark) and its test, global.css, and
                        the test of the layouts' sizes (Decision 38)
e2e/                    Playwright Test, with the installed Chrome; support/ starts the servers
data/                   the database (ignored by git)
docs/                   spec.md (the spec's summary and index), TECH_STACK.md, STANDARDS.md, STATUS.md,
                        REVIEW.md, IMPROVE.md and mockups/
docs/specs/             the spec's area files, one per area
docs/changes/<branch>/  each change's intent.md and plan.md
```

## API

All the endpoints are under `/api` and use JSON. Every one but `/api/config` needs `Authorization: Bearer` and the signed-in person's token (AUTH-1).

| Endpoint | What it does |
|---|---|
| `GET /api/config` | Open while signed out: the mode, and in Supabase mode Supabase's address and publishable key (Decision 31) |
| `GET /api/meta` | Stages with their usual probabilities, statuses, activity types and industries, with their English names: one source for both ends |
| `GET /api/organizations` | Every organization, with its contact count, open deal count and open value |
| `POST /api/organizations`, `PATCH /api/organizations/{id}` | Create or edit one |
| `GET /api/organizations/{id}` | One organization with its contacts and deals |
| `GET /api/organizations/{id}/delete-impact` | The counts for the delete dialog |
| `DELETE /api/organizations/{id}` | Delete it under DEL-1 |
| `GET /api/organizations/{id}/timeline?before=&limit=50` | One page of its timeline |
| The same six for `/api/contacts` and `/api/deals` | Contacts include their organization's name, and deals include the organization's and main contact's names and `is_late` |
| `POST /api/deals/{id}/move` | `{stage, before_id, after_id}`, which runs BR-1 and returns the changed deals |
| `GET /api/pipeline` | The six columns with their cards in order and their totals |
| `POST /api/activities`, `PATCH /api/activities/{id}`, `DELETE /api/activities/{id}` | Log, edit (including `done`) and delete activities |
| `GET /api/dashboard` | Every dashboard figure in one reply |
| `GET /api/products` | Every product, archived ones included: the page filters them |
| `GET /api/products/{id}` | One product |
| `POST /api/products`, `PATCH /api/products/{id}` | Create or edit one, with its price in cents (Decision 49). `is_active` archives or restores it. There's no `DELETE` (PROD-5) |
| `GET /api/search?q=` | Up to 5 organizations, contacts, deals and active products |
| `GET /api/settings` | The company's settings, with who last changed them and when (SET-4) |
| `PATCH /api/settings` | Change any of them: one that's left out stays as it is, and `null` clears one, except the name |
| `/auth/v1/token`, `/auth/v1/user`, `/auth/v1/logout` | Local mode only: the test user's sign-in, as Supabase Auth answers it (Decision 30) |

- Records carry `created_by_name` and `updated_by_name`, and timeline entries `by_name` (WHO-2).
- A request without a valid token returns `401` with "Sign in to continue.". If Supabase's keys can't be fetched, `503` (Decision 29).
- Every error about a record, a form or the sign-in has its words in English and a code, which the page turns into the chosen language (Decision 43). The `404` for an address the app doesn't have has only its words, because the page never asks for one.
- A form error returns `422` with `{"errors": {"field": "message"}, "codes": {"field": {"code": "too_long", "limit": 120}}}` (Decision 4).
- An error about the whole request, a `401`, `404` or `503`, returns `{"detail": "Deal not found.", "code": {"code": "deal_not_found"}}`.
- A duplicate returns `409` with the message and the existing record (`{"kind", "id", "name"}`), so the form can link to it.
- A missing record returns `404`.
- A request addressed to any name other than `localhost`, `127.0.0.1` or, on Render, the service's own address returns `400` (Decision 21).
- On `npm start` and Render, any other address that isn't found, apart from `/api`, `/auth` and `/assets`, gets the page, so React Router draws it (Decision 36).
- `PATCH /api/deals/{id}` with a new stage goes through BR-1.

## Frontend

- **Libraries:** these are popular and maintained, as the tech stack asks.
  - React Router for pages.
  - TanStack Query to fetch, cache and update optimistically.
  - TanStack Table with TanStack Virtual for tables, and lists of cards, of thousands of rows.
  - dnd-kit, core and sortable, for the board, with its mouse, touch and keyboard sensors and screen reader announcements (Decision 40).
  - Recharts for the revenue line and the deals won bars, with its accessibility layer. The bullet bars and the funnel are small React components in HTML and SVG (Decision 10).
  - Radix UI primitives for dialogs, alert dialogs, menus, selects, tooltips, toasts and checkboxes.
  - cmdk for the Ctrl+K search.
  - React Hook Form with Zod for forms.
  - i18next with react-i18next for the texts in each language (Decision 42).
  - date-fns to work out dates, the browser's `Intl` to write them (Decision 44), and lucide-react for icons.
  - Fontsource for the fonts.
  - auth-js, the part of supabase-js that signs people in, to sign in, keep and refresh the session, and sign out, in both modes (AUTH-4). The app uses nothing else of Supabase's in the browser.
- **Data:** tables load all their rows once, then search and sort in the browser. At a few thousand rows this is quicker than asking the server each time. After any change, the queries it affects are refreshed, from a list in each area, such as the CRM's in `crm/api/keys.ts`. A change to a product refreshes the products and the top bar's search. Saving the company's settings changes only those, from the save's own answer.

## Decisions

- **Decision 21. Which names the backend answers to.** Listening on `127.0.0.1` doesn't stop a web page from pointing its own name at this computer and then reading the API as its own site (DNS rebinding). The backend uses Starlette's `TrustedHostMiddleware` to answer only requests addressed to `localhost` or `127.0.0.1`, and refuses the rest with a 400. On Render it also answers the address Render gives it in `RENDER_EXTERNAL_HOSTNAME`. Vite refuses other names by default. Vite's proxy passes on the `localhost:5173` it was asked for, and the pytest client uses `http://localhost`.
- **Decision 36. Render.** `render.yaml` describes one web service on Render's free plan, with the Python runtime: its build runs `uv sync`, `npm ci` and `npm run build`, and it starts uvicorn on `0.0.0.0` and Render's `PORT`. FastAPI serves the API and the built frontend (`static.py`): the files in `/assets`, and `index.html` for any other page address. Browsers keep a file in `/assets` for a year, because its name changes with its content. They ask for `index.html` again on each visit, so it always names the newest files. Migrations run as it starts (Decision 33). Its three Supabase settings are entered in Render's dashboard and never written in the file. The free plan sleeps after 15 minutes without a visit and takes about a minute to wake, and Supabase's free plan pauses a project after a week without use.
- **Decision 45. Only the charts load on their own.** Recharts is a little over a quarter of the app's JavaScript, and only two charts on the dashboard use it. So the build puts what draws them in a file of its own (`crm/dashboard/drawnCharts.ts`, loaded through `lazyCharts.ts`), which the dashboard asks for beside its figures. The pages aren't split up as well: tried on a slow connection, a file for each page was slower, because the page's own code was one more thing to wait for before its data could be asked for. `build.test.ts` builds the app and checks PERF-4's limits.
- **Decision 47. Business areas.** Accountable grows from a CRM into a system with more business areas, such as invoices. Each area's code is in one folder on each side, `backend/accountable/<area>/` and `frontend/src/<area>/`. Today there are three: `crm/`, `products/` and `company/`, which has the company's settings.
  - The top level holds what any area needs, and imports no area. Only the files that put the app together do: `main.py`, `migrations/env.py` and `seed/data.py` in the backend, and `App.tsx` in the frontend.
  - A later area, such as invoices, may import `company/` for the settings. No other area imports `crm/`. Code in `crm/` that a second area needs moves to the top level. What only the CRM needs stays in `crm/`, its fixed lists, its search and its dashboard included.
  - The CRM may import `products/`, never the other way round. The top bar's search does: it stays in `crm/` and gets the products it shows from `products/`.
  - The top level's `metadata` has every area's tables, `add_field_problems` in `schemas.py` takes an area's own message for each of its fields, and `lib/paths.ts` lists every area's kinds of record. The app shell gets the search from `App.tsx`.
  - The tests and their helpers may import any area. `backend/tests/test_layout.py` and `frontend/src/layout.test.ts` check these rules. Any new folder at the top level counts as an area, unless the test lists it as shared.
