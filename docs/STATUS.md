# Status

Accountable is a sales CRM that a small team shares on the web, signed in through Supabase. This page says how to install it once, how to connect it to Supabase, how to run it, and what's built so far.

## Install once

Accountable needs two free tools: **Node** (version 24 or later), which runs the web page, and **uv**, which runs the Python backend. uv fetches Python 3.12 itself, so you don't install Python. The tests also need **Google Chrome**.

### Mac

1. Install Node: go to https://nodejs.org, download the LTS version for macOS, and open the installer.
2. Install uv: open Terminal and paste this line, then press Return:
   `curl -LsSf https://astral.sh/uv/install.sh | sh`
3. Close Terminal and open it again, so it finds uv.
4. Check both: `node --version` should show v24 or later, and `uv --version` should show a version number.

To let the agent check the app in Safari on a simulated iPhone and iPad (`ios-check`), which is optional:

1. Install Xcode from the App Store, open it once and add the iOS platform. It's a large download.
2. Choose it, which asks for your password: `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer`
3. Install `idb`, in two parts, with Homebrew (https://brew.sh) and uv. `brew trust` lets Homebrew use this one recipe of Facebook's:
   `brew tap facebook/fb && brew trust --formula facebook/fb/idb-companion && brew install idb-companion`
   `uv tool install --python 3.12 fb-idb`
4. Check it: `npm run ios -- start`, then `npm run ios -- stop`.

### Windows

1. Install Node: go to https://nodejs.org, download the LTS version for Windows (the `.msi` file), and run it with the usual choices.
2. Install uv: open PowerShell and paste this line, then press Enter:
   `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`
3. Close PowerShell and open it again, so it finds uv.
4. Check both: `node --version` should show v24 or later, and `uv --version` should show a version number.

### Linux

1. Install Node 24 or later from https://nodejs.org. Many distributions ship an older Node, so check the version after installing.
2. Install uv: in a terminal, run `curl -LsSf https://astral.sh/uv/install.sh | sh`
3. Open a new terminal, so it finds uv.
4. Check both: `node --version` should show v24 or later, and `uv --version` should show a version number.

The first `npm run dev` downloads Python 3.12 and the packages Accountable uses, so it needs the internet once and takes a few minutes. Later starts take seconds.

### To change the code

`npm run check` and every commit also need **gitleaks**, which looks for passwords and keys in the code.

1. Install it. On a Mac, run `brew install gitleaks`. On Windows, run `winget install -e --id Gitleaks.Gitleaks`. On Linux, download it from https://github.com/gitleaks/gitleaks/releases.
2. In the project folder, run `npm install`, which also sets up the check that runs at each commit, then `uv sync`.

## Connect to Supabase once

`npm run dev` keeps the team's data in Supabase and signs people in there. `npm run dev:local`, below, needs none of this.

1. In a Supabase project, open **Project Settings → JWT Keys** and check that the project signs its tokens with asymmetric keys (ECC or RSA). New projects do. If it still uses the legacy JWT secret, rotate to the new keys there first: Accountable never uses the secret.
2. Add each person in **Authentication → Users → Add user**, with their email and a password, and tick to confirm the email. To set the name Accountable shows, add `{"display_name": "Dana Ortiz"}` to their user metadata; without one it uses the part of their email before the @.
3. In the **Authentication** settings, turn off **Allow new users to sign up**. Anyone with an account can read and change everything, so only the people you add should have one (AUTH-2).
4. Copy `.env.example` to `.env` in the project folder, and fill in its three settings. It says where in Supabase each one is: the **session pooler** connection string (Connect → Session pooler), the project URL, and the **publishable** key, never the secret one. git ignores `.env`.

The app makes its tables when it first starts, fills them with the sample data, and turns on row-level security on every table, so the publishable key can't read them through Supabase's own API.

## Run, reset and test

Run these in the project folder.

- **`npm run dev`** starts Accountable and opens it in your browser at http://localhost:5173, where you sign in with the email and password Supabase has for you. Press Ctrl+C in the terminal to stop it. If `.env` lacks a setting, it says which. It needs an internet connection.
- **`npm run dev:local`** starts Accountable on this computer only, with the data in `data/accountable.db` and no internet needed. Sign in as `test@example.com` with the password `accountable`. A new database starts with the sample data. Each start signs you out.
- **`npm run build`**, then **`npm start`**, runs the built app as Render does, at http://localhost:8000, using Supabase.
- **`npm run seed`** replaces the data in `data/accountable.db`, which `npm run dev:local` uses, with the sample data. It never touches Supabase. It names the database file and asks first: type `yes` to go ahead, or anything else to cancel. It works while the app is running; refresh the browser afterwards.
- **`npm run empty`** deletes every record in that same file, so you can start with your own, and keeps the people who have signed in and the company's settings. It never touches Supabase. It asks first, as `npm run seed` does, and you can't undo it.
- **`npm test`** checks the types and runs every test: Vitest, pytest, then Playwright in Chrome. It runs every set even when one fails, then lists which passed and failed, and fails if any test failed. The browser tests start their own copy of the app in local mode, on ports of its own and with a database in a temporary folder, so they never touch your data or Supabase and work while the app is open. Two worktrees can run them at the same time, with nothing to set. A full run takes six to eight minutes on a fast computer, and up to twenty on a slow or busy one, including the speed tests on a large set of data.

## MVP (branch `mvp`)

- **Plan: done.** `docs/intent.md` (now `docs/changes/mvp/intent.md`) agreed after an interview. It now settles the delete rules, which links are required, the stage probabilities, close dates for won and lost deals, timelines that roll up to contacts and organizations, a contact becoming a customer when a deal is won, the dashboard's ranges, the Won and Lost columns, a global search, sample data for a B2B software business, and the bars for browsers, scale, accessibility and screen width.
- **Design: spec done.** `docs/spec.md` has the requirements with IDs, the data model, the API, the visual design from the brand skill, the sample data and the commands. All 8 concerns at its top are settled. Install Microsoft Edge before Test, for the check by hand.
- **Design: mockups done.** Three mockups of the dashboard and the pipeline are in `docs/mockups/`, each with a screenshot of both screens: A, Midnight (a Midnight sidebar and the spec's suggested layout), B, Ledger (dense, follow-ups in a rail on the right) and C, Spotlight (roomy, a Midnight hero, columns tinted by stage). Their `README.md` compares them.
- **Design: mockup chosen.** C, Spotlight. `docs/spec.md` records the choice and the reasons under "What the mockups decide", and its visual design sections now follow C.
- **Build: plan written and questioned.** `docs/plan.md` (now `docs/changes/mvp/plan.md`) has the files that change, code rules, decisions and what was decided against, nine phases of work, the risks and the tests that prove it. It adds `after_id` to the move endpoint in the spec, so a card can be dropped last in a column, and the spec's repository layout now matches it.
- **Build: done**, phase by phase from the plan. `npm test` passes in full, and the app is ready for the Test stage's checks by hand: comparing it with Mockup C's screenshots, using it in Chrome, Edge, Firefox and Safari, and moving cards with VoiceOver on.
  - Phase 1, the skeleton and the one command: done. `npm run dev` starts the backend and Vite and opens the empty shell; `npm test` runs Vitest, pytest and Playwright.
  - Phase 2, records, rules and their API: done. Organizations, contacts, deals and activities can be added, read and edited through `/api`, and every stage change goes through `rules.change_stage` (BR-1).
  - Phase 3, timelines, deletes, search, the pipeline and the dashboard API: done.
  - Phase 4, sample data and the reset command: done. A new database fills itself with the sample data on first start, and `npm run seed` replaces the data after asking.
  - Phase 5, frontend foundations: done. The API client, query keys, `lib/` helpers and shared components (DataTable, dialogs, toasts, the server-down banner and the rest), with their tests.
  - Phase 6, tables, forms, record pages and search: done. The three table pages, the forms, the record pages, the timeline and the top bar's search, with their component tests and the organizations, contacts, deals, activities, search, navigation and speed specs. On the large data, opening a table takes about 200 ms and its search, sort and filter about 50 ms.
  - Phase 7, the pipeline board: done. Six columns with their totals, cards dragged by mouse or keyboard with spoken announcements, "Move to" in each card's menu, adding a deal in a column, and moves that show at once and go back with a message if the save fails. With its unit and component tests and the pipeline and speed specs. On the large data (550 cards), the cards in view show in about 220 ms and all of them in about 650 ms; a dropped or menu-moved card and its totals change in about 60–70 ms. The card menu isn't modal: a modal menu restyled the whole board when it closed.
  - Phase 8, the dashboard: done. The Midnight hero with the four figures and the revenue line, follow-ups with Mark done and Undo, the open pipeline as bullet bars, deals won, the funnel and recent activity, as Mockup C. Each chart has its summary, a tooltip on hover and keyboard focus, and a table view, and axe finds no problems on the page. The figures are fetched again on every visit. With the summaries and follow-up unit tests, the FollowUps component test, and the dashboard and speed specs. On the large data the dashboard shows in about 420 ms. A long follow-up list scrolls inside its panel.
  - Phase 9, proof and finishing: done. The run, persistence, reset, accessibility and layout specs, and the install steps above. `npm test` runs the type check, 134 Vitest tests, 106 pytest tests and 65 Playwright tests. The new specs found and fixed three problems:
    - The pipeline page scrolled sideways, because text for screen readers in the far columns stretched it.
    - A date field lost its focus ring while its calendar button had the focus.
    - In a test that expected some console errors, no console error was caught at all.
- **Test: compared with Mockup C.** Playwright measured both screens against the mockup at its own sizes: the dashboard at 1440 px, and the pipeline at 1936 px with a card menu open. The app matched in layout, colour and type. These differences were fixed:
  - The charts: the revenue axis now steps in round numbers (such as $50K), months sit in the middle of their slots, and the deals won bars are 62% of a slot, with the mockup's margins.
  - The icons for a note, a meeting and a stage change are now the mockup's: a page, a calendar and an arrow.
  - A follow-up's or activity's detail line is now one line of text, cut once at its end, instead of cutting the record's name and the organization separately.
  - Small spacing: card text and footers, the follow-up rows, the hero's footnotes, the Add deal button beside the pipeline's figures, Mark done and the funnel's stage names.
  - Kept on purpose: the one-line summary on "Open pipeline by stage", which the spec asks of every chart and the mockup left out.
  `npm test` passes, with 137 Vitest tests.
- **Review: done, and its findings fixed.** The branch was reviewed against `main` under `docs/REVIEW.md`, for bugs, security and whether it matches the spec and the plan. The review found one problem that had to be fixed before merging, and three smaller ones. All four are fixed:
  - **Security (had to be fixed before merging):** the backend answered requests addressed to any name. A web page open in the browser could point its own name at this computer (DNS rebinding), then read and change every record through port 8000. The backend now answers only `localhost` and `127.0.0.1` and refuses any other name with a 400. New tests in `test_startup.py` check both. The spec's architecture and the plan's Decision 21 say so.
  - A failed pipeline move showed its message as a success, with a green tick. It's now an error message, and `pipeline.spec.ts` checks that.
  - The plan still said `npm test` stops at the first failing set. It now describes `scripts/test.mjs` as AGENTS.md does, and the spec's commands and layout match.
  - `.vscode/settings.json` set VS Code up for unittest, so its test panel found none of the pytest tests. It now uses pytest on `backend/tests`.

- **Check by hand in Brave: dropdown carets fixed.** Chromium browsers (Brave, Chrome, Edge) drew a dropdown's caret against its right edge, whatever the padding. Every dropdown now draws its own caret, inset 12 px like a date field's calendar icon, the same in every browser, and muted when the dropdown is disabled. The caret is a token in `tokens.css`. With a Windows contrast theme the browser's own caret comes back, so it follows the theme's colours.

  `npm test` passes in full: the type check, 137 Vitest tests, 112 pytest tests and 65 Playwright tests. In one full run the pipeline test "a card dropped higher, lower or last in its column…" timed out once, waiting for a move that was never sent. It passed in the next full run and five times in a row on its own, so it looks like an occasional timing failure in the drag helper. If it fails again, look into it.

## Harness (branch `harness`)

- **Docs reorganized, ready for future changes.** No code changed.
  - Each change now has its own folder, `docs/changes/<branch name>/`, with its intent and plan. The MVP's intent and plan moved, unchanged, to `docs/changes/mvp/`.
  - `docs/spec.md` now describes the whole product as it stands today. It opens with the problem and the product from the MVP's intent, including what's not included, and no longer defers to the intent. It also brings in what the MVP's plan and later work settled: the plan's decisions, with the same numbers the code cites (such as "Decision 16"), the error messages, the toasts, the dropdown carets and the testing approach. The "details" keep their numbers too, because the code cites them ("detail 17").
  - `AGENTS.md` says to read `docs/spec.md` first, and to read only the current branch's folder in `docs/changes/`. A change updates the spec as well.
  - `docs/REVIEW.md` now has a pass that flags any code the spec doesn't describe.
- **Standards: first draft.** `docs/STANDARDS.md` holds the answers from an interview on ten topics: naming, formatting and linting, types, size and complexity, structure, state and effects, markup and styling, errors, tests and comments. It's a starting point to edit by hand.
- **Standards: code brought in line, and four rules loosened.**
  - Loosened: pixel values and `style` attributes are allowed where necessary; features may use each other's components, hooks and types, as long as imports never form a cycle (none do); non-null `!` is allowed in tests; and an `as` cast is allowed where TypeScript can't see what the code already knows. The frontend has about 30 such casts, such as `Object.keys` results and dnd-kit's ids.
  - Fixed: the seven non-null `!` in the app code, the one `eslint-disable` and all twelve `# type: ignore` and `# noqa` in the backend and its tests. New records now get their id with `RETURNING`, and the delete helpers have real types. mypy's errors went from 9 to 6 and ty's from 19 to 6; the rest were there before and aren't suppressions.
  - Added: an error boundary around the page area (Decision 22). A page that fails while it's drawn shows "This page couldn't be shown" with "Try again", instead of a blank screen. `PageErrorBoundary.test.tsx` checks it.
  - Left for the day that adds the checks: unit test coverage. The backend's is 98% and the frontend's 59%, against the 80% the standards ask.
- **Fixed: a dropped card couldn't be picked up again at once.** After a drop, dnd-kit's copy of the card glides into place over the card for about a quarter of a second, longer on a busy machine, and a press on the card hit that copy instead, so no drag started. The board never showed a move it didn't save. The copy now lets the pointer through (`DROP_ANIMATION` in `Board.tsx`, Decision 18). This was the drag test that timed out now and then, at its second drag, which picks up the card the first one dropped. A new test checks, on every frame after a drop, that a press reaches the card. It fails every time without the fix.
- **`npm test` passes:** the type check, 141 Vitest tests, 112 pytest tests and 66 Playwright tests.
- **Standards in the harness.** `AGENTS.md` points to `docs/STANDARDS.md`, and `docs/REVIEW.md` has a pass that checks each change against it.
- **Checks: `npm run check`, `npm run check:quick` and `npm run format`.** `check` runs the formatting, lint, complexity, type and secrets checks, then `npm test` with coverage; `check:quick` leaves out the end-to-end tests (Decision 23, AGENTS.md).
  - Tools: Prettier, ESLint 10 (recommended TypeScript, React Hooks and jsx-a11y rules, complexity 15), ruff format and ruff check (C901 at 15), tsc, ty, gitleaks over every commit on every branch and the files on disk, Vitest and pytest coverage of at least 80%.
  - typescript-eslint can't read TypeScript 7, so the top-level `typescript` package is TypeScript 6's API, for the linting only; the frontend's `tsc` is still 7.
  - Fixed what they found, without loosening a rule: 18 `any` and 4 functions over the complexity limit in the frontend, 6 React Hooks findings (including two components created while drawing and a cache written while drawing in `Board.tsx`), 2 accessibility findings, 13 ruff and 6 ty findings in the backend.
  - One rule is off, with the user's agreement: React Hooks' `incompatible-library`, for `DataTable.tsx` only, because TanStack Virtual's `useVirtualizer` has no version React Compiler can memoize and the project doesn't use the compiler.
  - Coverage: 51 new unit test files, and additions to 14 existing ones, took the frontend from 58% to over 93% on every metric. The backend is at 96%.
  - Behaviour changes on the way: the deal form's "isn't at" warning now goes once another contact is chosen, Recent activity's time is now a button that opens its tooltip, and Ctrl+Enter is handled on each of the activity form's fields.
- **Fixed: a keyboard move skipped an empty column in a tall window.** In a window about 1080 px or taller, an arrow key aimed at an empty column left the card where it was, or sent it on to the column after, because the closest-corners collision measured the tall column's far corners. A keyboard drag now goes where the key says (PIPE-4). The new tests fail without the fix: a Playwright test at 1440×1800 and a unit test.
- **`npm run check` passes:** formatting, lint, complexity, types and secrets; 379 Vitest tests at 97.7%, 93.5%, 98.6% and 98.8% coverage (statements, branches, functions, lines); 113 pytest tests at 96.2%; and 67 Playwright tests. In the run before it, one speed test took 116 ms against 100 ms and then passed on its rerun. Measured three times each, a dropped card's totals now take 27 to 37 ms, against 41 to 62 ms on the committed board.
- **Hooks: pre-commit, checks when the agent stops, and `.env` kept safe** (Decision 24, AGENTS.md).
  - Git's pre-commit hook (lefthook 2.3, `lefthook.yml`, installed by `npm install`'s `prepare` script) formats the staged files with Prettier and ruff format and adds the fixes to the commit, then runs ESLint and ruff check on the staged files, tsc and ty when their code is staged, and gitleaks on the staged changes. No tests, so it takes a few seconds.
  - Claude Code's Stop hook runs `npm run check:quick` when the agent finishes a turn if a file other than Markdown has changed since the checks last passed. The date doesn't count, so a docs-only turn on a new day runs gitleaks alone. If only Markdown or the git history has changed, as after editing the docs, a fetch, a merge or a commit, it runs `npm run check:gitleaks` alone, in about 6 s. Otherwise it runs nothing, so a turn that only answers a question, pushes or renames a remote ends at once. A failure blocks the stop once and sends back the failing steps' output and the summary; the stop after that runs the checks again but always goes through, and tells the user if they still fail.
  - Claude Code's PreToolUse hook refuses Edit, Write and NotebookEdit on any file named `.env`, and any Bash or PowerShell command that names one. That's by name, so a harmless command that mentions `.env`, such as a grep, is refused too.
  - Tested: the `.env` hook on 21 sample tool calls, then live in a session, where it refused a Write and a shell redirect. The Stop hook run three times on the real checks: silent on the clean tree, blocking with the Prettier and ESLint output when a badly formatted file with an unused variable was added, and only warning the user on the stop after a block. What it runs, timed after each kind of change: a new file and a deleted file each ran `check:quick` (143 s); a new commit with the same files, and that commit's branch deleted again, each ran gitleaks alone (6 s); and nothing changed, or a new branch name on an existing commit, skipped (0.3 s). An earlier test also showed that a file whose contents change while its git status stays the same runs `check:quick`. The pre-commit hook: a real `git commit` with one problem for each check was stopped by all five checks, after Prettier had fixed and restaged the formatting, and no commit was made. A run with a file staged in part formatted the staged part only and left the rest unstaged, and a commit of Markdown alone skipped all but gitleaks.
- **CI: `.github/workflows/ci.yml`** (Decision 25, AGENTS.md). One job, `check`, on every push to any branch, with no secrets: gitleaks 8.30.1 across every commit and the files first, before anything is installed, then Node 26 and the latest uv, `npm ci` and `uv sync`, and `npm run check` with the runner's own Google Chrome. If the run fails, the Playwright report is uploaded. The actions are `actions/checkout@v7`, `actions/setup-node@v7`, `astral-sh/setup-uv@v10.4.2` (it has no major version tags) and `actions/upload-artifact@v7`.
  - Checked so far: each action exists at that version, with the inputs the workflow uses; the gitleaks download's SHA-256 matches its release's checksum file; Prettier parses and accepts the workflow; and gitleaks passes with the workflow in the repo.
  - First run on GitHub: every step passed but the end-to-end tests, where 66 of 67 passed. axe reported the "required" marker in three of the Add deal form's labels as too faint (`color-contrast`).
- **Fixed: axe could measure a dialog while it was still fading in.** The dialog fades in over 160 ms, and the test ran axe as soon as the dialog counted as visible. Its trace from GitHub showed axe running during the fade, while the text was still partly see-through, which lowers its contrast. Once the fade ends, the markers' muted ink on white is about 5.1:1, above the 4.5:1 that small text needs, so the app was fine; on a faster machine axe happened to run after the fade. Each axe check now first waits for the animations that end, leaving endless ones such as a skeleton's pulse running (Decision 12).
  - Checked with a throwaway test. With the fade frozen 60 ms in, axe flagged the same markers, and the labels too; at 100 ms, 140 ms and at rest it flagged nothing. With every animation slowed tenfold through Chrome's DevTools, as on a much slower machine, axe straight after the dialog appeared flagged exactly CI's markers, and after the new wait (1.3 s) nothing. The accessibility tests pass.
  - Second run on GitHub: the dialogs passed, and the same test failed at its last step. It found no tables on the dashboard because it counted the "Show as table" buttons before the charts had loaded, and `count()` doesn't wait, so it clicked none; the page at the failure showed all four buttons, unclicked. The test now waits for the four buttons first. With every API answer delayed 1.5 s in a throwaway test, the old steps left 0 tables and the new ones 4. The accessibility tests pass.
  - `npm run check` on this machine passed everything but the speed tests: 379 Vitest and 113 pytest tests with their coverage, and every end-to-end test that ran. One speed test went over (Contacts search, 120 ms against 100 ms), and on the rerun another (Deals search, 100 ms). The machine was overloaded, with a load average of 22 on 4 cores and Vitest taking 2 min instead of 1 min 11 s. No app code has changed since the last full pass, and CI on GitHub passed the same speed tests on the same code, so the next CI run is the measure to trust.
- **Harness discipline: `docs/IMPROVE.md`.** At Deploy, after the review fixes and before the merge, the agent looks back at what went wrong on the change, turns a mistake made twice into a correction in AGENTS.md or the review, a suggested standard, or a check, removes what's out of date, and improves IMPROVE.md itself. `AGENTS.md` says when to follow it, and the spec's layout lists it.

## Dark mode (branch `dark-mode`)

- **Plan: done.** `docs/changes/dark-mode/intent.md` and `plan.md`.
- **Build: done**, phase by phase from the plan.
  - Phase 1, tokens split by role: done. The tokens that did two jobs were split (`--hero`, `--inverse` with `--on-inverse`, `--on-primary`, `--link`, `--danger-text`), and every colour written in a component's CSS became a token. The charts take their colours as `var()` (Decision 27), so `lib/tokens.ts` and its test are gone. Light screenshots of every page and state, taken before and after, were identical to the pixel.
  - Phase 2, the switch: done. "Dark mode" at the foot of the sidebar, `lib/theme.ts`, and a script in `index.html` that applies a saved dark mode before the page is drawn (Decision 26). If the browser blocks site data, the switch still works until a reload and says the choice can't be kept.
  - Phase 3, the dark values: done. The `:root[data-theme='dark']` block in `tokens.css`, `lib/contrast.ts` and `styles/tokens.test.ts`. The dashboard and pipeline were agreed from screenshots before going further.
  - Phase 4, every screen in dark mode: done, checked by eye in Chrome. The pages and record pages, forms with errors, delete dialogs, the search, card menus, a card being dragged, toasts (including the error toast), the "stopped running" banner, the page error, loading shapes, empty lists, tooltips, the charts' tooltips and tables, the stage control on each stage, hovers and focus rings. Nothing needed changing after Phase 3.
  - Phase 5, end-to-end tests: done. `e2e/theme.spec.ts` (7 tests), and the three accessibility tests that depend on colour now run in light and dark mode, using `openInDarkMode` from `e2e/support/fixtures.ts`.
  - Phase 6, finishing: the four screenshots are in `docs/changes/dark-mode/`. Light mode compared again with the screenshots from before the change: only the switch at the foot of the sidebar differs, apart from the sample data's times, which a reseed moved. `docs/spec.md` describes dark mode (GEN-6, NAV-4, A11Y-3, Decisions 26 and 27, the dark colour table).
- **Beyond the plan:**
  - More tokens came out of the split: the toast's success icon and focus ring on Sea Mist (`--on-inverse-success`, `--focus-ring-on-inverse`), the ticked checkbox (`--checkbox-checked`, `--checkbox-tick`), and the muted count on a selected filter (`--on-inverse-muted`).
  - The Midnight key for expected revenue in the open pipeline's legend didn't show on black, so in dark mode it sits on a grey chip (`--expected-key-ground`, transparent in light mode).
  - The error toast sets its own white text, which it used to take from the toast.
  - The theme test is `lib/theme.test.tsx`, because it draws a component. The blocked-storage message is tested in `AppShell.test.tsx`, beside the switch that shows it.
- **`npm run check`:** formatting, lint, complexity, types and secrets passed; 397 Vitest tests at 97.7%, 93.6%, 98.7% and 98.8% coverage (statements, branches, functions, lines); 113 pytest tests at 96.2%; and 76 of 77 Playwright tests. The one that failed was a speed test: a card moved by its menu took 101 ms against 100 ms, with a load average of 12 to 14 on 4 cores from other programs. The speed spec passed when rerun alone.
- **Test stage, by hand: done, passed.** Edge, Firefox and Safari, in both modes, including the browsers' own date pickers, dropdown lists and scrollbars, and the charts; and the switch with VoiceOver, which says its name, "Dark mode", that it's a switch, and whether it's on or off.
- **Review: done**, against `docs/REVIEW.md`, with no Important findings. Fixed since: the comments in `lib/theme.ts` and `ThemeSwitch.tsx` that cited the plan's risk 7 now cite NAV-4 and Decision 26. The change to the Stop hook, which took the date out of its fingerprint and wasn't part of dark mode, moved to its own branch, `stop-hook`, off `main`.
- **Deploy: the harness improved** (`docs/IMPROVE.md`).
  - Happened twice, now a check: code citing a change's plan or intent. The MVP left "(plan, Decision 4)", "(plan, Decision 13)", "(plan, risk 7)" and `SC1` to `SC9` in 11 files, and dark mode cited "risk 7" again. `npm run check:citations` (`scripts/check-citations.mjs`) now fails on them, and runs in `npm run check` and `check:quick`. The 12 lines now cite the spec's IDs, which were already beside most of them. Tested: it caught a citation planted in a new, untracked file and passed once it was gone, with nothing flagged in the code as it stands, `rules.py`'s "Step 1" to "Step 5" included. AGENTS.md and the spec's Decision 23 and layout describe it.
  - Raised three times by the person: the Stop hook running `check:quick` on a turn that changed no code. Its last cause, a new day, is fixed on `stop-hook`, since merged.
  - Out of date: the review policy was `docs/review.md` in git, while IMPROVE.md, this file and every review request called it `docs/REVIEW.md`, which only works on a disk that ignores case. It's now `docs/REVIEW.md`, like the other docs, and the spec's layout and this file say so.
  - `docs/IMPROVE.md`: step 1 says where to find the person's corrections and what the checks caught; step 2 says how to tell a second time, without reading past change folders; it now keeps a list of mistakes seen once, so the next one is noticed; it checks the case of every path the harness names; and it records each round here.
  - Suggested for `docs/STANDARDS.md`, for the person to make: rule 10 could add "never a change's intent or plan".

## Subagents (branch `subagents`)

- **Two project subagents: done** (Decision 28). Both run on Sonnet, report what they find and change nothing.
  - **`reviewer`** (`.claude/agents/reviewer.md`) reviews a branch against `main` with `docs/REVIEW.md`, reading AGENTS.md, the spec, the standards and the change's own folder, and reports its findings by severity. It has Read, Grep, Glob and Bash. A PreToolUse hook in its file, `.claude/hooks/reviewer-read-only.mjs`, lets its Bash run only commands that read, since Claude Code can't limit Bash through a subagent's tool list.
  - **`ui-check`** (`.claude/agents/ui-check.md`) checks the running app with the Playwright MCP server, with the brand skill loaded: each page, a record page of each kind, the Add deal dialog, the search and a card menu, at 1280 × 800, in light and dark mode. It saves its screenshots in `.playwright-mcp/ui-check/`, which git ignores, and reports what's broken and what's off-brand. It has no Bash, and not Playwright's `browser_run_code_unsafe`, so it can't start the app or change the code. It changes no data and leaves the browser in light mode.
- **Tested:**
  - The reviewer's hook on 104 sample commands: it let through all 35 that only read, such as `git diff main...HEAD`, `git grep`, `grep -rn … | head`, `find … \( … \)`, `git branch -vv` and `git show HEAD:docs/spec.md | head`. It refused all 69 others, such as `git commit`, `git branch -D`, `git tag v1`, `git diff --output=…`, `git -c core.pager=…`, `echo … > file`, `sed -i`, `find -exec`, `sort -o`, `$( )`, backticks, `<( )`, here-documents, `GIT_PAGER=… git log`, `npm test` and `ls | xargs rm`. Input it can't read is refused too. Run through the agent file's own command line from another folder, it refused `git push` and allowed `git log`.
  - Both agent files' frontmatter parses as YAML, with the fields Claude Code's documentation lists. Prettier and ESLint pass on the hook.
- **First runs: done.** A new `.claude/agents/` folder may need Claude Code restarted before it's found. The reviewer's hook runs only once this folder is trusted in Claude Code, and not in a `-p` session.
  - `ui-check` on the Dashboard and the Pipeline, with a card menu, in light and dark mode: nothing broken or off-brand. Not fixed yet, two small things on the Dashboard: the follow-ups' detail lines are cut off with an ellipsis and can't be read in full, and the Open pipeline panel's footer wraps its pill and links onto two lines each.
  - `reviewer` on the dark-mode harness commit, 219d60c. Fixed from its findings: the spec's summary of `npm run check` now names the citation check; `check:citations` skips `package-lock.json` and `uv.lock`, whose hashes could look like "SC12" by chance; it reports a line that matches two patterns once, and counts lines; it also catches "(intent" and "(see plan"; and its step is labelled "Citations (spec IDs, not a plan)". Checked on planted files, which were then removed. Its finding that Decision 23 leaves the check out was wrong: the check is listed there.
- **CI leaves out the end-to-end tests: done** (Decision 25). `.github/workflows/ci.yml` runs `npm run check:quick` in place of `npm run check`, and no longer uploads the Playwright report, which only the end-to-end tests wrote. They still run on this machine in `npm run check`. AGENTS.md and the spec's layout and Decision 25 say so. Its first run on GitHub, on `main`, passed in 1 min 19 s.
- **Seen, not fixed: two tests near their time limits.** In a full `npm run check` that overlapped the Stop hook's own checks, `frontend/src/main.test.tsx`'s "starts the app in the page's #root element" went over Vitest's 5 s, as it imports the whole app inside the test, and `e2e/accessibility.spec.ts`'s "axe finds no WCAG AA problems on any page" went over Playwright's 30 s in both modes. Run alone afterwards, `check:quick` passed (397 Vitest tests) and the accessibility spec passed (10 tests). An earlier `check:quick` had also failed at Vitest, with its output lost. The unit test still runs in CI, on a slower machine.

## Multi-user (branch `multi-user`)

- **Intent: written and questioned.** `docs/changes/multi-user/intent.md` holds the course's text and the answers to three questions. `npm run dev` uses Supabase, and a separate `npm run dev:local` runs on SQLite with a test user. A person's name is their display name in Supabase, or else the part of their email before the @. Records show who added them and who last changed them. Stage and status changes show who made them, and the tables get an "Added by" column. Search was already built (SRCH-1), so this change only makes sure it works on Postgres.
- **The spec split by area: done.** `docs/spec.md` is now a short summary of the product with an index. The detail moved word for word into 16 files in `docs/specs/`, one per area, such as `deals.md` or `visual-design.md`, and the index says which file holds each ID. Details and decisions keep their numbers, now written "Detail 17." and "Decision 16.", because each file holds only some of them.
  - AGENTS.md says to read the summary first, then only the area files a change touches, and to keep them up to date in the same change. REVIEW.md checks the area files, with a new pass for keeping them up to date. The reviewer and ui-check now read the area files, and the mockups' README points to `visual-design.md`. No code changed.
  - Checked with a script: every line of the old spec is in exactly one file, apart from its headings and the intros the summary now carries, and each file holds the IDs the index gives it.
- **Plan: written.** `docs/changes/multi-user/plan.md` splits the work into three phases: sign-in and the database, then search, then the user menu. Its parts never share a file, so each can go to its own agent. It also lists the files that change, the risks, and the tests and checks that prove the work. It adds four dependencies, each with the reason for it: psycopg, alembic, PyJWT and supabase-js. Nothing is built yet.
- **Build: phases 1 to 3 written, and tried against Supabase.** The code, the tests and the spec are in place for all three phases, and step 5 of the plan ran against your Supabase project.
  - Phase 1, sign-in and the database: Supabase Auth in the browser, every `/api` route checking the token against Supabase's published keys, a `users` table, who added and last changed each record and who made each timeline entry, Postgres through the session pooler, Alembic migrations run at start with row-level security on every table, local mode with the test user (`npm run dev:local`), `npm run build` and `npm start`, and `render.yaml`. The tests all run in local mode, sign in once per run with a key made at run time, and fail if the browser sends a request off this computer.
  - Tried `npm run dev:local` on a copy of the existing `data/accountable.db`, from before migrations: it was upgraded with every row kept (25 organizations, 80 contacts, 60 deals, 200 activities, 202 events), all by "Sample data", the case-insensitive indexes rebuilt and no broken links. The original file wasn't touched.
  - Phase 2, search: the top bar's search lowers text the same way on SQLite and Postgres (`db.fold()`, Decision 35), so "élan" finds "ÉLAN Studio". Before, SQLite changed only A to Z.
  - Phase 3, the user menu: your initials at the right of the top bar open your name and email, the theme (Light, Dark or System) and Sign out. The "Dark mode" switch in the sidebar is gone. **System is now the default with nothing saved**, where it used to be Light (the plan's risk 17): to keep Light, change the default in `lib/theme.ts` and `index.html`.
  - axe found two problems in the first version of the menu, both fixed: the button's name didn't contain the initials it shows, and a modal menu hid the page from screen readers while leaving it focusable. The menu is now non-modal, like the card menu.
  - **`npm run check` passes:** formatting, lint, complexity, types, citations and secrets; 448 Vitest tests at 97.7%, 93.3%, 98.6% and 98.9% coverage (statements, branches, functions, lines); 194 pytest tests at 94.5%; and 92 Playwright tests, the speed tests included. That run had a settings file in the project folder; the tests never read it.
  - Unit test times: with the machine otherwise quiet, the slowest pytest test took 0.86 s, and `main.test.tsx` 0.2 s, now that it mocks the app, the session and the providers. In the full Vitest run with coverage, on a machine with a load average of 12 to 21 from other programs, `main.test.tsx` once took 1.2 s and a contact form test 1.04 s; alone they take 0.2 s and 0.3 s.
  - **ui-check, light and dark:** the sign-in screen, the user menu, "Added by" and "by <name>", and every page, record page, dialog and menu it covers. No console errors and nothing off-brand. It found the tables cut off at 1280 px: an amount ("$109,0…"), the status pills and "Sample data". Each table's columns added up to 100% beside the 96 px actions column, so the browser shrank them all. The widths now add up to about 91%, set by measuring each column at 1280 px: amounts, probabilities, stages, close dates with their "Late" badge, statuses, phone numbers, counts, "Added by" and every header with its sort icon now fit. Names, organizations, job titles, emails and websites are cut off with an ellipsis, deal names at about 100 px.
  - **Cut-off text at 1280 px: fixed** after a second ui-check. In the tables, text columns wrap onto a second line within the 44 px row (`wraps` in `lib/table.ts`), with widths measured again, and a tooltip gives the whole text when two lines aren't enough. On the dashboard, the follow-ups' and recent activity's detail lines wrap, and the follow-ups list can be 840 px tall before it scrolls. With the sample data nothing is cut off, and `e2e/layout.spec.ts` checks that. Long emails and websites break mid-word. Amounts up to $99,999,999 fit in the Deals table, and a late deal's pill goes above its date when both don't fit.
  - Seen, not changed: on record pages a long website or email breaks mid-word, and Recent activity on the dashboard doesn't say who did each thing, which the spec doesn't ask for there.
  - **Step 5, on Supabase:** the project signs with one ECC P-256 key (ES256). It has one confirmed user, with no display name yet. `npm run build && npm start` made the tables in a few seconds: migrations at 0002, with 25 organizations, 80 contacts, 60 deals and 200 activities. `/api/config` names the same project, and every API route answers 401 without a sign-in or with a forged token. You then signed in as yourself and tried the app, and everything worked as expected.
  - **Criterion 8, met:** row-level security is on for all seven tables, `alembic_version` included, with no policies. With the publishable key, Supabase's own API reads each table as empty and refuses an insert ("new row violates row-level security policy"). An update or delete matches no rows. The API roles keep Supabase's default rights on the tables, so row-level security is what stops them. Supabase's advisors list no table without it.
  - **Advisors, not the app's:** the security advisor warned that `public.rls_auto_enable()` could be called through the API. Supabase made it with the project, for the "automatic RLS" setting: the `ensure_rls` event trigger runs it to turn on row-level security for new tables. Fixed on the live database by hand, not by a migration: you revoked `execute` on it from `public`, `anon` and `authenticated`. Checked afterwards: both warnings are gone, the trigger is still enabled and all seven tables still have row-level security. A new Supabase project would need the same `revoke`. The advisor still says leaked-password protection is off, which is a paid feature, so it stays off.
  - **The build:** Vite warns that the one JavaScript file is 1.5 MB (446 kB compressed), over its 500 kB hint. Not looked into yet.
  - Seen, not changed: in the menus, the arrow keys move between the items, as the WAI-ARIA menu button pattern has it, and you decided that's fine. Tab does nothing inside a menu, because Radix ignores it there; the pattern has Tab close the menu and move on.
  - **The reviewer's findings, fixed so far:** a save that changes nothing no longer changes "Last changed by", for every kind of record (`changes.py`); today and the months follow Amsterdam's time, not the server's, since Render runs on UTC; large amounts fit in the Deals table; the banner for a server that's down no longer says to run `npm run dev`; `/docs`, `/redoc` and `/openapi.json` are closed; and VS Code no longer loads the settings file into its terminals. Sign-ups are off in the Supabase project, checked on its public settings, and the spec now says they must stay off (AUTH-2).
  - **Still open from the review:** sample data interrupted on the first start is never loaded again; two people moving cards at once on Postgres, and a failed token refresh signing someone out, both not reproduced; `/api/config` is kept in React state.
  - Not done yet: `npm run check` with the settings file moved aside, and the Render service.
- **Deploy: the harness improved** (`docs/IMPROVE.md`).
  - Happened again, now a check: two runs of the checks at once. On `dark-mode`, `subagents` and this branch, the Stop hook started `check:quick` beside a run the agent had left in the background, and Vitest failed on its shared coverage folder. `npm run check`, `check:quick` and `npm test` now refuse to start beside each other (`scripts/current-run.mjs`), and the Stop hook leaves the checks to the next stop (Decisions 23 and 24). Tested beside a real run: `npm test` refused, the hook started nothing and recorded no pass, and a file left by a run that was killed, is over an hour old or can't be read was ignored.
  - Happened again, now rules in AGENTS.md:
    - Tests running out of time on a busy machine, on the same three branches: run one thing at a time, and rerun a test that timed out once, on its own.
    - The plan's checks by hand left until after the review: `npm run check` with the settings file moved aside still isn't done. They now come before the review, and `docs/REVIEW.md` has the reviewer flag any without a result here.
    - Shell commands refused because they named the settings file, five on this branch and one on `harness`, most of them only writing about it in a document. AGENTS.md now says to use Edit or Write for that.
  - Happened again, already a check: text cut off at 1280 px, first seen on `subagents`. `e2e/layout.spec.ts` has checked it since this change's fix.
  - Out of date, corrected above: `stop-hook` is merged, and CI's shorter run has passed on GitHub. The setup steps above now say to turn off sign-ups in Supabase, which only the spec said. Every path and npm script that AGENTS.md, the review policy, IMPROVE.md and the docs they name give exists, in the same case.
  - `docs/IMPROVE.md`: it says how to pick out this change's sessions and find the hooks' blocks in them, which repository `gh` must be pointed at, that a mistake made several times on one change counts as twice, and to test a new check. Five new mistakes are under "Seen once", and the three dealt with are gone.

## Responsive design (branch `responsive-design`)

- **Intent: written and questioned.** `docs/changes/responsive-design/intent.md` holds the change's text and the answers to five questions: WCAG 2.2 AA, a tab bar on phones, the pipeline one stage at a time, a card for each table row, and proof by tests and on a real phone.
- **Plan: written.** `docs/changes/responsive-design/plan.md` has seven phases, the risks and the tests. It changes nothing in the backend and adds no dependencies. The check by hand is on an iPhone and a 2022 iPad Air, which gets the tablet layout both ways up. It was brought up to date with the spec after Design.
- **Design: spec done.** The spec describes the app with this change in it. A new area file, `docs/specs/screen-sizes.md`, says which of the three layouts a window gets and what they share, and 14 other area files say what each part looks like in them. New IDs: GEN-7, TBL-7, PIPE-8, A11Y-7, A11Y-8 and Decisions 38 to 40. GEN-3 moved to the new file. Error messages stay until they're closed, on every screen, for WCAG 2.2.1. Checked with a script: each ID is defined once and the index names its file.
- **Build: all seven phases written and committed.** The layouts, the tab bar and the rail, cards for tables, the pipeline one stage at a time, press and hold to drag, the menu's four moves within a stage, the dashboard, record pages, forms and full dates, with the tests the plan lists. The spec, `docs/STANDARDS.md` and ui-check describe it as built.
  - Decided while building, and now in the spec: "upright" means a window under 500 px wide; a page that a link opens starts at its top; a turned phone's sign-in panel is at most 480 px wide; a tablet's form dialog is 600 px wide, so its dropdowns' text fits; and on hover a Delete button's text is Midnight on the Raspberry tint, because red on it was only 3.99:1, on `main` too.
  - **A real slowdown, found by the speed tests and fixed.** Sorting a table's 3,000 rows took about 30 ms longer than on `main`. Splitting the table from the cards had made the whole array of rows and TanStack's headers into props, and React's development build, which `npm run dev` runs, compares every changed prop three levels deep. They're now looked up a row at a time. Measured on both versions in turn, 40 sorts each: the fastest Contacts sort was 15 to 17 ms on `main`, 45 to 49 ms before the fix and 15 to 17 ms after it.
- **Checked by hand, by the agent:**
  - Edge 159: every page and a record page of each kind fits at the three layouts, with no console errors, and a card's menu opens. Firefox 162: the dashboard, the pipeline, Deals, a contact and a deal fit at the three layouts, with no console errors.
  - The page at 400% zoom (320 px wide), and at 200% on a computer and a tablet: nothing is cut off or scrolls sideways.
  - Wider text spacing (WCAG 1.4.12) found a real fault, now fixed: a contact's name on a pipeline card was cut off. Phone numbers in the Contacts table, an organization's website under its name and the follow-ups' buttons on the smallest phone now wrap too.
  - A phone with its text at 200%, which gives the page 195 px: the tab bar now scrolls, so every page can be reached. A few of the dashboard's chart values still run past the edge there. WCAG asks for 320 px, so they're left.
  - Dark mode by eye at the three layouts. The eight screenshots are in the change's folder, with sample data only.
- **ui-check at the three sizes, light and dark:** nothing broken and no console errors. Fixed from its findings:
  - A phone's card menu showed only part of itself, ending neatly after "Negotiation", so Won, Lost and "Delete deal" looked missing. It now opens beside its button, with the window's whole height, and `e2e/phone.spec.ts` checks that all of it shows.
  - Where a record's key facts wrap on an upright phone, no dot is left at the start of a line. "⌘+Enter saves" is no longer shown on a phone or a tablet.
  - Found while fixing those: the activity types were 32 px tall on a phone, not 40, because the phone's rule came before the general one. A script found no other rule overridden like that.
  - Seen, not changed, because `main` has them too: on a computer, the Open pipeline panel's footer wraps its pill and link, and the Organizations table's "Open deals" heading wraps, with its sort icon some way from the words.
- **`npm run check` passes:** formatting, lint, complexity, types, citations and secrets; 526 Vitest tests at 97.8%, 93.3%, 98.4% and 98.9% coverage (statements, branches, functions, lines); 204 pytest tests at 94.9%; and 146 Playwright tests, the speed tests on a computer's and a phone's window included. The full run before it had one failure: a test counted every button on a timeline entry, and an entry's time is now a button that opens the full date. It now checks that a stage change has no Edit or Delete.
  - After the fixes from the iPhone, a full run passed everything but the speed tests, with 527 Vitest tests now. On a Mac in use, at a load of 43, Deals' filter took 173 ms, and the seven speed tests after it were skipped. Run again on their own, another failed, the phone's Deals search at 117 ms. So it was looked into as a real slowdown: over 80 searches the phone's took 24 to 31 ms in the middle, about the same as a computer's, with a rare one at 158 or 190 ms, and nothing of the app's stood out in a profile. A third run, on a calmer Mac, passed all ten. The limits weren't changed.
  - The speed tests take the middle of three tries, so two slow moments on a busy Mac fail them. Run them with little else open.
  - After the website links, on Dec 23: a full run passed everything but the speed tests, with 531 Vitest tests, 204 pytest tests and the 136 other end-to-end tests. All ten speed tests passed on the same code, but not in one run. **The pipeline on a computer is close to its limit of 100 ms for a moved card.** On a Mac in use it failed four runs of five that day, at 108 to 196 ms: 111 ms in that full run, which skipped the four after it. It then passed on its own.
  - This branch isn't the cause. With `main` and the branch timed in turn, a dropped card took 121 ms in the middle on `main` and 125 ms here, and one moved by its menu 92 and 88 ms. So on this Mac, `main` is close to the limit or over it too.
- **On the iPhone and the iPad, checked by you:** upright and turned, in Brave, which runs on Safari's engine there (WebKit). After the two fixes below, everything looks and feels right.
  - You found that a form with a date field was a few pixels too wide when the phone is upright, and scrolled sideways. Safari there sizes a date field its own way after the CSS, so its padding and border came on top of the full width (WebKit's `RenderThemeIOS.mm`). Fixed in `Field.module.css`, for the iPhone and iPad only. Copying Safari's sizing in Chrome made the form scroll, and the fix stopped it, but the end-to-end tests can't catch this, as they run in Chrome.
  - You also found a contact's timeline untidy on the upright iPhone, now fixed: the details and the follow-up have the full width under the description, a pill that wraps lines up with "Done", and the tick is centred in its box however the browser places text. "Dec  23" was one space in the numbers' font, so a date in a sentence now has the text's font, as "Closes Dec 31" on contact and organization pages does too.
- **ui-check again on Dec 23, after the fixes from the iPhone:** every page, the user menu, Add deal, the search and a card's menu, at the three sizes, light and dark. Nothing broken, and no console errors or warnings. From its findings:
  - The spec was wrong in two places, now corrected: a record's key facts have no dot before a status badge or a stage, and a ticked checkbox in light mode is dark green with a white tick. The app is the same as on `main` in both.
  - A website is now shown without its "www.", which you chose, and a long one goes onto a second line after a dot (`WebsiteLink`), in the Organizations table, its cards and an organization's page. The link still opens the full address. The table sorts by what it shows and finds a website with or without the "www.". A name too wide for its column still breaks inside a word: with the sample data, 3 of 25 on a phone (21 before), 8 on a tablet (20 before) and 2 on a computer (20 before). Emails still break inside a word.
  - Seen, not changed, because `main` has them too: on a computer, the Deals table's "Main contact" and "Added by" headings wrap as "Open deals" does.
- **Review: done on Dec 23, and its findings fixed,** by the reviewer, against `main`. Each finding was checked in the code and, where it's about behaviour, tried in Chrome.
  - Fixed, Important: an error that was on screen before a form opened couldn't be closed, and on a tablet or a computer pressing its X closed the form and lost what was typed. Radix turns off the pointer for what's under a dialog, and the press went through to the page behind it.
  - Fixed, Important: a dashboard chart's rows had a click handler on a `div`, which STANDARDS.md forbids. A tap now reaches them through their hover and a pointer cursor, which WebKit's source counts as something to tap. You've tried it on the iPhone, and it works.
  - Fixed: "Log activity" added to the browser's history, so Back took two presses to leave the record.
  - Fixed: a lasting error could cover the control with the keyboard's focus (A11Y-2). Messages now move to the other side of the screen (`lib/useClearOfFocus.ts`), take at most 30% of a phone's height, and lie under an open menu.
  - Fixed, found while checking and on `main` too: a failed move from a card's menu showed "Moved…" beside "Couldn't move…". "Moved…" now waits until the move is saved.
  - Not a fault in Chrome: Back to a long stage on a phone was said to lose your place. It returned to the same place, also with the browser slowed down 12 times. Not tried in Safari.
  - Tests: the one for turning the phone now has a real filter and sort and checks that the list keeps them. The speed tests now also time the tablet's cards and the phone's dashboard.
  - After the fixes, a full `npm run check` passed everything but one speed test, with 536 Vitest tests, 204 pytest tests and 148 of the 157 end-to-end tests. The pipeline on a computer ran out of time at a load of about 35, while macOS was indexing files, and the eight speed tests after it were skipped. All nine then passed, run apart from the rest. That pipeline test has now failed five runs of seven on Dec 23.
- **The rest of the plan's checks by hand, done by you after the review's fixes: all passed.**
  - On the iPhone and the iPad, in Safari: a look at the pages, logging a call and adding a deal with the keyboard open, and on the iPad pressing and holding to drag a card.
  - On the iPhone: VoiceOver on the tab bar, the cards and moving a card, text at 200%, and a tap on the rows of the dashboard's two charts, which the review's fixes changed.
  - Safari on the computer at the three layouts.
- **The full `npm run check` passes in one run, on the final code** (Dec 23, on a quiet Mac): 536 Vitest tests at 97.7%, 92.9%, 98.4% and 98.8% coverage (statements, branches, functions, lines), 204 pytest tests at 94.9%, and all 157 end-to-end tests, the 14 speed tests included. That was the last of the plan's checks.
- **Four end-to-end tests that failed on every run on Dec 24: fixed.** They sent keys or changes within a few milliseconds of each other, which found one fault in the app and two in the tests.
  - Fixed, in the app: a second change to a table's search, sort or filter, made before the address had the first, brought the old value back. Clearing the search and picking a filter at once showed the old search again. `useTableParams` now writes the whole of the table's latest copy each time (Decision 11), and a link to an address that such a change had skipped is followed. Two new Vitest tests fail without the fix.
  - Fixed, in the tests: dnd-kit starts listening for the arrow keys, and Radix moves a menu's focus, in a timer. `pickUpAndMove` and `e2e/menu.spec.ts` now wait for that before the next key. No time limit was changed.
  - The four passed five times each, then `npm run check` passed in one run: 538 Vitest tests at 97.6%, 92.8%, 98.4% and 98.8% coverage, 204 pytest tests at 94.9%, and all 157 end-to-end tests, the speed tests included.

## i18n (branch `i18n`)

- **Intent: written and questioned.** `docs/changes/i18n/intent.md` holds the change's text and the answers to eight questions: a picker in the user menu and on the sign-in screen, System as the default from the browser's languages, the choice kept in the browser, formats that follow the language, translated stages, statuses, activity types and industries, informal Dutch and Spanish, Spain's Spanish, and a check of the Dutch by you. No Spanish speaker will check the Spanish.
- **Design: spec done.** The spec describes the app with this change in it. A new area file, `docs/specs/language.md`, holds the languages, the main terms in all three, and how it works, and 12 other area files say what changes in them. New IDs: LANG-1 to LANG-5, details 28 and 29, and Decisions 41 to 44. Found while writing it: "Onderhandeling" and "Gekwalificeerd" don't fit a stage button on a small phone, "Organizaciones" doesn't fit the tablet's rail, and Chrome's date fields follow the computer's settings, not the page's language. Checked with a script: each new ID is defined once, the index names its file, and every link between the spec's files works.
  - Added at your request: a lint rule that refuses text written in the frontend's code (Decision 23). Tried on today's code with a temporary config, it reports 515 places in 67 files, and all but about 25 are text to translate. It went in with the build, as did its lines in AGENTS.md and `docs/STANDARDS.md`.
- **Plan: written.** `docs/changes/i18n/plan.md` has nine phases, the risks and the tests. It adds i18next and react-i18next, and changes nothing in the database.
- **Build: done, all nine phases.** Every text is in three catalogues, the picker is in the user menu and on the sign-in screen, formats and typed amounts follow the language, and the server's errors have codes. The spec, `docs/STANDARDS.md`, AGENTS.md and ui-check describe it as built.
  - Decided while building, and now in the spec: components use the app's own `useText`, which is lighter than react-i18next's hook (Decision 42); a table's column can have its own width in one language, because no single set fitted "Probability", "Toegevoegd" and "principal" at 1280 px; and on a stage of the board the Dutch button says "Deal", because "Deal toevoegen" doesn't fit beside "Onderhandeling". A screen reader hears the whole "Deal toevoegen aan Onderhandeling".
  - Longer words, found by going through every page in both languages at nine sizes, and fixed: stage names wider than their button on a small phone and than their column on the board, "Organizaciones" wider than the tablet's rail, table headings without room for their sort icon, and "Te laat" in the dashboard's dark panel, which read as one word. In English, the tables keep the column widths they had.
  - **A test that had stopped testing, fixed:** after the stages and statuses lost their fixed names in phase 5, `e2e/support/tables.ts` compared nothing when it checked those columns' sorting, and passed. It now looks the names up and fails on one it doesn't know. Nothing type-checked `e2e/` then, so this didn't show. A one-off type check of the folder found no other like it.
- **`npm run check` passes in one run** (Dec 24): 609 Vitest tests at 97.8%, 92.9%, 98.5% and 98.9% coverage (statements, branches, functions, lines), 230 pytest tests at 95%, and all 180 end-to-end tests, the speed tests included. That was on the final code, after the fix from ui-check.
  - The new end-to-end tests are in `e2e/language.spec.ts`. One goes through every page, the charts' tables and the forms in both languages, and fails on any text that's still in English or that changes after a reload.
- **Screenshots:** the dashboard and the pipeline in Dutch and in Spanish are in the change's folder, with sample data only.
- **Checked by hand, by the agent,** on `npm run dev:local`:
  - Chrome 158, Edge 159 and Firefox 162: every page and a record page of each kind, in all three languages at the three layouts. Nothing is cut off or scrolls sideways, and there's nothing in the console.
  - In Dutch, in Chrome and Edge: at 400% zoom nothing is cut off. With wider text spacing, the computer's tables cut long names after two lines, as they do in English, and the tooltip gives the whole name.
- **ui-check on the English app, at the three sizes, light and dark:** nothing broken, nothing off-brand, and nothing in the console.
  - Fixed from its findings: in the Contacts table every phone number was split over two lines, because the build had narrowed that column to make room for Dutch. English has its old widths back, and only Dutch and Spanish have their own. `e2e/layout.spec.ts` and `e2e/language.spec.ts` now check that no phone number is split, and the check fails with the narrow column.
  - Seen, not changed, because `main` has them too: in the Deals table a "Late" pill sits above its date and "Sample data" takes two lines, and a heading of two lines has its sort icon some way from the words.
- **Found by you in your read-through, and fixed** (Dec 24): the space between the `$` and the amount was too wide in Dutch and Spanish. JetBrains Mono's space is as wide as a digit, 18 pixels in the dashboard's top figures. It now comes from Instrument Sans and is 5.5 pixels there. English has no such space, and its dashboard, pipeline and Deals pages are pixel for pixel the same as before.
  - `e2e/language.spec.ts` checks the space on every page at the three layouts. It failed before the fix.
  - Measured in Chrome and Firefox. The screenshots are retaken, and the full `npm run check` passed again on this code, with the same number of tests.
- **Not checked by a Spanish speaker.** The Spanish ships as the agent wrote it.
- **The Dutch: read by you** (Dec 24). You read through the main pages and found nothing more to change. Before that, the full `npm run check` passed once more on the committed build, and the four screenshots, taken again, were identical to the ones in the folder.
- **ui-check again, on every page behind the sign-in** (Dec 24), on the committed build in English, at the three sizes, light and dark: nothing broken and nothing in the console. The local data was the same before and after. The 86 screenshots are in `.playwright-mcp/ui-check/signed-in/`, which git ignores.
  - Fixed from its findings, in the spec only: `docs/specs/visual-design.md` and `docs/specs/general.md` gave the wrong space left of the content and the wrong width. It's 8 px on a computer and a tablet, as in Mockup C, and the content is 1,008 px wide at 1280 px. The app, which is the same as on `main` here, didn't change.
- **The rest of the plan's checks by hand, done by you** (Dec 24): nothing found. They were the app in Dutch on the iPhone and the iPad, with VoiceOver on the iPhone, and Safari on the computer in Dutch and in Spanish. Every check in the plan is now done, and the branch is ready for the review.
- **Review: done** (Dec 24), by the `reviewer` subagent, with one Important finding, two smaller ones and a nit. All four are dealt with.
  - Fixed, Important: in Dutch and Spanish a screen reader heard the search's list of results as "Suggestions", a name that cmdk gives it by itself. The name is now in the catalogues (LANG-1), and stays "Suggestions" in English. A unit test checks it in each language, and the end-to-end test for texts left in English now opens the search. Both failed before the fix. The user menu, a card's menu, and the edit and delete dialogs were looked through for the same fault, and have none.
  - Fixed: the test that compares the catalogues let a singular text lose a name or a number. It now allows only the count itself to be left out. No text had the fault.
  - Not recorded: the plan has the speed tests run before and after phases 3 and 7, and no result of that comparison was kept. The speed tests pass in each full `npm run check`.
  - Fixed, in the spec: `docs/specs/architecture.md` said that every error has a code, and the `404` for an unknown address has none.
  - After the fixes, the full `npm run check` passed in one run: 612 Vitest tests at 97.8%, 92.9%, 98.5% and 98.9% coverage, 230 pytest tests at 95%, and all 180 end-to-end tests, the speed tests included.
- **Deploy: the harness improved** (`docs/IMPROVE.md`).
  - New check: `npm run test:types` also type-checks the end-to-end tests, with `e2e/tsconfig.json`, and so does the commit hook. It would have caught the sorting check that compared nothing and an import forgotten in the build. It found two small typing errors, now fixed.
  - New check: the end-to-end test for texts left in English also fails on a name for a screen reader that isn't in the catalogues, such as cmdk's "Suggestions". While trying it, the older part of the test turned out never to have seen the name of the messages' region, "Notifications ({hotkey})", because it didn't know that place. It does now. Both were seen to fail with the mistake made on purpose.
  - New in AGENTS.md: check what the spec says about the app as it is, see each new test fail once, look for the English that a library brings, and quote a file pattern in a search, because zsh doesn't run it otherwise. That last one happened eight times on this change, and a second look at the sessions found it.
  - Out of date, corrected: `docs/specs/harness.md` said that ui-check leaves the browser in light mode, where it leaves the theme it found. Every path, npm script and link that AGENTS.md, the review policy, IMPROVE.md, the agents' files and the spec give exists, in the same case.
  - `docs/IMPROVE.md`: it also looks at ui-check's findings, at commands that failed for the same reason, and at the errors listed in a long session's summaries, and says what to do for a branch that was never pushed and for a new check that trips on something right. Three mistakes under "Seen once" are dealt with and gone, and three are new.
  - CI on `main` passed after the last merge. `i18n` is pushed, and CI passed on it (`00286d2`, Dec 24).
  - The full `npm run check` passed in one run on this code: 612 Vitest tests at 97.8%, 92.9%, 98.5% and 98.9% coverage, 230 pytest tests at 95%, and all 180 end-to-end tests, the speed tests included.

## Faster loading (branch `faster-loading`)

- **Where it came from:** a review of `frontend/src` against Vercel's React performance rules, on Dec 25. Drawing was in good shape, and the time to gain was in the first load.
- **Intent and plan: written, and agreed by you.** `docs/changes/faster-loading/`. The same change adds section 12, Speed, to `docs/STANDARDS.md`, at your request.
- **Design: spec done.** New: PERF-4, what a first visit downloads, and Decision 45, why only the charts load on their own.
- **Build: done, all six fixes.** The charts' drawing loads on its own, `/api/config` is asked for while the JavaScript loads, a record and its timeline are asked for together, `@supabase/auth-js` replaces `@supabase/supabase-js`, JetBrains Mono comes with its basic Latin letters only, and browsers keep the built files for a year.
  - **Measured on built copies of the app,** `main` beside this branch, on the final code: the middle of five loads in Chrome with nothing cached, on simulated fast 4G (9 Mbps, 165 ms) with a processor four times slower, over HTTP/2 with Brotli, on the large data and a local backend.

    | | Before | After |
    |---|---|---|
    | Dashboard's figures | 1,512 ms | 1,043 ms |
    | Dashboard's charts | 1,512 ms | 1,426 ms |
    | A deal with its timeline | 1,552 ms | 1,043 ms |
    | Contacts, 3,000 rows | 1,580 ms | 1,218 ms |
    | JavaScript every page loads, with gzip | 482 kB | 324 kB |
    | CSS, with gzip | 26.7 kB | 12.8 kB |

  - **Looks the same as `main`:** 36 screenshots of the two built copies are identical, pixel for pixel. In English they're the dashboard, a deal, Contacts and the pipeline, at the three sizes, light and dark. In Dutch and Spanish they're the dashboard, a deal and Organizations, on a computer and a phone.
  - **A fault this comparison found, and fixed:** the plan's way of importing the fonts changed the spacing in words that start with "A", such as "Accountable". Fontsource's files for one alphabet don't say which letters they're for, so the accented letters' file also drew the ordinary ones. No test had seen it. `build.test.ts` now does.
  - **A chart that's loading or can't be loaded** was looked at in light and dark mode, and nothing around it moves.
- **Signing in, in local mode, by the agent, on the built app:** a session made by `main`'s build still works on this one, also after a refresh. Signing out clears it, a wrong password says so, and `/api/config` is asked for once.
- **Tests:** each new one was seen to fail with what it checks broken on purpose. The three for an address without an ID passed at first even then, because they looked before a request could go out. They now wait.
- **`npm run check` passes in one run** (Dec 25): 626 Vitest tests at 97.8%, 92.9%, 98.5% and 98.9% coverage (statements, branches, functions, lines), 231 pytest tests at 95%, and all 183 end-to-end tests, the speed tests included.
- **The plan's checks by hand, done by you** (Dec 25): nothing found. They were signing in with real Supabase on `npm run dev`, and Safari on the iPhone.
- **ui-check** (Dec 25), on every page at the three sizes, light and dark: nothing broken and nothing off-brand. The screenshots are in `.playwright-mcp/ui-check/faster-loading/`, which git ignores.
  - Seen, not changed: a record that doesn't exist logs two 404s, one for its timeline, as the plan accepts; and on the dev server `/api/config` is asked for twice, because React runs effects twice there. The built app asks once.
- **Review: done** (Dec 25), by the `reviewer` subagent. No fault in the code that blocks the merge. Its one Important finding was that your two checks had no result yet, and they have now. The rest is fixed:
  - Signing in dropped a path in Supabase's address, such as `https://host.example/supabase`. supabase-js and the backend keep it. An address on supabase.co has no path, so yours worked.
  - A record's page was drawn again at every change to its timeline. Now only the timeline is.
  - A chart that can't be loaded now says so to a screen reader too, and the CSS gives the chart's height once.
  - Tests added: the Deals won panel before its bars are drawn, which the plan had promised; the charts' file asked for beside the figures; a path in Supabase's address; and a page that isn't drawn again. Each was seen to fail.
  - `docs/specs/harness.md` now lists this change's end-to-end tests.
- **The full `npm run check` passes in one run after the fixes** (Dec 25): 629 Vitest tests at 97.8%, 92.9%, 98.5% and 98.9% coverage, 231 pytest tests at 95%, and all 184 end-to-end tests, the speed tests included.
- **Deploy: the harness improved** (`docs/IMPROVE.md`).
  - Happened twice, now in AGENTS.md: something the change added was missing from one of the spec's lists (dark mode's tokens, and now the end-to-end tests); and something the plan promised wasn't done, which only the review saw (i18n's speed comparison, and now a test).
  - `docs/IMPROVE.md`: those two are gone from "Seen once" and three mistakes are new there. It also says to look under `main` for what led to a change.
  - Every path and npm script that AGENTS.md, the review policy, the standards, the agents' files and the spec name exists, apart from the ones that are made when the app or the checks run.
  - CI passed on `main` after the last merge (`349a727`, Dec 24). It passed on this branch too, before the merge (`323a52e`, Dec 25).
- **After the merge, checked by you on the live site** (Dec 26): `index-….js` is 329 kB transferred, so Render compresses it, and it has the one-year cache (`max-age=31536000`). The backend doesn't compress it itself.

## Checking on a simulated iPhone and iPad (branch `ios-check`)

`ios-check`, a third subagent, checks the app in Safari on a simulated iPhone and iPad, through `npm run ios` (Decision 46). Built with Xcode 27.3, iOS 27.3 and `idb` (companion 1.7.8, client 1.7.7).

- **Tried first, by hand** (Dec 25), on a copy of the app with sample data: signing in, turning the device, dark mode, the date picker, dragging a card, larger text, and reading a page's names and roles all work on both devices.
- **Three runs of the agent** (Dec 25), each in a process of its own, with nothing said about what to find:
  - *The whole app:* 24 minutes, 455 commands. It started and stopped everything itself. Afterwards the project's files were the same as before, and an app on the usual ports and another booted simulator were as they were.
  - *The forms, with the date field's Safari rule taken out of `Field.module.css`:* 6 minutes. It found the wide date fields on both devices, and named the missing rule. The rule is back.
  - *The forms, on the app as it is:* 6 minutes. It found the focus ring around the "Log activity" form.
- **The focus ring took three runs.** The first two had it in their screenshots and didn't mention it. The agent now judges each picture before it looks in the spec, and reports what it doubts. So a report without a finding isn't proof that there's no fault.
- **Improved from the agent's remarks:** text at 200% on the iPad, `scroll` and `close`, a clean Safari at each start, and taps that no longer land on the keyboard, on Safari's own buttons or under the clock. These last fixes were tried by hand on both devices, and not in another full run.
- **A last short run on the final version** (Dec 25), after the review's fixes, as a subagent of a normal session: the Pipeline on the iPad, and the search and logging an activity on the iPhone. It found the focus ring by itself again, and the hook refused a `grep` it tried.
- **The plan's Proof, line by line:**
  - *Criterion 1, one full run from nothing:* passed. No simulator, port or folder of ours was left.
  - *Criterion 2, the two known faults:* both found, as above.
  - *Criterion 3, only sample data:* with a stand-in that answers `supabase`, `open` refuses, and `start` refuses a port that's taken. `open` refuses a full address.
  - *Criterion 4, only `npm run ios`:* the hook allows and refuses the right commands (21 and 44 samples, and 5 broken inputs), and refuses when it can't start. In all three runs the agent ran nothing else, and `git status` was the same before and after the full run.
  - *Criterion 5, what's yours is left alone:* another booted simulator and an app on the usual ports were as they were after the full run.
  - *Criterion 6, the report's form:* the same three headings as ui-check's, with the page, the device, what's wrong, the spec's own words and a screenshot for each, and what it couldn't check at the end.
  - *Criterion 7, without the tools:* `start` says what's missing, Xcode or `idb`, and how to install it. The result of the full `npm run check` is below.
  - *Criterion 8, the documents:* AGENTS.md and the spec say when to run it and what's still checked by hand, and every path they name exists.
  - *By you:* you read the report of the whole app (Dec 25). It lets you skip your own round, except for what `ios-check` can't check.
- **The review** (Dec 25) found no way past the hook, and no way for the command to reach the team's data by itself. Fixed from its findings, each tried on the simulators:
  - `drag` could start from where a card used to be. Now both places have to be on the screen.
  - `start` went on with a copy that an earlier run had left, with its data and its code. Now it always starts a new one, and refuses when the old one is from another folder of the project.
  - Words too many were dropped, so `type iphone Call Anna` typed only "Call". Now that's refused.
  - `stop` knew the frontend only as "npm run dev", which is also what yours is called. Now it knows both servers by when they started.
  - `type` types only into a field on the page, so no other address can be typed in Safari.
  - A `start` that failed on one device could leave the other running, errors were thrown away in four places, and two results in the Proof weren't recorded.
- **Harness improved** (`docs/IMPROVE.md`):
  - ESLint refuses an empty `.catch(() => {})`. It was seen to fail in `scripts/`, `e2e/` and `frontend/src/`.
  - `ui-check` also judges each picture before it looks in the spec: a fault that was in a screenshot and not mentioned happened on `i18n` too.
  - `docs/REVIEW.md` asks whether a script says it worked when it didn't, and whether the setup steps name everything they use. AGENTS.md asks for the Proof's results as one list.
- **The full `npm run check` passes in one run on the final code** (Dec 25): 629 Vitest, 231 pytest and 184 end-to-end tests. CI passed on the branch as well (Dec 26).

**Found in the app, still open.** They were there before this change, and get a change of their own. Checked in the screenshots, in `.playwright-mcp/ios-check/`, which git ignores:

- **Add deal, on both devices:** the keyboard covers Cancel and Add deal. The spec says that on a phone they're always in view. On the iPhone, the page behind also shows below the dialog when a lower field has the focus.
- **A phone with its text at 200%:** a deal's details run down the page one character per line, the funnel's amounts print over the stage names, the top figures break in two, "Mark done" runs off the screen, and the dashboard scrolls sideways. The change for phones and tablets left "a few of the dashboard's chart values" past the edge at this size, because WCAG asks for 320 px and this is 195 px. This is more than that.
- **After a tap on "Log activity"** near the top of a deal, on the iPhone, Safari draws the focus ring around the whole form. Chrome doesn't.
- **After a dialog or the search closes,** on the iPhone, the page has moved down by 68 points.
- **To try on a real iPad:** a card dropped close to the right edge, on Proposal, landed in Won, because the board scrolls by itself there. That closes the deal. The simulator's drag holds still before it lets go, so a finger may do better.

Smaller, and not all checked yet: hover colours stay on after a tap; "Closes" with a past date for a won or lost deal on a contact's and an organization's page; the timeline's Done, Edit and Delete have the same name for each entry; Safari offers "AutoFill Contact" for a deal's name; six stage buttons in two rows on a turned iPhone.

The next change, `iphone-fixes`, fixed these, apart from the card near the edge and the stage buttons.

## Fixes for the iPhone and iPad (branch `iphone-fixes`)

The 12 faults that `ios-check` found in the app, and what turned up while fixing them. All 12 are fixed, with two limits: on a turned iPhone the buttons are only in view once the keyboard closes, because Safari leaves room for one field, and at 200% a long choice in a dropdown ends in "…".

- **The plan's Proof, line by line:**
  - *Unit, the visible part:* `followVisibleArea` follows it, leaves a pinched page alone, and stops when the dialog closes. Also with text at 200%, and it puts the page back when Safari scrolls it.
  - *Unit, the rest:* the focus goes back without scrolling, "Closed" and "Closes" on both pages, and Edit, Delete and Done described by their own entry. Added: every hover colour is only for a pointer that can hover, and a deal's name doesn't take a person's name.
  - *End to end, 195 px in three languages:* every page, the forms, the menus, the search and the delete question.
  - *End to end, on a touch screen:* a tapped button's colour, and the ring after "Log activity". Added: the forms with an imitated on-screen keyboard.
  - Each test was seen to fail, by taking out what it checks.
  - *Criteria 1 and 2, `ios-check` on the forms* (Dec 26): the first full run failed both at 200% text, and the page moved after a low field. Fixed. A second, short run passed both on both devices, except for an error message half under the buttons at 200%, fixed since and seen on the iPhone. That run left out Add contact and the Edit forms on a turned iPhone, and a few forms on the iPad, which the first run had done.
  - *Criteria 3 and 4, `ios-check` in full* (Dec 26, 58 minutes): a card's menu ran off the screen at 200%. Fixed, and seen on both devices. The second run found the search field squeezed at 200%, fixed since and seen on the iPhone. The rest passed.
  - *Criterion 5, compared with `main`:* 224 pictures at 1280, 820, 390 and 320 px, light and dark, in three languages, with the forms in English. Only "Closed" and the cards' dates differ. A few scattered pixels, and now and then a whole tablet page, also differ when `main` is compared with itself.
  - *`ui-check`* (Dec 26), before the last fixes: the menu at 200%, as above. At normal text size nothing was broken.
  - *`npm run check`:* passes in one run on the final code (Dec 26): 649 Vitest, 231 pytest and 206 end-to-end tests. CI passed on the branch as well.
  - *By you, may wait until after the merge:* VoiceOver reading the timeline's Edit, Delete and Done by ear.
- **The review** (Dec 26) found that a form kept its old size when the phone was turned while zoomed in, that three fixes had no test where the app uses them, and that some sentences in the spec said too much. All fixed. What was changed after it, from `ios-check`'s findings, hasn't been reviewed: the page put back in `visibleArea.ts`, the error message in `Field.tsx`, and the menu and the search at 200%.
- **Found by the new tests:** with reduced motion on, the field in use could end up behind the buttons, because `global.css` gives every change of size a very short transition. A dialog now changes size at once.
- **Harness improved** (`docs/IMPROVE.md`): AGENTS.md now says to take a fix out where the app uses it, too. A fix or a promised part without its test happened on `faster-loading` as well. Three mistakes are new under "Seen once".

**Still open,** and on `main` too:

- **The iPad's dashboard** stays drawn a little too small after it's turned sideways and back.
- **On the iPhone, now and then,** a page opened from the tab bar starts partway down.
- **At 200% on the iPhone:** the page behind a form can be seen faintly through the keyboard. The open page's tab, which could be half off the screen, is fixed on `products`.
- **"AutoFill Contact"** is offered for an organization's name.
- **`npm run ios -- start`** didn't clear the app's language from Safari: the iPad stayed in Spanish from one run to the next. Fixed on `company-settings`.

## Preparing for the ERP (branch `prepare-erp`)

The CRM's code is in a folder of its own on both sides, `backend/accountable/crm/` and `frontend/src/crm/`, and what every business area needs is at the top level. A new area, such as products, never imports `crm/` (Decision 47). The app does the same as before. There's no intent or plan for this change.

- **Shared now, on the backend:** who added and last changed a record (`who.py`), and the checks on what's sent and the errors any area can give (`schemas.py`, `errors.py`), without the CRM's own fields and errors.
- **Shared now, on the frontend:** a save's errors beside its fields (`lib/serverErrors.ts`, `components/fieldError.tsx`), the message about a duplicate, asking before a delete (`components/useConfirmDelete.tsx`), and refreshing what a change affects (`api/refresh.ts`). `features/` is gone: its folders are in `crm/`, and signing in is in `auth/`.
- **Two layout tests** check who may import an area, `backend/tests/test_layout.py` and `frontend/src/layout.test.ts`. Each was seen to fail for a shared file and for a new area that imports the CRM. The other new tests were seen to fail too.
- **The same app, compared with the code before** (Dec 28):
  - *The API:* 1,823 replies, stored rows and table definitions, on the same sample data, have the same values. Only the order of the fields in some replies differs.
  - *The look:* the computed styles, place and size of every element are the same in 252 views: each page, the forms with their errors, a delete question, the search and a card's menu, at five sizes, light and dark, in English. A build with one colour changed on purpose was caught.
  - `ios-check` wasn't run, because no style changed.
- **`npm run check`** passes in one run on the final code (Dec 28): 657 Vitest, 234 pytest and 206 end-to-end tests.

**To decide with the next areas:** the search and the dashboard are in `crm/` and know only its records. An invoice needs its customer, and organizations are in `crm/` too.

## Tests in two worktrees at once (branch `prepare-erp`)

Two worktrees on one computer can run `npm run check` at the same time, with nothing to set (Decision 48). Each run of the browser tests takes a slot with its own ports and its own temporary folder. While one worktree's speed tests run, for about half a minute, the other's tests pause. There's no intent or plan for this change.

- **Two full runs of `npm run check` at once, in two worktrees with the same code** (Dec 28), on a 12-core Mac:
  - *Started at the same moment:* both pass, in 5m 47s and 6m 21s. A run on its own took 5m 06s before this change.
  - *The second started 90 seconds later:* both pass, in 5m 35s and 6m 08s. The first one's speed tests came halfway through the second one's browser tests, which paused for them.
  - Each of the four ran 657 Vitest, 234 pytest and 209 end-to-end tests, and none needed a rerun.
- **The speed tests** give the same times as in a quiet run: a table page in about 50 ms, a dropped card in 22 to 24 ms, the dashboard in about 440 ms. The figure closest to its limit is the search, at 57%.
  - *Without turns,* beside another worktree's unit and browser tests, they passed as well, but pages took about half as long again, and a card moved by its menu 25 ms instead of 10. On a slower computer, or with more worktrees, that could fail them.
  - *Beside `check:quick`* in the other worktree: it waited at its second step, and went on when they ended.
- **Vitest** doesn't need the computer to itself: two runs at once pass, and their slowest test takes 0.7 of its 5 seconds.
- **A run killed halfway** left its two servers running. The next run stopped them, took the same slot and passed.
- **`e2e/turns.spec.ts`** tests the slots and the turns. Each rule was broken on purpose, and its test failed.
- **Not covered:** a single step run by hand, such as `npm run test:unit`, doesn't wait for another worktree's speed tests. `npm run dev` and `npm run ios` still have fixed ports.
- **Not tried:** Windows and Linux, and more than two worktrees.
- **ESLint skips `.claude/worktrees/`,** where Claude Code puts its own worktrees, so unfinished work there no longer fails the check in the project folder. Tried with a file with a mistake in it: skipped there, and still caught in `.claude/hooks/`.

## Products (branch `products`)

- **Intent: written and questioned.** `docs/changes/products/intent.md` holds the change's text and the answers to three questions: `npm run empty` is new in this change and works only on the local database, Products is a sixth tab on a phone, where the bar scrolls sideways if all six don't fit, and a database that already has data starts with no products.
- **Spec: written.** `docs/specs/products.md` is new (PROD-1 to PROD-5, detail 30, Decision 49), with DATA-5 for `npm run empty`. `docs/spec.md` and twelve other area files are brought up to date.
  - *Measured for it* (Dec 28), on a throwaway local copy in Chrome with a sixth tab added to the page: all six fit from 347 px wide in English, 356 px in Dutch and 361 px in Spanish. The longer text in the top bar's search field fits in all three languages.
  - *Unit tests before the build:* all 657 Vitest tests pass, and the slowest takes 0.5 seconds. The slowest of the backend's takes 0.13.
  - *Found, not fixed:* on SQLite, an organization's name isn't compared properly when it has an accented capital. With "ÉLAN Studio" there, "élan studio" is accepted as a second one, and "ÉLAN Studio" again gives a 500 instead of the message. The check uses SQLite's `lower()`, which changes only A to Z, and a contact's email is checked the same way. Not tried on Supabase, where Postgres's `lower()` changes every letter. The spec has products use `fold()`, so they don't get this fault.
- **Build: done** (Dec 28). The seven steps of the plan, in its order.
- **Don't run `npm run dev` on this branch before the merge.** It would add the products table to the team's database, and `main` can't start on a database that has it (the plan's risk 3).
- **The plan's Proof, line by line.** Every test it names is written, and passes.
  - *pytest:*
    - `test_products.py`: adding, reading, editing and listing, prices, names in use, missing and long texts, archiving and restoring, no delete, and a 404
    - `test_search.py`: part of a name in any case, at most 5, the price in cents, never an archived one
    - `test_seed.py`: 12 products, two of them archived, 1,000 in the large set, and the CRM's sample data unchanged
    - `test_empty.py`: every line of the Proof's
    - `test_migrations.py`: an old database gets an empty table and keeps its rows, a duplicate is refused, and row-level security on Postgres
    - `test_startup.py`: a new database starts with products, one with data gets none
    - `test_layout.py`, with `seed/data.py`; `test_errors.py`, with the new words and codes; and `test_auth.py`, which covers the new routes as it is
  - *Vitest:*
    - `lib/forms.test.ts`, `lib/format.test.ts` and `Money.test.tsx`: prices typed and written in the three languages
    - `DuplicateMessage.test.tsx`: the link on the right words, for a product called "name" too
    - `DataTable.test.tsx` and `RecordCards.test.tsx`: Archive and Restore, and the four places the focus can go
    - `products/schema.test.ts`, `ProductForm.test.tsx`, `ProductsPage.test.tsx` and `ProductPage.test.tsx`: every line of the Proof's
    - `GlobalSearch.test.tsx`: the Products group, with prices in the page's language
    - `AppShell.test.tsx` and `App.test.tsx`: six links, two addresses, the open tab scrolled into view
    - `catalogues.test.ts`, `layout.test.ts` and `build.test.ts` pass as they are
    - Added: `products/api.test.ts`, for what a change refreshes
  - *Playwright:*
    - `products.spec.ts`: its four tests
    - `reset.spec.ts`: `npm run empty` on "no" and "yes", and `npm run seed` bringing the products back
    - `phone.spec.ts`: a product by tapping only, and the tab bar at 390 and 320 px in three languages
    - `perf.spec.ts`: the Products page within 1 second, and its search, sort and filter within 100 ms, on a computer, a phone and a tablet
    - `language.spec.ts`: prices in Dutch and Spanish, and "49,50" typed in Dutch saved as 4950 cents
    - Products added to `navigation`, `search`, `accessibility`, `layout`, `large-text`, `language`, `tablet`, `theme`, `auth` and `who`, and to `menu`, for the search field's new name
  - *Each new or changed test seen failing once:* yes, by breaking 194 things one at a time in copies of the project. Taking each fix out where the app uses it showed that eight had no unit test, such as the refresh after saving. They have one now.
  - *The tab bar, measured again on the built app:* all six fit from 347 px in English, 356 in Dutch and 361 in Spanish, as before the build.
  - *Every unit test under a second:* yes. The slowest of Vitest's takes 0.5 seconds, and of pytest's 0.2.
  - *`npm run check`:* passes in one run on the final code: 731 Vitest, 284 pytest and 225 end-to-end tests, and none needed a rerun.
