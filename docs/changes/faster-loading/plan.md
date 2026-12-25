# Plan: faster loading

## Files that change

**Charts**

- `frontend/src/features/dashboard/RevenueLine.tsx` and `DealsWonBars.tsx` (new): the Recharts drawing, moved as it is from the `Chart` functions in `RevenueChart.tsx` and `DealsWonChart.tsx`, with their tooltips.
- `drawnCharts.ts` and `lazyCharts.ts` (new, same folder): the first exports both, and only the second loads it, with `import()`, so the build puts the charts in one file of their own.
- `ChartArea.tsx` (new, same folder): keeps the chart's 250 px, shows the usual grey shape after 300 ms, and catches a failed load with a message in the chart's place.
- `RevenueChart.tsx`, `DealsWonChart.tsx`: keep the title, figure, summary, table and button, and draw their chart through `ChartArea`.
- `DashboardPage.tsx`: starts loading the charts beside the request for the figures, not after it.
- `frontend/src/locales/en.ts`, `nl.ts`, `es.ts`: the message for a chart that couldn't be loaded.

**Requests**

- `frontend/index.html`: a preload of `/api/config`.
- `frontend/src/features/activities/api.ts`: `useTimeline` takes `number | null`, and asks for nothing without an ID, as `useDeal` does.
- `DealPage.tsx`, `ContactPage.tsx`, `OrganizationPage.tsx`: call `useTimeline` beside the record's own query. `Timeline` then finds the answer, or the request under way, in the cache.

**Sign-in**

- `frontend/src/features/auth/session.ts`, `SessionProvider.tsx`: `AuthClient` from `@supabase/auth-js`, with what supabase-js gives it today: the address `/auth/v1`, the `apikey` and `Authorization` headers, and the same storage key.
- `session.test.ts`, `SessionProvider.test.tsx`: the import, and a test of the address and the headers.
- `frontend/package.json`, `package-lock.json`, `frontend/vite.config.ts`: the dependency, and its name in `optimizeDeps`.
- `backend/accountable/local_auth.py`: comments that name supabase-js.

**Files the browser keeps**

- `frontend/src/main.tsx`: JetBrains Mono's `latin` files in place of its whole set. (Changed while building: the plan had the `latin` and `latin-ext` files of all three fonts, but those don't say which letters each is for, so the spacing of some words changed.)
- `backend/accountable/static.py`: `Cache-Control: public, max-age=31536000, immutable` on a file in `/assets` that's found.
- `backend/tests/test_static.py`: that header, and none on a missing file.

**Tests of the build**

- `frontend/src/build.test.ts` (new): builds the app into a temporary folder and checks what's in it (PERF-4).

**Docs**

- `docs/specs/general.md`: PERF-4, what a first visit downloads, and its limits.
- `docs/specs/architecture.md`: the libraries, Decision 36 with the one-year cache, and Decision 45, why only the charts load on their own.
- `docs/specs/dashboard.md`: Decision 10, and what a chart shows while it loads and when it can't.
- `docs/specs/sign-in.md`: auth-js in Decision 30, and the preload in Decision 31.
- `docs/specs/visual-design.md`: which letters the fonts include.
- `docs/spec.md`: PERF-4 and Decision 45 in the index. `docs/TECH_STACK.md`: auth-js. `docs/STATUS.md`: the change and every result.
- `docs/STANDARDS.md`: section 12, Speed. Written with this plan.

## Order of work

Each step ends with `npm run check:quick`.

1. **Spec.** The area files above, before any code.
2. **Test of the build.** Write `build.test.ts` first and see it fail on today's build: Recharts, the size and the fonts.
3. **Fonts and caching.** Small, and apart from the rest.
4. **Requests.** The preload, then the timelines.
5. **Charts.** Move the drawing without changing it, then load it on its own, then the message for a failed load.
6. **Sign-in.** Last, on its own, so it can be taken out again without touching the rest.
7. **Measure** again, then the full `npm run check`.

## Risks

1. **Signing in works in local mode but not with real Supabase.** The tests never reach Supabase. auth-js is the same version that supabase-js uses, with the same settings, but only a try against the real project proves it. That check is by hand, before the review.
2. **People are signed out by the release.** The storage key stays `accountable-session`, and the check by hand starts from a session made before the change.
3. **A tab left open during a release asks for a charts file that's gone.** The message in the chart's place says to refresh. React remembers a failed load, so a "Try again" button wouldn't work, and there isn't one.
4. **The browser asks for `/api/config` twice,** if the preload and the request don't match. Chrome matched them in the prototype. Safari is checked by hand.
5. **Chrome warns in the console that a preload wasn't used,** on a connection so slow that the JavaScript arrives seconds later. It's harmless, and ui-check may report it.
6. **A letter outside Latin,** such as a Greek name, was only ever in JetBrains Mono, which shows numbers. Names are in Instrument Sans, which has Latin letters only, so nothing changes for them.
7. **A record that doesn't exist now gives two 404s,** one for its timeline. The page still shows "not found", as the record's own answer decides.
8. **Tests that expect a chart at once.** The charts' unit tests need to wait for the drawing. The end-to-end tests wait already.
9. **The size limit fails on a library update.** That's its purpose: 350 kB is about 8% above the prototype's 323 kB. Raising it is a decision to ask about, not a fix.

## Proof

Each new or changed test is seen to fail once.

**Unit tests, frontend**

- `build.test.ts`: the JavaScript that `index.html` loads has no Recharts and is at most 350 kB with gzip; one other file has Recharts; the CSS has no fonts inside it and is at most 15 kB with gzip; and where a font has more than one file, each says which letters it's for.
- `RevenueChart.test.tsx`, `DealsWonChart.test.tsx`: the title, figure, summary and button are there before the drawing, then the drawing appears; every test they have today still passes.
- `ChartArea`: a failed load shows the message, and "Show as table" still shows the table.
- The three record pages: the timeline is asked for while the record hasn't answered yet, and an address without a valid ID asks for neither.
- `session.test.ts`: the sign-in request goes to `/auth/v1/token` with the key in both headers, and the session is kept under `accountable-session`.

**Unit tests, backend**

- `test_static.py`: a file in `/assets` has the one-year cache, a missing one is a 404 without it, and a page is still `no-cache`.

**End-to-end tests**

- `dashboard.spec.ts`: with the charts' code blocked, the figures, follow-ups and funnel show, each chart's place has the message, and "Show as table" works.
- `dashboard.spec.ts`: nothing on the dashboard moves when the charts appear.
- `auth.spec.ts`: `/api/config` is asked for while the JavaScript is still loading. That it's asked for only once is checked by hand on the built app, because React runs effects twice on the dev server that these tests use.
- The rest pass unchanged, the speed tests included.

**By hand, by the agent, before the review**

- The three pages measured as in the intent, today's build beside the new one, with the numbers and how often `/api/config` is asked for in `docs/STATUS.md`.
- The dashboard in light and dark mode at the three sizes, beside today's.

**By hand, by you, before the review**

- With `npm run dev` and your real sign-in: signed in before the change and still signed in after it, then a wrong password, signing in, a refresh and signing out.
- In Safari on the iPhone: the dashboard, a deal and signing in.

**After the merge**

- On the live site: `index-….js` has the one-year cache, and is compressed or not (see "Not in this change" in the intent).
