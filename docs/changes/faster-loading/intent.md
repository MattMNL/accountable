# Intent: faster loading

## Problem

The first load of any page is slower than it needs to be. Nothing on screen can appear until the browser has fetched all of the app's JavaScript, 486 kB of it compressed, including the charts that only the dashboard draws and parts of Supabase the app never uses. Then the requests wait for each other: `/api/config`, then the page's record, then its timeline.

A review of `frontend/src` against Vercel's React performance rules found this. Drawing itself is in good shape: typing in the Contacts search takes at most 32 ms a key, even on a processor slowed down four times.

## Proposed outcome

Every page shows its data sooner on a first visit, and looks and works as it does today. In a prototype on simulated fast 4G (9 Mbps, 165 ms) with a processor four times slower, over HTTP/2 with compression, on the large test data:

| Page | Today | Prototype |
|---|---|---|
| Dashboard's figures | 1.5 s | 1.0 s |
| A deal with its timeline | 1.6 s | 1.0 s |
| Contacts, 3,000 rows | 1.6 s | 1.2 s |

1. **The charts load on their own.** Only the dashboard fetches the code that draws them. Each chart's title, figure, summary and "Show as table" are there at once, and the drawing appears in the space kept for it.
2. **`/api/config` is asked for at once,** while the JavaScript is still on its way.
3. **A record and its timeline are asked for together,** on the organization, contact and deal pages.
4. **Only the part of Supabase that signs people in is included:** `@supabase/auth-js` in place of `@supabase/supabase-js`.
5. **JetBrains Mono comes with its basic Latin letters only.** It shows numbers, and its six other alphabets were in the CSS that every page loads. The other two fonts only have Latin letters already.
6. **Browsers keep the app's files for a year.** Their names change with their content, so a new release is still picked up at once.

It also adds a section on speed to `docs/STANDARDS.md`, which says when to use Vercel's React skill and which of its rules don't fit Accountable.

## Constraints

- Nothing looks or behaves differently once a page has loaded, in all three languages, all three layouts, and light and dark mode.
- Nothing on the dashboard moves when a chart appears.
- If the charts' code can't be loaded, such as in a tab left open during a release, the rest of the dashboard works and the chart's place says what to do. The page never reloads by itself, because that could lose what someone is typing.
- People who are signed in stay signed in when this is released.
- One new dependency, `@supabase/auth-js`, which supabase-js already brings in at the same version, and one fewer: `@supabase/supabase-js`.

## Not in this change

- Compressing the app's files. The backend doesn't, and Render may do it already. Check that on the live site first: in Chrome's Network tab, `index-….js` should show about 0.5 MB transferred, not 1.7 MB. If it isn't compressed, that's worth more than everything above, and gets its own change.
- A file for each page. It was slower than taking out only the charts, because a page's own file is one more thing to wait for.
- Loading only the chosen language (Decision 42), and keeping the dashboard's figures between visits (DASH-8). The spec decided both on purpose.
- The minute Render's free plan takes to wake up.

## Success criteria

1. `npm run check` passes.
2. In the built app, the JavaScript every page loads has no Recharts in it and is at most 350 kB compressed with gzip. The dashboard fetches the charts separately.
3. The built CSS has no font files inside it, and is at most 15 kB compressed with gzip (26.7 kB today).
4. On an organization's, a contact's and a deal's page, the timeline is asked for without waiting for the record.
5. `/api/config` is asked for before the JavaScript has run, and only once.
6. The app's files are sent with a one-year cache. The page itself is still never cached, and nor is a missing file.
7. With real Supabase: someone signed in before the change still is after it, and signing in, a wrong password, refreshing the page and signing out all work.
8. With the charts' code blocked, the dashboard shows everything else, and "Show as table" still works.
9. Measured the same way as the prototype, each of the three pages is faster than today.