- **Found while building, and fixed:**
  - A double click on Archive archived two products, because the next one is under the pointer by then. It now counts as one press.
  - The open page's tab stayed out of view when a phone was turned upright. It now comes back into view. Checked in Chrome after turning the window, after a change of language and at a page 195 px wide, as with text at 200%. It also solves the tab that was half off the screen on the iPhone at 200% (listed under `iphone-fixes`): `ios-check` found the open tab in view on every page it opened there.
- **`ui-check`** (Dec 28), on the new and changed pages at three sizes, light and dark: nothing broken and nothing off-brand. Five small points, not changed:
  - *New with the sixth tab:* at 320 px a scrollbar can lie over the tab names in desktop Chrome, and the open tab touches the edge of the screen when it's the last one. The edge is fixed since (see the review's smaller findings).
  - *On `main` too, in parts that every table or the search shares:* "Status" takes a line of its own on a phone when the words are longer, as in Dutch, which `tables.md` doesn't say; the arrows are left of the heading in a column of numbers; and the search's scrollbar touches the dialog's round corner.
- **`ios-check`** (Dec 28), on the new and changed pages, on the iPhone and the iPad:
  - *The price field (risk 5):* `49.50` in English and `49,50` in Dutch can both be typed and saved on the iPhone, with one tap to get to the digits. On the iPad `49.50` was typed but not saved, and Dutch wasn't tried.
  - *Broken, and fixed since:* on the iPhone, with the keyboard already open, tapping a field that was partly behind the form's buttons left it there until you typed. Every form had it, on `main` too, because a form brought a field into view only when the keyboard changed size (`visibleArea.ts`). Now it also does so when a field takes the focus. The keyboard test missed it, because it closes the keyboard between two fields. A unit test and a browser test on Add product, Add deal and Add contact cover it now, and each was seen failing without the fix.
  - *The fix in Safari, on the iPhone:* the same tap on Unit price leaves it behind the buttons without the fix, and brings it into view whole with it, also from its label. Also right: Value and the Stage dropdown on Add deal, and Description at 200%. Not tried on the iPad, which didn't have the fault. `npm run check` passed after the fix, without a rerun.
  - *Seen while checking the fix, the same without it:* on a turned iPhone with several tabs open in Safari, its bar with the arrows lies over the field you're typing in. And when a field with an error message is tapped, the message can still be half behind the buttons.
  - *Small, not changed:* at 200% the top of the Name field is out of view after saving an empty form; the price's keyboard starts with capitals and suggests words; the panel on a product's page moves about 2 px when the Archived pill comes or goes; and on the iPad a search result stays highlighted after a swipe.
  - *The tab bar's scrollbar at 200%:* Safari draws it below the names while you swipe, and it goes away by itself.
  - *Not covered:* two quick taps on Archive, the Edit form, the form on a turned phone and the Dutch messages.
