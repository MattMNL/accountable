# Plan: company settings

Builds `docs/specs/settings.md` (SET-1 to SET-5, details 30 and 31, Decisions 49 to 51). No new dependencies. The plan ends with the build: ui-check, ios-check, the review and `docs/IMPROVE.md` come after it.

## Files that change

**Backend, new, in `backend/accountable/company/`**

- `tables.py`: `company_settings`, with checks on `id`, the tax rate and the payment terms.
- `errors.py`: the three new problems, `enter_tax_rate`, `enter_payment_terms` and `enter_prefix`.
- `schemas.py`: `SettingsUpdate` and `SettingsOut`, with the checks on the rate and the prefixes. The rest reuse `accountable/schemas.py`.
- `company_settings.py`: reads and saves the row, and turns the percentage into thousandths and back. It isn't called `settings.py`, because `accountable/settings.py` already holds the mode and Supabase's settings.
- `sample.py`: Quillmere Software's values, and putting them back for `npm run seed`.
- `routes/settings.py`: `GET` and `PATCH /api/settings`.
- `migrations/versions/0003_company_settings.py`: the table, its row and, on Postgres, row-level security. The values are written out in it, as `0002` does.

**Backend, changed**

- `who.py`: the name of who last changed a row, for a table without `created_by`.
- `main.py`, `migrations/env.py` and `seed/__main__.py`: take in the new area.

**Frontend, new, in `frontend/src/company/`**

- `SettingsPage.tsx`, `SettingsForm.tsx` and `Settings.module.css`: the page, its three panels and the 720 px width.
- `schema.ts`: the form's checks, its starting values, and what a save sends.
- `api.ts`: the types, `useSettings` and `useSaveSettings`.

**Frontend, changed**

- `App.tsx`: the `/settings` route.
- `components/Menu.tsx` and `AppShell/UserMenu.tsx`: a menu item that's a link, and "Settings" above "Sign out".
- `lib/forms.ts` and `lib/format.ts`: `readDecimal` and `formatDecimal`, in the page's language.
- `locales/en.ts`, `nl.ts` and `es.ts`: every new text, with the terms in `language.md`.

**Tests and docs**

- New: `backend/tests/test_company_settings.py`, `company/schema.test.ts`, `company/SettingsPage.test.tsx` and `e2e/settings.spec.ts`. Proof lists the existing ones that change.
- `.claude/agents/ui-check.md` and `ios-check.md`: Settings joins the pages they open, as `harness.md` already says.
- `docs/STATUS.md`, and `docs/specs/settings.md` for the two additions under Risks.

## Order of work

Each step comes with its tests, and ends with `npm run check:quick` passing.

1. **The table.** `tables.py`, `sample.py`, migration `0003`, `env.py` and the seed command.
2. **The API.** Problems, schemas, reading and saving, the route. The three error texts go in the catalogues here, because a test refuses a server code without one.
3. **The frontend's parts.** `readDecimal`, `formatDecimal`, `schema.ts`, `api.ts` and the rest of the texts.
4. **The page.** The form, the route and the menu item. Look at it with `npm run dev:local`, in light and dark mode, at the three sizes and in the three languages.
5. **End to end.** `settings.spec.ts`, then Settings in the specs that go through every page.
6. **Finish.** Break what each new test checks and see it fail, time the unit tests, compare the spec with the code and measure its sizes in the browser, update the two subagents and `docs/STATUS.md`, then run `npm run check`.

## Risks

- **The live app and the new migration.** Once `0003` has run on the team's database, older code can't start on it. Use only `npm run dev:local` on this branch. After the merge, a fault is fixed with a new release, not by going back to an older one, and other branches need `main` merged in before `npm run dev`.
- **Postgres is first tried at deploy.** The tests only compile its SQL. The migration runs in one transaction, so a failure leaves the data as it was. I'll read the compiled SQL too, with the address's line break and the time in it.
- **The company's values are in two places,** the migration and `sample.py`. A test compares them.
- **Alembic doesn't compare check constraints,** so the test that the migrations match the code would miss a wrong one. Tests write bad rows to a migrated database instead.
- **A tax rate that's a hair off.** The server goes through `Decimal(str(value))`, never `value * 1000`. It refuses `NaN` and `Infinity` first, which JSON from Python can hold and which would otherwise be a 500.
- **Save would lose the focus.** The other forms disable their button while saving, and a disabled button drops the focus, which the spec wants kept on "Save". Here the button stays enabled and a second press does nothing. jsdom doesn't show this, so its test is end to end. *Added to the spec.*
- **Refreshes while someone is typing.** The page asks for the settings again when its window gets the focus. The form takes new values only in fields you haven't changed, and keeps its errors. The same path rewrites an unchanged tax rate when the language changes (detail 31).
- **Typing while a save is on its way,** which can take a minute when Render wakes up. What's typed since stays, and counts as unsaved. *Added to the spec.*
- **`readWhole` is for money:** it takes "$30". The payment terms get a stricter check, with digits only.
- **Checks of an empty page pass.** The title shows before the settings do, so the specs that go through every page wait for the form on this one.
- **PERF-4's limits.** Every page loads 323 kB of JavaScript now, of at most 350, and 13.4 kB of CSS, of at most 15. The page should add a few kB, and `build.test.ts` checks both.
- **Slow unit tests.** Typing long text key by key is slow, so limits are tested in `schema.test.ts`, and page tests paste. Each must take under a second here. The slowest today takes 0.49 s.

