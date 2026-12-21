# How it's built

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Architecture

```
Browser: React app (Vite dev server, port 5173)
   │  /api/* is passed on to the backend by Vite
   ▼
FastAPI backend (Uvicorn, 127.0.0.1:8000)
   │  SQLAlchemy Core
   ▼
SQLite file: data/accountable.db
```

- The backend owns every rule: stage changes, probabilities, close dates, status changes, delete cascades, the dashboard's figures and the funnel. The frontend shows what the API returns. The one exception is the pipeline totals, which the frontend works out itself to update them at once (PIPE-6) and which use the same formula (Decision 16).
- In the backend, `routes/` handles HTTP only. The modules below it hold the queries and know nothing about HTTP. Queries use SQLAlchemy Core expressions with no SQLite-only functions, and date maths happens in Python, so only `db.py` knows the database is SQLite.
- In the frontend, components show data and call hooks. Logic worth testing, such as moves and totals, chart summaries, table filtering and form rules, lives in plain `.ts` files with tests beside them.
- Both servers listen on `127.0.0.1` only, and answer only requests addressed to `localhost` or `127.0.0.1`, so a web page can't reach the data by pointing its own name at this computer (DNS rebinding, Decision 21).
- The tests use ports 8100 and 5180 with their own database, so they can run while the app is open.

## Repository layout

```
package.json            scripts: dev, seed, test, check, format; frontend/ is a workspace
eslint.config.js, .prettierrc.json, .prettierignore, .gitleaks.toml
                        the checks' settings (Decision 23)
lefthook.yml            the git pre-commit hook (Decision 24)
.github/workflows/ci.yml
                        CI: gitleaks, then npm run check:quick, on every push (Decision 25)
.claude/settings.json, .claude/hooks/
                        Claude Code's hooks: the checks when it stops, and .env kept safe (Decision 24)
.claude/agents/         the reviewer and ui-check subagents (Decision 28)
.claude/skills/brand/   the brand skill: Accountable's fonts, colours and tone, for any UI work
.mcp.json               the Playwright MCP server, which ui-check drives (Decision 28)
pyproject.toml, uv.lock, .python-version
scripts/dev.mjs         the one command (Node built-ins only)
scripts/servers.mjs     starts and stops both servers, for dev.mjs and the tests
scripts/steps.mjs       runs npm scripts in turn, then a summary, for test.mjs and check.mjs
scripts/test.mjs        npm test: every set of tests
scripts/check.mjs       npm run check and check:quick: the checks, then the tests
scripts/check-citations.mjs
                        npm run check:citations: code cites the spec, not a change's plan (Decision 23)
backend/accountable/
  main.py               FastAPI app, error handlers and routers
  db.py                 engine, tables, connection setup
  clock.py, meta.py     today and now; stages, statuses, activity types, industries
  errors.py, schemas.py errors, and Pydantic request and response models
  routes/               one router per area, HTTP only
  organizations.py, contacts.py, deals.py, activities.py
                        reading and writing each kind of record
  rules.py              stage changes, status changes, late and overdue
  deletes.py            delete impact and cascades
  timeline.py           timeline queries and rollups
  search.py, pipeline.py, dashboard.py
                        search, the board's columns, dashboard figures and funnel
  seed/                 sample data generator and the seed command
backend/tests/          pytest
frontend/src/
  api/                  fetch client, query keys and what each change refreshes, types
  components/           buttons, badges, dialogs, data table, money and date formats
  features/             one folder per area, with its pages, forms, query hooks and logic
  lib/                  formatting, dates, table search and sort, delete messages, the colour
                        mode (theme.ts) and contrast maths (contrast.ts)
  styles/               tokens.css (brand variables, light and dark) and its test, global.css
e2e/                    Playwright Test, with the installed Chrome; support/ starts the servers
data/                   the database (ignored by git)
docs/                   spec.md (the spec's summary and index), TECH_STACK.md, STANDARDS.md, STATUS.md,
                        REVIEW.md, IMPROVE.md and mockups/
docs/specs/             the spec's area files, one per area
docs/changes/<branch>/  each change's intent.md and plan.md
```

## API

All the endpoints are under `/api` and use JSON.

| Endpoint | What it does |
|---|---|
| `GET /api/meta` | Stages with their usual probabilities, statuses, activity types and industries: one source for both ends |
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
| `GET /api/search?q=` | Up to 5 organizations, contacts and deals |

- A form error returns `422` with `{"errors": {"field": "message"}}`, in the words shown to the user (Decision 4).
- A duplicate returns `409` with the message and the existing record (`{"kind", "id", "name"}`), so the form can link to it.
- A missing record returns `404`.
- A request addressed to any name other than `localhost` or `127.0.0.1` returns `400` (Decision 21).
- `PATCH /api/deals/{id}` with a new stage goes through BR-1.

## Frontend

- **Libraries:** these are popular and maintained, as the tech stack asks.
  - React Router for pages.
  - TanStack Query to fetch, cache and update optimistically.
  - TanStack Table with TanStack Virtual for tables of thousands of rows.
  - dnd-kit, core and sortable, for the board, with its keyboard sensor and screen reader announcements.
  - Recharts for the revenue line and the deals won bars, with its accessibility layer. The bullet bars and the funnel are small React components in HTML and SVG (Decision 10).
  - Radix UI primitives for dialogs, alert dialogs, menus, selects, tooltips, toasts and checkboxes.
  - cmdk for the Ctrl+K search.
  - React Hook Form with Zod for forms.
  - date-fns for dates and lucide-react for icons.
  - Fontsource for the fonts.
- **Data:** tables load all their rows once, then search and sort in the browser. At a few thousand rows this is quicker than asking the server each time. After any change, the queries it affects are refreshed, from one list in `api/keys.ts`.

## Decisions

- **Decision 21. Which names the backend answers to.** Listening on `127.0.0.1` doesn't stop a web page from pointing its own name at this computer and then reading the API as its own site (DNS rebinding). The backend uses Starlette's `TrustedHostMiddleware` to answer only requests addressed to `localhost` or `127.0.0.1`, and refuses the rest with a 400. Vite refuses other names by default. Vite's proxy passes on the `localhost:5173` it was asked for, and the pytest client uses `http://localhost`.