- **The review** (Dec 28, the `reviewer` subagent, style left out) found one Important fault, now fixed:
  - *A form left open went on to the next record.* With Edit open on one product, the link in "Another product already has this name" opened the other product with the form still open, and Save then overwrote it. The pages of contacts and organizations had the same fault, on `main` too, and on a deal's page the browser's Back button did it. Each record's page now has the record's id as its `key`, so the form closes (TBL-6).
  - *Its tests:* four unit tests, one for each kind of record, and five browser tests. Each was seen failing without the fix. The slowest of the unit tests takes 0.3 seconds.
  - *`npm run check`* passes in one run on the code with the fix (Dec 28): 736 Vitest, 284 pytest and 233 end-to-end tests.
- **Comparing the spec with what was built** (step 7 of the plan) was done during the build, and brought four area files up to date. It missed one line, the first of the review's smaller findings.
- **The review's smaller findings:**
  - *A focused tab stayed partly off the screen, fixed* (Dec 28). `accessibility.md` said the tab bar brings the tab that takes the focus fully into view, and nothing did. In Chrome, 26 px of "Products" stayed out at 320 px. Now the bar does it for the focus and for the open page alike, and leaves 4 px for the ring. The last tab no longer touches the edge of the screen.
    - One new unit test, two new browser tests and the tablet's unit test cover it. Each was seen failing: without the fix, without the room for the ring, and with the bar moving on a tablet.
    - All six tabs are whole from the same widths as before: 347 px in English, 356 in Dutch and 361 in Spanish. From there up to 4 px wider the bar can still be moved a little, by its own padding.
    - Seen in Chrome in light and dark, and on the simulated iPhone at 100% and 200%. A keyboard on an iPhone or iPad wasn't tried.
  - *Archive and Restore call the API without a mutation:* allowed, as you decided. Section 6 of `docs/STANDARDS.md` now says so, for deleting too.
  - *`Sidebar.tsx` uses `useScreen` only to turn an effect on,* where section 7 of the standards keeps it for layouts that draw something different. Left as it is: nothing shows.
