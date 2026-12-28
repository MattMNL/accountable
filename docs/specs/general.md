# General

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

What holds across the whole app: where it runs, navigation and the page layout, what dates mean, record pages, the states every page shares, and speed. When a window gets the phone's, the tablet's or the desktop's layout is in [screen-sizes.md](screen-sizes.md), with the browsers it works in.

## Rules in detail

- **Detail 6. What dates mean.**
  - "Today" is the date in Amsterdam, where the team works, wherever the server runs. The time zone is set in `clock.py`.
  - A deal is late from the day after its close date.
  - A follow-up due today counts as due, and it's overdue from the next day.
  - "The last 12 months" means this month and the 11 before it.

## Requirements

### General

- **GEN-1** A small team shares one Accountable on the web, at its onrender.com address, and each person signs in (AUTH-2). On a computer it runs at `http://localhost:5173` with `npm run dev`, which needs an internet connection for Supabase, or with `npm run dev:local`, which doesn't (AUTH-6).
- **GEN-2** Every change is saved as it's made. It's still there after a browser refresh and after the app is restarted.
- **GEN-4** Everyone signs in, and every request is checked (AUTH-1). Everyone can do everything: there are no roles. On a computer the server only accepts connections addressed to `localhost` or `127.0.0.1` (Decision 21).
- **GEN-5** Money is in US dollars and always shown with its `$` sign, which goes where the language puts it (LANG-3).
  - A deal's value, and every total made from deals, is in whole dollars.
  - A product's price is in dollars and cents, and shows both wherever it appears, such as $49.50 or $1,200.00 (Decision 49).

### Navigation and layout

- **NAV-1** Every page links to Dashboard, Pipeline, Deals, Contacts, Organizations and Products and shows which one is open: in a sidebar on a computer, a rail on a tablet and a tab bar at the bottom on a phone. The app opens on the Dashboard. The Settings page isn't one of the six: the user menu opens it (NAV-4), and while it's open none of the six is marked.
- **NAV-2** A top bar on every page holds the global search (SRCH-1).
- **NAV-3** Every page and every record has its own web address. Refreshing keeps you where you were, including a table's search, sort and filter, and the stage a phone shows, and the browser's Back button works (Decision 11). A page that a link opens starts at its top, and Back returns to where you were on the page. The addresses are the same in every language (LANG-4).

### Speed

- **PERF-1** With the large test data (1,000 organizations, 3,000 contacts, 2,000 deals, 10,000 activities and 1,000 products), every page shows its data within 1 second, and sorting, searching and filtering a table or its cards update within 100 ms. This holds in every layout, measured on a computer.
- **PERF-4** A first visit downloads what the page needs and little more.
  - The JavaScript that every page loads is at most 350 kB compressed with gzip. The code that draws the revenue and deals won charts isn't in it: only the dashboard fetches that (Decision 45).
  - The CSS is at most 15 kB compressed with gzip, with no font files inside it.
  - `/api/config` is asked for while the JavaScript is still loading (Decision 31), and a record's page asks for the record and its timeline together.

## Business rules

- **BR-3, late and overdue.** The server works these out against today's date in Amsterdam (detail 6), from `clock.py` (Decision 2), and returns them as `is_late` and `is_overdue`, so every screen agrees.

## Decisions

- **Decision 2. The clock.** All code gets today and now from `clock.py`, and only pytest fixes them.
- **Decision 6. Date windows.** "Due in the next 7 days" runs from today to 7 days from today, both included. The Won and Lost columns show close dates from 29 days ago to today.
- **Decision 19. When the server can't be reached.** A fetch that fails, a 502 or 504, or a 500 or 503 that isn't JSON, from Vite's proxy or Render, shows the banner in "States". The next request that succeeds hides it. The app's own 503, when it can't reach Supabase (Decision 29), is JSON and shows as an error instead.
- **Decision 22. A page that fails while it's drawn.** An error boundary, `components/PageErrorBoundary.tsx`, wraps the page area in the app shell. It catches an error thrown while a page is drawn and shows the message in "States", and React logs the error to the console itself. "Try again" draws the page again, and a change of address clears it. Failed loads and saves never reach it: pages, forms and messages show those themselves. Nor does a revenue or deals won chart that can't be loaded or drawn: its own place says so (Decision 45).

## Layout

