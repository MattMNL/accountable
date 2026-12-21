# Intent: sign-in, search and a user menu

## Problem

Accountable runs on one computer for one person. A team can't share it, and nobody signs in.

## Proposed outcome

A small team shares one Accountable on the web. Everyone signs in and works on the same organizations, contacts and deals, and each record shows who added it and who last changed it. A search box in the top bar finds any organization, contact or deal. A menu under your initials holds the theme, light, dark or system, and signing out.

The top bar's search is already built (SRCH-1) and does what this change asks. It stays as it is, and this change only makes sure it works the same on Postgres.

## Constraints

- The data lives in Postgres on Supabase, still through SQLAlchemy Core. The tests keep their own SQLite databases.
- Sign-in uses Supabase Auth with an email and password. The browser holds only the publishable key. The backend checks the token on every request and takes the user from it, never from the request.
- There's no sign-up page. People are added in Supabase's dashboard.
- Only the backend can reach the tables. The publishable key in the browser can't read or change them through Supabase's own API.
- The settings live in .env as DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.
- `npm run dev` uses Supabase. If .env lacks one of the three settings, it stops and says which one. A separate command, `npm run dev:local`, runs on the local SQLite file, signed in as a built-in test user, for ui-check and offline work.
- Each organization, contact, deal and activity records who added it and who last changed it. Each stage change and status change records who made it.
- Who did something is shown:
  - on a record's page: who added it and who last changed it, and when
  - on every timeline entry, stage and status changes included: who made it
  - in the Organizations, Contacts and Deals tables: an "Added by" column
- A person's name is the display name set on their user in Supabase, or the part of their email before the @ if there isn't one. The menu's initials come from that name.
- The end-to-end tests and ui-check sign in without anyone's real password and never touch Supabase. CI needs no secrets.
- Search ignores case and works the same on SQLite and Postgres.
- The theme moves from the dark mode button into the menu. System follows the device's setting.
- Accountable now needs an internet connection, for Supabase. The tests and `npm run dev:local` still run without one.
- The app deploys to Render's free plan as one web service: FastAPI serves the built frontend and the API, migrations run when it starts, and it answers at its onrender.com address. A render.yaml describes it, with the Supabase settings entered in Render, not written in the file.
- Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Roles and permissions: everyone can do everything.
- Moving the data in the local SQLite file to Supabase. Supabase starts with the sample data.
- Signing in with Google, magic links or a password reset.

## Success criteria

1. npm run check passes and never touches Supabase, with or without the settings in .env.
2. Signed out, every page shows the sign-in screen and every API route refuses. Signed in, everything works as before.
3. Every record and activity shows who added it, every record's page shows who last changed it, and every stage and status change shows who made it.
4. Search finds an organization, a contact and a deal by part of a name, in any case.
5. The menu's theme choice is remembered, and System follows the device's setting.
6. The built app runs on this computer the way Render runs it, signed in against Supabase.
7. `npm run dev:local` runs without an internet connection, signed in as the test user.
8. The publishable key can't read or change any table through Supabase's own API.