- **The numbers that `company-settings` had taken too** (migration `0003`, Decision 49 and detail 30) are this change's, because it was merged first. `company-settings` took the next ones when it merged `main`.
- **CI hasn't run** on this branch, nor on the two `prepare-erp` commits that it starts from, because none of them has been pushed. Push before the merge.
- **Harness improved** (`docs/IMPROVE.md`, Dec 28):
  - *ESLint refuses a record's page that would keep a form open for the next record:* a component without a `key`, or state in the page itself, where the page reads its id from the address (`useRecordId`). Each mistake was made on purpose in all four pages, and caught.
  - *AGENTS.md* now says to compare each line the change adds to the spec with the code and a test, and to record the result; to try a fix in every state a shared part is used in, such as with the keyboard already open; and how to run the app beside another worktree's.
  - *`ui-check`* takes another address than port 5173, and stops if the change isn't there. `company-settings` had that port during this change's check. *`ios-check`* taps from field to field with the keyboard open. The *`reviewer`* is told which commands its hook refuses.
  - *`npm run ios`* gave up on seven taps and scrolls in this change's `ios-check`. It now scrolls sideways too, as the tab bar needs at 200%, takes smaller swipes after gliding past something, and gives up only after two swipes in a row that move nothing. Tried on the iPhone at 200%: "Products" in the tab bar and the second archived product both fail with the old script and work with the new one. It also no longer opens the wrong page for a tab that has scrolled off to the left, which Safari puts on top of another one. The other failures weren't tried again, nor going sideways on the iPad's board.
  - *Two mistakes are new under "Seen once",* and one came off the list.
  - *`npm run check`* passes in one run with these changes (Dec 28): 736 Vitest, 284 pytest and 233 end-to-end tests. No code of the app changed in this round.