- **Navigation:** the same six links in the same order in every layout, each with an icon and its name, in one `nav` called "Main".
  - **Desktop, a sidebar:** 232 px wide, on the page background with no panel. It has the "Accountable" wordmark set in Instrument Sans, then the six pages. The open page is a white pill with a very soft shadow and its icon in `--primary-text`; in dark mode the pill is black.
  - **Tablet, a rail:** 96 px wide, or as wide as its longest name needs, as "Organizaciones" does in Spanish, on the page background, with each name under its icon. The open page has the sidebar's pill. The wordmark isn't shown.
  - **Phone, a tab bar:** fixed along the bottom, 56 px tall plus the room a phone needs for its home bar, in `--panel` with a very soft shadow and no line along its top. Each name sits under its icon, at 12 px. The open page has a pill in the page's colour, its icon in `--primary-text` and its name in semibold. Each tab is as wide as its name needs, and no name is shortened. All six fit in a window from about 350 px wide in English, and about 360 px in Dutch and Spanish. In a narrower one the bar scrolls sideways, and opening a page brings its tab fully into view. The open page's tab also stays in view when the window gets narrower, as when a phone is turned upright, and when the language changes. At 320 px Products, the last tab, is partly in view, which shows that there's more. The page ends above the bar, so its last lines are never covered. While the on-screen keyboard is open the bar isn't shown ("The on-screen keyboard" in [screen-sizes.md](screen-sizes.md)), and the open page's tab is in view again when it comes back.
- **Top bar:** across the content area. It holds the global search field ("Search organizations, contacts, deals and products", with a Ctrl+K or ⌘K hint) and, at its right, the user menu under your initials (NAV-4). It scrolls away with the page. On a phone and a tablet the hint isn't shown, and on a phone the field just says "Search".
- **Content:** fluid, on a 12-column grid with 24 px gaps. At 1280 px the content area is 1,008 px wide, with 8 px between it and the sidebar and a 32 px margin at its right. A tablet has 8 px beside the rail and a 24 px margin at its right, and a phone has 16 px margins and gaps.

## Screens

- **Record pages.**
  - A "Back to Contacts" link, then the name as the page title, a short line of key facts (such as job title, organization and status badge) and the Edit and Delete buttons. A dot separates the facts, except before a status badge or a stage, which have a shape or a marker of their own. On an upright phone, where the facts wrap, only space separates them.
  - Below, a left column (360 px) with a Details panel and panels for the linked records, and on the right the timeline, with the "Log activity" form at its top.
  - A product's page has Archive or Restore in place of Delete, and only the Details panel, across the page's width (PROD-4).
  - A linked deal shows its stage, its value and its close date: "Closes Jan 28", or "Closed Dec 15" once it's won or lost.
  - Details ends with "Added by" and "Last changed by": each a name, with the time under it in muted ink, which opens the full date (WHO-2, "Full dates" in [accessibility.md](accessibility.md)).
  - A deal's page has the stage control: a row of six stage buttons with their markers, as one radio group (Decision 9).
  - The form has the type (Note, Call, Email or Meeting), the description, when it happened and the follow-up date. Ctrl+Enter saves it, or ⌘+Enter on a Mac, and a hint says so on a computer.
  - On a tablet, Details and the linked records sit side by side, with the timeline under them across the full width.
  - On a phone everything is in one column: the name and its key facts, Edit and Delete, a "Log activity" link that goes to the form without adding to the browser's history, a deal's stage control, Details, the linked records and the timeline. With text at 200%, each detail's name is above its value.

## States

- **Loading:** grey shapes the size of the content, shown only if loading takes more than 300 ms.
- **Empty:** "No deals yet." with the Add button. "No contacts match "smith"." A timeline: "Nothing logged yet." A chart with no data shows its zero line and says so.
- **Saved:** a short message in the bottom right corner, or across the screen just above the tab bar on a phone, with a tick, such as "Contact added" or "Deal deleted", which screen readers also announce. It goes after 5 seconds.
- **Failed:** a change that couldn't be saved, such as a pipeline move, shows its message in the same place as an error, with an alert icon. Screen readers announce it at once, and it stays until it's closed with its Dismiss button. A newer message never pushes an error out, and the same error again takes the earlier one's place.
- **Where messages go:** they lie over the page and over an open form, and Dismiss closes one without closing the form. An open menu lies over them. If they'd cover the control with the keyboard's focus, they move to the top of the screen, or back to the bottom (A11Y-2). On a phone they take up at most 30% of the height, and more than fit scroll, with the newest in view.
- **Can't reach the server:** on a computer that runs it itself, a banner reads "Accountable has stopped running. Start it again the way you started it before, then refresh this page." It names no command, because `npm run dev` and `npm run dev:local` use different data. On the web it reads "Accountable can't be reached right now. Wait a minute, then refresh this page." (Decision 19)
- **A page that fails while it's drawn:** the page area shows "This page couldn't be shown" and "Something went wrong while showing it. Try again, or go to another page.", with a "Try again" button and a link to the dashboard. The navigation and the search keep working, and going to another page clears it (Decision 22).
