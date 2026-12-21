# Status

Accountable is a sales CRM that runs on your own computer. This page says how to install it once, how to run it, and what's built so far.

## Install once

Accountable needs two free tools: **Node** (version 24 or later), which runs the web page, and **uv**, which runs the Python backend. uv fetches Python 3.12 itself, so you don't install Python. The tests also need **Google Chrome**.

### Mac

1. Install Node: go to https://nodejs.org, download the LTS version for macOS, and open the installer.
2. Install uv: open Terminal and paste this line, then press Return:
   `curl -LsSf https://astral.sh/uv/install.sh | sh`
3. Close Terminal and open it again, so it finds uv.
4. Check both: `node --version` should show v24 or later, and `uv --version` should show a version number.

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

## Run, reset and test

Run these in the project folder.

- **`npm run dev`** starts Accountable and opens it in your browser at http://localhost:5173. Press Ctrl+C in the terminal to stop it. Your data is kept in `data/accountable.db`. A new database starts with the sample data.
- **`npm run seed`** replaces all your data with the sample data. It names the database file and asks first: type `yes` to go ahead, or anything else to cancel. It works while the app is running; refresh the browser afterwards.
- **`npm test`** checks the types and runs every test: Vitest, pytest, then Playwright in Chrome. It runs every set even when one fails, then lists which passed and failed, and fails if any test failed. The browser tests start their own copy of the app on ports 8100 and 5180, with a database in a temporary folder, so they never touch your data and work while the app is open. A full run takes about ten minutes, including the speed tests on a large set of data.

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
  - Raised three times by the person: the Stop hook running `check:quick` on a turn that changed no code. Its last cause, a new day, is fixed on `stop-hook`. Until that's merged, it still runs once a day on this branch.
  - Out of date: the review policy was `docs/review.md` in git, while IMPROVE.md, this file and every review request called it `docs/REVIEW.md`, which only works on a disk that ignores case. It's now `docs/REVIEW.md`, like the other docs, and the spec's layout and this file say so.
  - `docs/IMPROVE.md`: step 1 says where to find the person's corrections and what the checks caught; step 2 says how to tell a second time, without reading past change folders; it now keeps a list of mistakes seen once, so the next one is noticed; it checks the case of every path the harness names; and it records each round here.
  - Suggested for `docs/STANDARDS.md`, for the person to make: rule 10 could add "never a change's intent or plan".