- **`npm run check` with the tab bar's fix:** passes in one run (Dec 28): 737 Vitest, 284 pytest and 235 end-to-end tests. The fix came after the review, so it hasn't been reviewed.

## Company settings (branch `company-settings`)

- **Intent: written and questioned.** `docs/changes/company-settings/intent.md` holds the change's text and the answers to three questions: a database that already exists, such as the team's on Supabase, starts with the made-up company's settings too; a blank tax rate or blank payment terms means not set, and is kept apart from 0; and the address is one box of several lines.
- **Design: spec done.** The new area file `docs/specs/settings.md` has the requirements (SET-1 to SET-5), the page, the data model, details 31 and 32, and Decisions 50 to 52. `docs/spec.md` and ten other area files are brought up to date with it. The spec describes the app as it will be once this is merged.
- **Run this branch only with `npm run dev:local` until it's merged.** On the team's database its new migration would stop the live app from starting. Tried on a temporary SQLite file: today's code, on a database marked as at `0003`, the migration's number at the time, stops with "Can't locate revision identified by '0003'".
- **Unit test times before this change:** all under the intent's one second. The slowest of the 657 Vitest tests took 0.49 s and the slowest of the 234 pytest tests 0.14 s, run without coverage, one set after the other, at a load average of about 3.
- **Build: done** (Dec 28), all six steps of the plan.
- **The plan's Proof, line by line.** Everything in it passes:
  - *pytest, `test_company_settings.py`:* the first settings; each value at its limits; each value past them, with its words and its code; one refused value saving none of the others; `null`, and blank kept apart from 0; rates across the range; the address's line breaks; two people changing different settings; who and when, and a save that changes nothing; and the table refusing a second row, and a rate or terms out of range.
  - *pytest, existing files:* `test_migrations.py`, `test_seed.py`, `test_startup.py` and `test_layout.py` as planned. `test_auth.py` as it was: it fails when the settings' routes are left open.
  - *The compiled Postgres SQL, read through:* the table with its checks and index, the row with the address's real line break and the time, and row-level security, in one transaction. It hasn't run on a real Postgres yet: that's at deploy.
  - *Vitest, `lib/forms.test.ts` and `lib/format.test.ts`:* decimals in the three languages, the other sign refused, and no zeros at the end.
  - *Vitest, `company/schema.test.ts`:* every limit and message, `%`, blank and 0, and only what changed being sent.
  - *Vitest, `company/SettingsPage.test.tsx`:* the nine lines of the Proof. Added: someone else's change that arrives during a save, an answer from before the save that comes after it, and the grey shapes.
  - *Vitest, `UserMenu.test.tsx` and `App.test.tsx`:* the link by mouse and by keyboard, no page marked, and signed out. `catalogues.test.ts`, `layout.test.ts` and `build.test.ts` pass as they were. Every page now loads 326.3 kB of JavaScript, of at most 350, and 13.5 kB of CSS, of at most 15.
  - *Playwright, `settings.spec.ts`:* the five lines of the Proof. Added: on a phone, a problem above "Save" doesn't push the button behind the tab bar.
  - *Playwright, existing specs:* Settings is in `support/pages.ts`, for `layout`, `large-text` (nine pages) and `language`, and in `accessibility`, `navigation`, `auth`, `menu`, `phone` and `reset`. The three that look at forms with their messages also look at Settings with seven errors showing.
  - *`npm run check`* passes in one run on the final code: 698 Vitest, 293 pytest and 216 end-to-end tests.
  - *Each new or changed test seen to fail:* the code was broken in 154 ways, one at a time, in copies outside the project: 64 for pytest, 61 for Vitest and 29 for Playwright. Each break failed the test meant for it, and no new or changed test was left that never failed.
  - *Unit test times:* all under a second. The slowest of the 698 Vitest tests took 0.48 s and the slowest of the 293 pytest tests 0.15 s, run as before the change, at a load average of about 8. The slowest on Settings took 0.34 s. In an earlier run, straight after the browser tests, a chart's test on the dashboard took 0.84 s.
