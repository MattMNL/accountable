# Tech Stack

This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase, using SQLAlchemy Core with no raw SQL and the psycopg driver, with Alembic's migrations run when it starts, and fills it with the sample data when the database is new. In local mode, for the tests and working offline, it uses a local SQLite file instead.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Supabase provides sign-in (Supabase Auth, through `@supabase/auth-js` in the browser) and the database. The backend checks each request's token with PyJWT against the keys Supabase publishes. The app is deployed to Render's free plan as one web service, with FastAPI serving the built frontend and the API.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, using Supabase
- `npm run dev:local` does the same on the local SQLite file, signed in as a built-in test user
- `npm run build` and `npm start` build the frontend and run the app as Render does
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the local database to the sample data, and `npm run empty` deletes every record in it

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, in local mode, so running them never changes your data and never reaches Supabase.
