# Plan: sign-in, search and a user menu

The intent is `docs/changes/multi-user/intent.md`. The work runs in three phases. Within a phase, the parts run side by side, each in its own files.

## Files that change

Each file is in exactly one part. The lead agent does parts A and K, and each other part can go to an agent of its own. "(new)" marks a new file.

### Phase 1: sign-in and the database

**A. Settings and dependencies** (lead, before the other parts)
- `pyproject.toml` and `uv.lock` gain three packages:
  - psycopg[binary], the Postgres driver SQLAlchemy needs
  - alembic, to run the migrations at start on both databases
  - PyJWT[crypto], to check Supabase's tokens against its published keys, with no call to Supabase on each request
- `frontend/package.json` and `package-lock.json` gain @supabase/supabase-js, which signs in, keeps and refreshes the session, and signs out
- `.env.example` (new): the names of the three settings, with no values
- `backend/accountable/settings.py` (new): reads the settings and the mode, `supabase` or `local`, and names any missing setting
- `backend/tests/test_settings.py` (new)
- No dotenv package: uvicorn's `--env-file` already reads .env.

**B. Database**
- `backend/accountable/db.py`:
  - the engine comes from DATABASE_URL, or from the SQLite file in local mode and in the tests
  - SQLite's PRAGMAs and its BEGIN IMMEDIATE run on SQLite only
  - a `users` table
  - `created_by` and `updated_by` on organizations, contacts, deals and activities, and `created_by` on events
  - `fold()`, a case fold that behaves the same on both databases, for phase 2
- `backend/accountable/migrations/` (new): `env.py` and two migrations:
  - `0001_initial.py`: today's tables
  - `0002_users.py`: users, the sample-data user and the new columns, plus row-level security on every table on Postgres
- `backend/accountable/users.py` (new): the "Sample data" user, saving a person from their token, and their name: the display name, or else the part of the email before the @
- `backend/tests/test_migrations.py` (new) and `backend/tests/test_users.py` (new)

**C. Backend sign-in**
- `backend/accountable/auth.py` (new): `current_user` checks the Bearer token's signature, expiry, audience and issuer, and returns the user
- `backend/accountable/local_auth.py` (new): local mode only. It answers the Supabase Auth endpoints the browser uses, for one test user, and signs tokens with a key made at start.
- `backend/accountable/routes/config.py` (new): `GET /api/config`, the one route open while signed out. It gives the mode, and in Supabase mode the URL and the publishable key.
- `backend/accountable/main.py`:
  - every other router requires `current_user`
  - at start, migrations run, then the sample data loads into a new database
  - the Render host is allowed
  - the built frontend is served through `static.py`
- `backend/tests/conftest.py` and `helpers.py`: the test client is signed in by default, with a key made once per run
- `backend/tests/test_auth.py` (new), `test_local_auth.py` (new) and `test_startup.py`