- **Looked at in Chrome** with `npm run dev:local`, light and dark, in the three languages, at 1440 × 1000, 820 × 1180 and 390 × 844: nothing cut off, nothing scrolling sideways and no errors in the console. The panels are 720 px wide with 24 px between them on a computer, 692 px on a tablet (685 px in Spanish), and 358 px with 16 px between them on a phone, always lined up with the title.
- **Found while building, and fixed:**
  - Text typed back to its old value during a save was replaced by what was saved. A test found it.
  - On a phone, the message above "Save" pushed the button partly behind the tab bar. A screenshot showed it.
  - A new test of the page passed or failed by chance, because it waited a fixed time. It now waits for what it expects.
- **Test: `npm run check` passes** on the committed build (Dec 28), at the first run: 698 Vitest, 293 pytest and 216 end-to-end tests.
- **Test: `ui-check` done** on Settings and the user menu, at the three sizes, in light and dark mode, and in Dutch and Spanish. Nothing broken or off-brand, and no errors in the console. Its four small things are in parts that this change shares and doesn't alter: the full date lies over the end of the page's title, the highlight on a menu item is faint, "Save" is 36 px tall on a phone and a tablet, and an error comes under the hint.
- **Test: `ios-check` done** on the same two, on both simulated devices. Saving, the keyboards, dark mode, turning and text at 200% work. It found two faults on the iPhone, and that Safari offered "AutoFill Contact" for the company's details. **All three are fixed:**
  - The first "Save" that was refused left "Company name" under the clock, with only its message in view. `Field.tsx` scrolled to the message alone. Now the whole field comes into view, in every form.
  - With the keyboard open, the tab bar could float over the fields. On a turned phone it even lay over the edge of the field in use. A phone's tab bar now goes away while the keyboard is open, on every page.
  - The company's name, address, email, phone and prefixes no longer take a person's own details from the browser.
