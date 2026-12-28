# Sign-in, people and who did what

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

A small team shares one Accountable. Everyone signs in with an email and a password, works on the same records, and sees who added each record, who last changed it, and who made each change on a timeline. Supabase Auth signs people in. There are no roles: everyone can do everything.

## Rules in detail

- **Detail 26. A person's name.** The display name set on their user in Supabase: the first of `display_name`, `full_name` and `name` in their user metadata that isn't blank. Without one, the part of their email before the @, and without an email, "Someone", which is saved as their name and so is the same in every language (LANG-4). Up to 120 characters. The backend and the frontend work it out the same way, from the token.
- **Detail 27. What counts as a change.** Saving a record's form, or the company's settings, with something different, changing a deal's stage by any route, a status change, ticking a follow-up done or not done, and archiving or restoring a product each set who last changed the record, or the settings, and when. A save that changes nothing, even one that sends every field, moving a card up or down within its column, and logging an activity on a record change no one. A stage change that makes the main contact a customer (BR-5) records the person who moved the deal, on the contact and on both changes.

## Requirements

- **AUTH-1** Every route under `/api` needs a signed-in person's token, apart from `/api/config`. Without one, or with one that's expired, badly signed, or meant for another audience or issuer, it answers 401 "Sign in to continue." The person always comes from the token, never from anything else in the request.
- **AUTH-2** Signed out, every page shows the sign-in screen, at the address that was asked for. Signing in shows that page. There's no sign-up and no password reset: people are added in Supabase's dashboard. "Allow new users to sign up" must stay off in the Supabase project's Authentication settings: anyone with an account can read and change everything, and the project's address and publishable key are public (Decision 31).
- **AUTH-3** The backend checks each token's signature against the keys Supabase publishes for the project, and its expiry, audience (`authenticated`) and issuer (`{SUPABASE_URL}/auth/v1`). It refuses anonymous sign-ins and any role but `authenticated` (Decision 29).
- **AUTH-4** The browser keeps the session and refreshes it. Signing out, or the API refusing the token, signs the browser out and clears every record it had loaded, so the next person to sign in on it sees none of them.
- **AUTH-5** Everyone who signs in is saved in the `users` table, with their email and name (detail 26), and kept up to date from their token each time they use the app (Decision 32).
- **AUTH-6** Accountable runs in one of two modes, set by `ACCOUNTABLE_MODE`:
  - **Supabase mode**, the default: `npm run dev`, `npm start` and Render. The data is in Postgres on Supabase and people sign in with Supabase Auth. It needs three settings, `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, in `.env` on a computer or in the service's environment on Render. A missing one stops the app, which names it.
  - **Local mode**: `npm run dev:local`, the tests and ui-check. The data is in the SQLite file, and the backend signs in one built-in test user, `test@example.com` with the password `accountable`, through the same endpoints Supabase Auth has (Decision 30). It needs no settings and no internet connection, and it never reaches Supabase.
- **WHO-1** Each organization, contact, deal, activity and product records who added it and who last changed it (detail 27). Each stage change and each status change records who made it. The company's settings record who last changed them (SET-4). The sample data is added by "Sample data".
- **WHO-2** Who did what is shown:
  - on a record's page, in Details: "Added by" and "Last changed by", each with the name and the time
  - on the Settings page, under the title: who last changed the settings, and when (SET-4)
  - on every timeline entry, stage and status changes included: "by" and the name
  - in the Organizations, Contacts, Deals and Products tables: an "Added by" column, or a line on each card (TBL-7), which sorts and which the search box searches (TBL-1)

## Decisions

- **Decision 29. Checking tokens.** `auth.py` checks tokens with PyJWT. It fetches the project's public keys once from `{SUPABASE_URL}/auth/v1/.well-known/jwks.json` and keeps them, fetching again only for a key it hasn't seen, so a request makes no call to Supabase. It accepts only ES256 and RS256, so the project must sign with asymmetric keys, as new Supabase projects do; the legacy shared secret is never used. If the keys can't be fetched, the API answers 503 "Accountable can't reach Supabase to check who you are. Try again in a minute.", which the page shows as an error, not as the app having stopped (Decision 19).
- **Decision 30. Local mode.** Local mode lets anyone in as the test user, so it runs only where nobody else can reach it:
  - it refuses to start when `DATABASE_URL` is set or on Render (`RENDER` or `RENDER_EXTERNAL_HOSTNAME` set)
  - it answers only connections from this computer, and anything else gets 403 "Local mode answers only this computer."
  - `local_auth.py` answers `POST /auth/v1/token?grant_type=password` and `?grant_type=refresh_token`, `GET /auth/v1/user` and `POST /auth/v1/logout`, with the replies and error codes Supabase Auth gives auth-js (API version 2024-01-01), so the browser runs the same code in both modes. A wrong email or password gets 400 `invalid_credentials`.
  - It signs tokens with an ES256 key made when the backend starts, so a restart signs everyone out. Access tokens last an hour and refresh tokens 30 days. The tests give the backend a seed for the key instead, made for each run and never saved, so a session lasts through the restarts the tests make.
  - In Supabase mode these endpoints don't exist.
- **Decision 31. `/api/config` is open.** The sign-in screen needs Supabase's address and publishable key before anyone has signed in, so `/api/config` answers without a token. It gives the mode and, in Supabase mode, the address and the publishable key, which the browser holds anyway. `index.html` asks for it with a preload, so the answer is on its way before the JavaScript has loaded (PERF-4). Nothing else is open: FastAPI's description of the API (`/openapi.json`, `/docs` and `/redoc`) is turned off.
- **Decision 32. People in the database.** The `users` table holds each person's Supabase user ID, email and name. `created_by` and `updated_by` on organizations, contacts, deals, activities and products, `created_by` on events, and `updated_by` on the company's settings, are required links to it, indexed. The API returns the names, as `created_by_name` and `updated_by_name` on each record, `updated_by_name` on the settings and `by_name` on each timeline entry. "Sample data" is a user of its own, with the ID `00000000-0000-0000-0000-000000000000` and no email, which no one can sign in as.

## Screens

- **Sign-in screen.** One panel in the middle of the page, on the page background: the "Accountable" wordmark, the title "Sign in", Email and Password, both marked "Required", and a full-width primary button, "Sign in" ("Signing in…" while it works). In local mode a note under the form, on the Cerulean tint, says "Local mode, on this computer only. Sign in as test@example.com with the password accountable.", with the email and password in JetBrains Mono. The browser tab says "Sign in · Accountable". A small "Language" dropdown sits under the panel (LANG-2, "Screens" in [language.md](language.md)). On a phone the panel takes the screen's width, with 16 px on either side, up to 480 px when the phone is turned.
- **Messages.**

  | When | What it says |
  |---|---|
  | No email | "Enter your email." under the field |
  | No password | "Enter your password." under the field |
  | Wrong email or password | "That email and password don't match. Check them and try again." The password is cleared. |
  | An email not yet confirmed | "This email address isn't confirmed yet. Ask whoever added you to confirm it in Supabase." |
  | Supabase can't be reached | "Accountable can't reach the sign-in service. Check your internet connection and try again." |
  | Anything else | "Accountable couldn't sign you in. Try again." |

- **When the app doesn't answer.** If `/api/config` can't be loaded, the same panel says "Accountable isn't answering" and "It may be starting up, which can take a minute. Try again shortly.", with a "Try again" button.
- **While the session loads**, the page stays empty, for the moment it takes.

## Accessibility design

- The sign-in screen is the page's `main`, with one `h1`. The fields have visible labels, `aria-required`, and `autocomplete` set to `username` and `current-password`, so password managers fill them.
- A missing field's message sits under it and the focus moves to the first one. A failed sign-in's message is an alert, and the focus moves to it.
- axe checks the sign-in screen, with and without its messages, in light and dark mode.