**D. Who did it, in the backend**
- In `backend/accountable/`: `organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `rules.py`, `timeline.py` and `schemas.py` take the user's ID, set who added and who changed a record, and return their names. Events record who made them.
- `routes/organizations.py`, `contacts.py`, `deals.py`, `activities.py` and `pipeline.py` pass the current user down
- `seed/generator.py` marks the sample data as added by "Sample data". `seed/__main__.py` keeps to the local SQLite file.
- Their tests: `test_organizations.py`, `test_contacts.py`, `test_deals.py`, `test_activities.py`, `test_stage_rules.py`, `test_timelines.py` and `test_seed.py`

**E. Sign-in, in the frontend**
- `frontend/src/features/auth/` (new): `session.ts`, `SignInPage.tsx` with its CSS module, `RequireSignIn.tsx`, and their tests
- `frontend/src/App.tsx` and `App.test.tsx`: every page requires sign-in, then returns to the address that was asked for
- `frontend/src/api/client.ts` and `client.test.ts`: send the token, and sign out on a 401
- `frontend/src/main.tsx` and `main.test.tsx`: the test stops importing the whole app, so it runs in under a second
- `frontend/src/test/render.tsx`, `fetch.ts` and `setup.ts`: tests render signed in
- `frontend/vite.config.ts`: passes `/auth` on to the backend, for local mode

**F. Who did it, in the frontend**
- `frontend/src/api/types.ts` and `frontend/src/test/records.ts`
- `frontend/src/components/AddedBy.tsx` (new) and its test
- The tables and record pages for organizations, contacts and deals in `features/`, with their tests: an "Added by" column, and "Added by" and "Last changed by" in Details
- `features/activities/TimelineEntry.tsx`, `Activity.module.css` and `Timeline.test.tsx`: who made each entry

**G. Running and deploying**
- `scripts/dev.mjs`, `servers.mjs` and `servers.d.mts`:
  - `npm run dev` stops if a setting is missing, names it, and passes .env to the backend
  - `npm run dev:local` runs local mode on the SQLite file
- `scripts/start.mjs` (new) and `package.json`: the scripts `dev:local`, `build` and `start`
- `render.yaml` (new): one free web service, with the three settings marked to be entered in Render
- `backend/accountable/static.py` (new) and `backend/tests/test_static.py` (new): serve the built frontend, answering any page address with `index.html`

**H. End-to-end tests for sign-in and who did it**
- `e2e/support/servers.ts`, `global-setup.ts`, `fixtures.ts`, `api.ts` and `tables.ts`, and `e2e/playwright.config.ts`:
  - the servers run in local mode with no Supabase settings
  - the tests sign in once and save the session
  - any request that leaves this computer fails the test
- `e2e/auth.spec.ts` (new), `e2e/who.spec.ts` (new), `persistence.spec.ts`, and `run.spec.ts`, which now runs `npm run dev:local`

### Phase 2: search

**I. Search**
- `backend/accountable/search.py`: uses `db.fold()` in place of `lower()`
- `backend/tests/test_search.py` and `e2e/search.spec.ts`

### Phase 3: the user menu

**J. The user menu**
- `frontend/src/components/AppShell/`:
  - `UserMenu.tsx` (new) and its test
  - `TopBar.tsx`, `Sidebar.tsx`, `AppShell.module.css` and `AppShell.test.tsx`
  - `ThemeSwitch.tsx` is deleted
- `frontend/src/components/Menu.tsx` and `Menu.module.css`: radio items
- `frontend/src/lib/theme.ts` and `theme.test.tsx`: light, dark or system
- `frontend/src/lib/initials.ts` (new) and its test
- `frontend/index.html`: applies System before the page is drawn
- `e2e/menu.spec.ts` (new), `theme.spec.ts`, `layout.spec.ts` and `accessibility.spec.ts`

### At the end of every phase

**K. The spec and the harness's docs** (lead, from the parts' reports)
- `docs/spec.md` and `docs/specs/`:
  - a new `sign-in.md` for sign-in, users and who did what
  - updates to general, dark mode (which becomes the theme), data, architecture, harness, tables, organizations, contacts, deals, activities, search, accessibility and visual design
- `docs/TECH_STACK.md`, `docs/STATUS.md` and `AGENTS.md`
- `.claude/agents/ui-check.md`: start `npm run dev:local`, sign in as the test user, and change the theme from the menu

## Order of work

**Phase 1: sign-in and the database**
1. The lead does part A, then fixes what the parts share:
   - `settings.get()` and `users.SAMPLE_USER_ID`
   - `auth.current_user`, which returns `User(id, email, name)`
   - the API's `created_by_name` and `updated_by_name`, and the timeline's `by_name`
   - `/api/config`, and what `session.ts` exports
2. Parts B to H run side by side. D and F build on what B and C share, and H runs once E and G are in.
3. The lead does part K, runs `npm run check` and tries `npm run dev:local`.
4. You, in Supabase:
   - check that the project signs its tokens with asymmetric keys
   - add the team, with display names
   - put the session pooler URL and the publishable key in .env
5. The lead runs `npm run build && npm start` against Supabase (criterion 6). Its first start loads the sample data.

**Phase 2: search**
6. Part I, then the lead does part K and runs `npm run check`.

**Phase 3: the user menu**
7. Part J, then the lead does part K, runs `npm run check` and runs ui-check in light and dark mode.

**Then:** the reviewer, the fixes, `docs/IMPROVE.md` and the merge. You create the Render service from `render.yaml`, enter the three settings, and sign in at its onrender.com address.

## Risks

1. Local mode in production would let anyone in. The backend refuses to start in local mode unless the database is SQLite and the server is on this computer, and a test checks it.
2. Criterion 2 says every API route refuses a signed-out request, but `/api/config` must answer one. Without it, the sign-in screen can't find Supabase. It holds only what the page shows anyway.
3. A Supabase project still on the legacy JWT secret publishes no keys, so every token would be refused. Step 4 checks the project's JWT keys first, and the plan never needs the secret.
4. Supabase lets the publishable key read and write the `public` schema. Migration 0002 turns on row-level security with no policies on every table. The backend's own database role isn't bound by it.
5. Render's free plan reaches the internet over IPv4 only, and Supabase's direct connection is IPv6. So the app uses the session pooler URL, a small pool and `pool_pre_ping`.
6. One Render service must build with Node and run Python with uv. Check Render's docs at step 5. If its Python runtime can't do both, use a Dockerfile, which the free plan runs too.
7. The free plans go to sleep. Render sleeps after 15 idle minutes and takes about a minute to wake. Supabase pauses a project after a week. The spec will say so.
8. The tests run only on SQLite, so most Postgres differences show up only at step 5. pytest compiles the migrations and search for Postgres. The known differences:
   - SQLite's `lower()` changes only A to Z, which `fold()` fixes
   - BEGIN IMMEDIATE exists only in SQLite
   - two people moving cards in one column need row locks on Postgres: `with_for_update` in BR-1
   - boolean defaults in the migrations
9. The local SQLite file predates migrations, so the app marks it as at 0001 and then upgrades it. To add a required column linked to users, SQLite rebuilds the table, which can drop the `lower()` indexes. Migration 0002 recreates them, and a test checks.
10. `npm run seed` could wipe the team's data. It keeps to the local file, and Supabase gets the sample data only on its first start.
11. A test, or a test that starts `npm run dev`, could read .env and reach Supabase. To stop that:
    - the test servers get no Supabase settings and no `--env-file`
    - `run.spec.ts` uses `dev:local`
    - the browser fixture fails any request that leaves this computer
12. Two unit tests are slow:
    - `main.test.tsx` imports the whole app and has taken over 5 s. It will mock the app instead.
    - `test_seed.py`'s large-data test loads 16,000 records. It moves into the speed tests' setup, which loads that data anyway.
    Test keys are made once per run, not once per test.
13. Test keys are made at run time and never saved, so gitleaks has nothing to find. The local test user's password is a plain word written in the spec, not a secret.
14. supabase-js expects the Auth API's exact replies. The local endpoints follow them for the pinned version, and the end-to-end tests run the real client against them.
15. In local mode, a restart makes a new key, so you sign in again. In Supabase mode the client refreshes the token itself, and a 401 signs you out.
16. If two people edit one record, the last save wins, and a page shows the other person's change when it next refreshes. Live updates aren't part of this change.
17. The default theme, with nothing saved, becomes System instead of today's Light. Confirm this, or keep Light.
18. It's not yet clear which `user_metadata` key the dashboard's display name goes in. Check at step 4. The code reads `display_name`, then `full_name`, then `name`.

## Proof

**pytest**
- Without a token, or with one that's expired, badly signed, or for another audience or issuer, every `/api` route except `/api/config` answers 401.
- A valid token signs you in. The user comes from the token, never from the request, and is saved with their name, or else the part of their email before the @.
- Local mode signs in the test user with the local password, refuses anyone else, and refreshes the session. It refuses to start on Postgres or off this computer.
- In Supabase mode, a missing setting is named.
- Migrations:
  - on an empty database, they produce the same tables as `db.py`
  - an old database upgrades and keeps its rows and duplicate checks, with "Sample data" as their author
  - both migrations compile for Postgres, with row-level security on every table
- The first start migrates and loads the sample data, a second start doesn't reload it, and the Render host is allowed.
- Who did it:
  - adding a record sets both who added it and who changed it, and editing changes only who changed it
  - a stage change, and the status change it causes, record the person who moved the deal
  - lists, pages and timelines carry the names
- The built frontend: a page address gets `index.html`, an asset gets the asset, and nothing hides `/api`.
- Search (phase 2):
  - "élan" finds "ÉLAN Studio"
  - part of a name, in any case, finds each kind of record
  - the query compiles for Postgres

**Vitest**
- The session is made from `/api/config` in either mode, and signing out clears the cached data.
- The sign-in screen has its labels and required fields, shows the wrong-password message, moves focus to the error, and returns to the address that was asked for.
- Signed out, every route shows the sign-in screen. The client sends the token, and a 401 signs out.
- The tables show the "Added by" column, Details shows "Added by" and "Last changed by", and each timeline entry says who made it.
- The theme (phase 3) is light, dark or system. System follows the device as it changes, the choice is kept, and blocked storage is explained.
- The menu (phase 3) shows the initials, the name and the email, marks the current theme, and signs out. The initials come from the name.
- `main.test.tsx` runs in under a second.

**Playwright** (local mode, in the installed Chrome)
- `auth.spec.ts`:
  - signed out, each page shows the sign-in screen and the API refuses
  - a wrong password says so
  - signing in lands on the page that was asked for, and lasts through a reload
  - axe on the sign-in screen, in light and dark mode
- `who.spec.ts`:
  - a new contact shows "Added by Test User" in the table and on its page
  - an edit shows "Last changed by"
  - a card moved on the board shows who moved it, on the timeline
  - the sample records show "Sample data"
- `persistence.spec.ts`: changes survive a restart, after signing in again.
- `run.spec.ts`: `npm run dev:local` starts on a new database with the sample data, and no request leaves this computer.
- `search.spec.ts`: an organization, a contact and a deal are each found by part of a name in a different case.
- `menu.spec.ts`, `theme.spec.ts`, `layout.spec.ts` and `accessibility.spec.ts`:
  - the menu works by mouse and by keyboard
  - Light, Dark and System each last through a reload
  - System follows an emulated change on the device, and the page is dark before the app's script runs
  - signing out shows the sign-in screen, and Back doesn't bring the data back
  - axe on the open menu, in both modes
- Every existing spec still passes, signed in.

**By hand**
- `npm run check` passes with the settings in .env, and again after you move .env aside.
- `pytest --durations=0` and Vitest's timings show no unit test over a second on this computer.
- Criterion 6: `npm run build && npm start` against Supabase, signed in as a real person. Add, edit, move a card, search, change the theme and sign out.
- Criterion 8: the publishable key reads nothing from `/rest/v1/organizations` and can't insert. Supabase's advisors list no table without row-level security.
- After the merge: the same checks at the onrender.com address.