- **The fixes, seen in Safari** on a simulated iPhone, after repeating both faults there on the old code: the keyboard on seven fields on Settings and on the description under "Log activity", a first refused save on Settings and in the Add organization dialog, a turned phone, and text at 200%. On a simulated iPad: two fields without "AutoFill Contact", a first refused save, and the rail staying. The code was broken in 19 ways, one at a time, and the new tests caught each.
- **A test that failed now and then, fixed.** The search's speed test lost the first letter it typed, so its results never came. It was there before this change: reopening the search about 195 times lost 45 letters on the build as committed, and 8 with the fixes. In development React mounts the dialog twice, and Radix then selects what's in the field, in a timer. The built app mounts it once. The tests that type into the search now wait for that timer (`openSearch` in `e2e/support/fixtures.ts`), and reopening it 185 times then lost none.
- **`npm run check` passes with the fixes,** in one run (Dec 28): 705 Vitest, 293 pytest and 221 end-to-end tests. In the run before it, only the search's speed test failed, as above.
- **Review: done** with the `reviewer` subagent (Dec 28), style left out. Nothing important. Two smaller findings are fixed:
  - The seed test couldn't tell if `npm run seed` stopped putting "Sample data" back as the one who last changed the settings, because its row was already the sample user's. Another person changes it now. With that broken on purpose, the old test passed and the new one fails.
  - The spec said that Settings asks for the settings again when you come back to the window. It does so only when the page comes back into view, such as on switching back to its tab, and `settings.md` now says so. The app is unchanged.