## Proof

**pytest, `test_company_settings.py`**

- The settings start as Quillmere Software's, last changed by "Sample data".
- Each value is saved at its limits: 120, 500, 254, 60 and 10 characters, rates of 0, 0.001, 8.875 and 100, and terms of 0 and 365 days.
- Each value past them is refused with its words and its code: a blank or null name, text one character too long, an email without a domain, rates of 150, -1, 100.001, 8.8755, `"8.875"`, `true`, `NaN` and `Infinity`, terms of 400, -1 and 1.5, and prefixes with a space, an accent or a line break.
- One refused value saves none of the others.
- `null` clears each setting but the name, and blank isn't 0, for the rate and for the terms.
- Rates across the whole range come back exactly as they went in.
- The address keeps its line breaks.
- A setting that's left out stays, so two people who change different ones both keep their change, and both see the same settings.
- A change sets who and when, from the token and never from the request. Sending everything unchanged changes no one.
- The table refuses a second row, and a rate or terms out of range.

**pytest, existing files**

- `test_migrations.py`: the newest is `0003`; a database at `0002` with a person's own rows keeps them and gets the settings; the migration's row matches `sample.py`; and all three compile for Postgres, with row-level security on the new table.
- `test_seed.py`: `yes` puts the made-up company back, and `no` leaves the settings alone.
- `test_startup.py`: a second start keeps changed settings.
- `test_layout.py`: `company` is an area, and doesn't import `crm`.
- `test_auth.py`, as it is: both new endpoints refuse a request without a valid token.

**Vitest**

- `lib/forms.test.ts` and `lib/format.test.ts`: decimals read and written in English, Dutch and Spanish, the other language's sign refused, and no zeros at the end.
- `company/schema.test.ts`: every limit and message, a `%` after the rate, blank as `null` and 0 as 0, and only changed settings sent.
- `company/SettingsPage.test.tsx`:
  - shows the settings, each hint, and who changed them last and when
  - sends only what changed, says "Settings saved" and changes the line under the title
  - sends nothing when nothing changed
  - refuses a wrong value before sending, with the focus on the first
  - puts the server's errors under their fields, and any other problem above Save
  - a change of language rewrites an unchanged rate, keeps a typed one, and translates an error that's showing
  - a refresh keeps what's typed and brings in someone else's change
  - keeps what's typed during a save, and a second press sends nothing
  - says "Couldn't load the settings." with the reason
- `UserMenu.test.tsx`: "Settings" is a link to `/settings`, by mouse and by keyboard, and closes the menu.
- `App.test.tsx`: `/settings` marks none of the five pages, and signed out it shows the sign-in screen.
- `catalogues.test.ts`, `layout.test.ts` and `build.test.ts`, as they are.

**Playwright, `settings.spec.ts`**

- Opened from the user menu, changed and saved, the settings are still there after a refresh and in a second browser, with the address's lines and "Last changed by Test User", whose time opens the full date.
- With the keyboard alone, the focus is still on Save after a save.
- A rate of 150 and terms of 400 days are refused on the page, with the focus on the first, and by the API with a 422. Nothing is saved.
- In Dutch "8,875" is saved as 8.875 and "8.875" is refused, and a change of language rewrites the rate.
- The panels are at most 720 px wide and lined up with the title. The pairs are side by side on a computer and a tablet, and in one column on a phone.

**Playwright, existing specs**

- `support/pages.ts`, for `layout`, `large-text` (nine pages, not eight) and `language`: Settings fits, can be read and keeps no English.
- `accessibility.spec.ts`: axe on Settings, also with its errors showing, and a visible focus on every control, in light and dark mode and at each size.
- `navigation.spec.ts` and `auth.spec.ts`: its address, and nothing shown or answered while signed out.
- `menu.spec.ts` and `phone.spec.ts`: "Settings" opens by mouse, by keyboard and by touch.
- `reset.spec.ts`: `npm run seed` puts the made-up company back while the app runs.

**The whole:** `npm run check` passes, each new or changed test has been seen to fail once, and every unit test, old and new, takes under a second on this computer, with the slowest recorded in `docs/STATUS.md`.