- **`npm run check` passes with the review's fixes,** at the first run (Dec 28), all 221 end-to-end tests included.
- **Open from the review, and settled when `main` was merged in** (below): `products` also had a migration `0003` that follows `0002`, a Decision 49 and a detail 30, about other things. The review said that these didn't clash, and they did.
- **A second "Save" refused for the same error, after scrolling away: tried** on the simulated iPhone (Dec 28), with a wrong email. Safari brings the whole field into view, from its label to its message.
- **Safari's own limit:** on a turned iPhone with several tabs, while its bars are pulled open, the keyboard leaves no room for a field at all. It was the same before.
- **To know:** on a phone, "Settings saved" lies over "Save" for its 5 seconds after a tap, because the page ends there. That's the rule for every message ("States" in `docs/specs/general.md`). By keyboard it moves to the top.
- **Harness improved** (`docs/IMPROVE.md`, Dec 28), also from the `prepare-erp` sessions, which had no round of their own:
  - *`check:citations` fails when the spec defines an ID twice.* `products` and this branch both took Decision 49, detail 30 and migration `0003`. The migration tests already fail on two of the same number, tried in a copy with both. With `products.md` put beside `settings.md`, the check named both IDs.
  - *ESLint refuses typing straight after a key press in `e2e/`,* as it did a second key press. It finds the three places in the search tests as they were, and found one more, in `accessibility.spec.ts`, now fixed.
  - *`npm run ios -- start` clears what the app kept in Safari.* The iPad started in Spanish on two changes. With the old script it did again, and with the new one it starts in English.
  - *AGENTS.md:* name a spec with its folder, because `settings` matched all 221 tests here, and two runs had to be stopped; one worktree at a time uses the simulators; try a fix in a shared part in each kind of place that uses it; a library's or browser's name for something isn't proof of what it does; break each thing a test checks; a `cd` can last into the next command; and numbers taken by two branches at once.
  - *`docs/REVIEW.md`* asks about code that uses a value before it has caught up, and the `reviewer` gives line numbers from the file itself: most of its numbers here were wrong (4 of 6).
  - *"Seen once":* four entries are out, because their mistakes came back and are rules now, and two are new.
  - *`npm run check`* passes on the final code (Dec 28): 705 Vitest, 293 pytest and 221 end-to-end tests. The run before it failed on two tests. One was the test in `accessibility.spec.ts`, which waited for a field called "Name" where the form has "First name". The other was a chart's on the dashboard, which ran out of time while the other worktree started the simulators, and passed when its file was run again. AGENTS.md now says not to start them beside another worktree's checks either.
- **`main` merged in, with `products`** (Dec 28), so this is the change that's merged second:
  - *New numbers:* the migration is `0004_company_settings`, which follows `0003_products`. The details are 31 and 32, and the decisions 50 to 52. The change's own plan, which is history, still has the old ones.
  - *The sample data:* the company's settings are in `seed/data.py` with the other areas', so `npm run seed` still puts the made-up company's back. `npm run empty`, which is new from `products`, leaves the settings as they are, because the app can't do without them (SET-5).
  - *A phone's tab bar* goes away for the keyboard, as here, and keeps the open page's tab in view, as on `products`. A new test turns the phone while the keyboard is open, and finds the tab whole when it closes.
  - *Tests seen failing once:* `test_empty.py` and `reset.spec.ts` with the settings deleted, `test_seed.py` without putting them back, `test_migrations.py` with a migration that loses the products, and the tab bar's without the code that watches its size.
  - *`npm run check`* passes in one run on the merged code (Dec 28): 785 Vitest, 344 pytest and 248 end-to-end tests, and none needed a rerun.
  - *Not done on the merged app:* `ui-check`, `ios-check` and a review.
- **To do before the merge:** push this branch, so that CI runs on it. It has never been pushed, and neither have the last two commits on `main`.
