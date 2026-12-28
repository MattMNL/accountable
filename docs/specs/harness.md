# Tests, checks and the harness

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Decisions

- **Decision 13. End-to-end tests run one at a time** (one worker), on a database the setup seeds. Files that change data reseed it first.
- **Decision 48. Tests in several worktrees at once.** Two worktrees on one computer can run `npm run check` at the same time, with nothing to set. `scripts/turns.mjs` gives each run of the end-to-end tests a slot, and lets the speed tests have the computer to themselves.
  - **A slot** is 10 ports, from 26600 up, and a temporary folder named after the first of them, `accountable-e2e-26600`, with the run's database, saved session and logs. A run takes the first slot that no other run has and whose ports are free, by listening on the slot's first port for as long as it lasts. There are 20.
  - **A turn.** Every step of the checks and every end-to-end test shares the computer with other worktrees. `perf.spec.ts` sets `alone`, and then waits until the others pause, and has the computer to itself until its last test. The others' end-to-end tests pause between two tests, and their other steps before the next one. The wait doesn't count towards a test's time limit, and a wait of more than two seconds is said in the output. After half an hour it fails, and names the ports it waits for.
  - Turns are held by listening on ports too, 26500 to 26540. One program at a time can listen on a port, and the computer frees it when the program ends, even if it was killed, so no file is left that says a run is still going. If a run is killed, the next one in its slot stops the servers it left.
  - **What doesn't take a turn:** a step run by itself, such as `npm run test:unit`, a commit's hook, and anything else on the computer. `npm run test:e2e` by itself does.
  - The speed tests' limits are the same as without other worktrees. Beside another worktree's tests, without turns, they still passed on a 12-core Mac, but pages took about half as long again and a moved card up to 2.5 times as long.
- **Decision 37. The tests and sign-in.** Every test runs in local mode, with none of Supabase's settings and no settings file, so no test can reach Supabase and CI needs no secrets (AUTH-6).
  - pytest makes a key seed once per run, so each test's client is signed in as the test user without signing in again. A test for Supabase mode serves Supabase's published keys from inside the test.
  - The end-to-end setup makes a key seed for the run and never saves it, starts the servers with it, signs the test user in through the sign-in screen once, and saves that session in its temporary folder for every test to start with. `auth.spec.ts` starts signed out. The API helper signs in for itself.
  - Chrome is started so it can find no address but this computer's, and any test whose page sends a request that would leave it fails. Its language is set to US English, except in the language tests, so the result doesn't depend on the computer.
  - `run.spec.ts` runs `npm run dev:local`, since `npm run dev` would use Supabase.
- **Decision 15. `npm test`** runs `scripts/test.mjs`, which runs `test:types` (`tsc --noEmit`, on the frontend and then on `e2e/`, which has a `tsconfig.json` of its own), `test:unit` (Vitest, with coverage), `test:api` (pytest, with coverage) and `test:e2e` (Playwright) in turn, through `scripts/steps.mjs`. Each set runs even when one before it failed, so one run shows everything that's wrong. It ends with a summary of what passed and failed, and exits with 1 if anything failed.
- **Decision 23. The checks.** `npm run check` runs `scripts/check.mjs`, which runs these in turn through `scripts/steps.mjs`, each even when one before it failed, then `npm test`'s sets. `npm run check:quick` runs the same without `test:e2e`.
  - One run at a time in each worktree: `check`, `check:quick` and `npm test` refuse to start while another of them is running in the same folder, because two at once make each other fail: Vitest won't share its coverage folder, nor Playwright its results. Runs in different worktrees go on at the same time (Decision 48). While a run lasts, `scripts/current-run.mjs` keeps its command and process number in `accountable-checks-running`, in the worktree's own git folder. A file left by a run that was killed, or one over an hour old, doesn't count. A single step or set, such as `test:unit`, isn't kept apart.
  - `check:prettier`: Prettier, with no semicolons, single quotes and lines up to 140 characters. It formats the code and its config, not the documents (`.prettierignore`).
  - `check:eslint`: ESLint with the recommended rules of ESLint, typescript-eslint, React Hooks and jsx-a11y, the last two on `frontend/src`, and `complexity` at 15. `no-restricted-syntax` refuses an empty `.catch(() => {})`, which loses the error. In `e2e/`, it also refuses a `page.keyboard.press` straight after another, or alone in a loop. Radix and dnd-kit act on some keys in a timer, so a key pressed before that is lost, on a fast computer more than on a slow one. In `frontend/src`, the same rule refuses text written in the code instead of the catalogues (Decision 42): any letters between JSX tags, and any string that reads as words, because it starts with a capital and a small letter or has a space between words. It leaves out the tests, the catalogues and, by name, what isn't text to translate: "Accountable", "Someone", the names of keys and HTTP headers, and errors meant for developers. A single word in small letters, such as `'deal'`, gets through, because it looks the same as an ID. Any warning fails it too. It skips `.claude/worktrees/`, where Claude Code puts its own worktrees, because each of them checks its own code. typescript-eslint can't read TypeScript 7, so the top-level `typescript` package is TypeScript 6's API (`@typescript/typescript6`), which only the linting uses; the frontend's `tsc` is TypeScript 7. jsx-a11y doesn't list ESLint 10 yet, so an npm override lets it use the installed ESLint.
  - `check:ruff-format` and `check:ruff`: ruff's formatter and its default rules, with lines up to 120 characters and C901 at 15.
  - `check:ty`: ty on `backend/`.
  - `check:citations`: `scripts/check-citations.mjs` reads every file git doesn't ignore, apart from Markdown, the lockfiles (`package-lock.json` and `uv.lock`), `docs/`, `course/` and `community_contributions/`. It fails on a citation of a change's intent or plan, such as "(plan, Decision 4)", "(see intent", "risk 7", "phase 3", "criterion 5", "SC8", `plan.md` or `intent.md`. Once a change is merged those are history and their numbers start again, so code cites this spec's IDs instead (STANDARDS.md 10).
  - `check:gitleaks`: gitleaks over every commit on every branch, then over the files on disk. `.gitleaks.toml` allows the git-ignored `.env`, and the git-ignored folders of installed packages, caches, build output and test reports, which the scan of the disk can't otherwise skip.
  - Coverage: `test:unit` runs Vitest with `--coverage`, and `test:api` runs pytest with `--cov`. Both fail below 80%.
  - `npm run format` runs Prettier and ruff's formatter on everything they check.
- **Decision 24. The hooks.**
  - **Git's pre-commit hook** runs with lefthook (`lefthook.yml`), which `npm install` installs through the `prepare` script. It formats the staged files with Prettier and ruff's formatter and adds the fixes to the commit. Then it runs, side by side, ESLint and ruff check on the staged files, tsc when code of the frontend or the end-to-end tests is staged, ty when backend code is staged, and gitleaks on the staged changes. It leaves out the tests, so a commit stays quick. If formatting fails, the checks don't run. `git commit --no-verify` skips the hook.
  - **Claude Code's Stop hook** (`.claude/hooks/check-on-stop.mjs`) checks the work each time the agent finishes a turn, but only what has changed since the checks last passed. After a pass it keeps three fingerprints in `.git/claude-check-quick-passed`: one of the files git doesn't ignore, apart from Markdown, with their contents; one of the Markdown files; and one of the commits that HEAD, the branches, the remote branches and the tags point to. If the first differs, it runs `npm run check:quick`. If only the Markdown's or the commits' differs, as after editing the docs, a fetch, a merge or a commit, it runs `npm run check:gitleaks` alone, since gitleaks is the only check that reads them: Prettier skips Markdown, and no code reads it. If none differs, it runs nothing, so a push or a renamed remote costs no run. When `check:quick` is due but another run of the checks is under way, such as one the agent left in the background, it starts nothing, tells the user, and saves no fingerprints, so the next stop checks. The date isn't part of any fingerprint, so a turn that changes only the docs on a new day doesn't run every test; a test that starts failing because the date moved shows up at the next change to the code, at `npm run check`, or in CI. While it runs, Claude Code shows "Running the checks if needed", whichever it runs. If a step fails, it blocks the stop and sends the agent each failing step's output, up to its last 150 lines, and the summary. It blocks only once in a row: the stop after a block runs the checks again but always goes through, and if they still fail it tells the user which steps failed.
  - **Claude Code's PreToolUse hook** (`.claude/hooks/protect-env.mjs`) refuses an Edit, Write or NotebookEdit to any file named `.env`, and any Bash or PowerShell command that names one, since a shell command can change a file in too many ways to tell an edit from a read. It goes by name, so a script that builds the name itself isn't caught, and a harmless command that mentions `.env` is refused too. Reading `.env` is denied by a permission rule in the same settings.
- **Decision 25. CI.** `.github/workflows/ci.yml` runs one job, `check`, on GitHub's Ubuntu runner on every push to any branch. It uses no secrets and reads the repository only.
  - It fetches every commit on every branch, installs gitleaks 8.30.1 after checking its download against a pinned SHA-256, and runs `npm run check:gitleaks` with the runner's own npm, before anything else is installed, so a leaked secret fails the run within a minute.
  - Then it installs Node 26 with npm's cache, and the latest uv with `astral-sh/setup-uv`, which has no major version tags, so the workflow names its full version. `npm ci` and `uv sync` install the packages, and `npm run check:quick` runs every check and test but the end-to-end tests, gitleaks included again.
  - The end-to-end tests are left out, because on GitHub's small runner they took most of each run. They run on the developer's machine in `npm run check`, which AGENTS.md asks for before a piece of work is called finished. So CI needs no browser and uploads no Playwright report.
- **Decision 28. Subagents.** Three project subagents in `.claude/agents/` run on Sonnet, report what they find and change no code.
  - **reviewer** reviews a branch against `main` with `docs/REVIEW.md`. It reads AGENTS.md, this spec, `docs/STANDARDS.md` and the change's own folder, makes each of the policy's passes, and reports its findings by severity: Important, then other findings, then at most five nits. It has Read, Grep, Glob and Bash.
  - Claude Code can't limit a subagent's Bash to some commands through its tool list, so a PreToolUse hook in the reviewer's file, `.claude/hooks/reviewer-read-only.mjs`, lets through only commands that read: git's reading commands, and grep, rg, find, ls, cat and the like, alone or in pipes and lists. It refuses any other command, and anything that could run another command or write a file, such as `$( )`, `>` into a file, `find -exec` or `git branch -D`, and tells the reviewer why. If the hook itself fails, it refuses. Claude Code runs a project subagent's hooks only once the folder is trusted.
  - **ui-check** checks the running app at `http://localhost:5173`, started with `npm run dev:local` and signed in as the test user, with the Playwright MCP server (`.mcp.json`), with the brand skill loaded. It opens each page, a record page of each kind, the Add deal dialog, the search and a card menu, first in light mode and then in dark mode, at a computer's 1280 × 800, a tablet's 820 × 1180 and a phone's 390 × 844. It takes a screenshot of each in `.playwright-mcp/ui-check/`, which git ignores, checks it against the brand skill and this spec's visual design, and reports what's broken, then what's off-brand. It checks the English app, choosing English in the user menu if the page is in another language. It changes no data, and leaves the browser with the theme and the language it found.
  - ui-check has Read, Grep, Glob and the Playwright tools, apart from `browser_run_code_unsafe`, which runs any code. It has no Bash, so it can't start the app or change the code: if the app isn't running, it says so.
  - **ios-check** checks the app in Safari on a simulated iPhone and iPad, with the brand skill loaded, and reports in ui-check's form (Decision 46). It signs in with the on-screen keyboard, opens each page and a record page of each kind in light and dark mode, turns the device, logs an activity with the date picker, tries the Add deal dialog without saving, moves cards, sets Safari's text to 200%, and reads the names and roles a screen reader gets. Its screenshots go in `.playwright-mcp/ios-check/`.
  - ios-check has Read, Grep, Glob and Bash, and a PreToolUse hook in its file, `.claude/hooks/ios-check-only.mjs`, lets its Bash run one `npm run ios` command at a time and nothing else. If the hook itself fails or can't start, the command is refused.
- **Decision 46. Safari on a simulated iPhone and iPad.** The end-to-end tests and ui-check run in Chrome, so neither shows a fault that only Safari has. `npm run ios` (`scripts/ios.mjs`) drives Safari on Apple's simulators, which run on a Mac with Xcode, through Apple's `simctl` and Facebook's `idb`.
  - **`idb`, not the `ios-simulator` MCP server:** the server can't drag, turn the device or read what's on a web page. `idb` can.
  - **Its own copy of the app:** `start` runs both servers in local mode on ports 8123 and 5193, with new sample data in a temporary folder, so ios-check may submit forms and move cards. It first stops a copy that an earlier run left, and refuses if that one is from another folder of the project. It asks `/api/config` for the mode before it opens a page, and stops unless that's `local`. `open` opens only this copy's own pages, and `type` types only into a page, never into Safari's address. A link to another site, such as an organization's website, still opens. A simulator shares the Mac's network, so it needs no forwarder (Decision 21).
  - **Its own simulators,** "Accountable iPhone" (iPhone 17) and "Accountable iPad" (iPad Air 11-inch), which it makes the first time and keeps. Each `start` takes away Safari's tabs and text size of the run before, and sets light mode, upright. It never touches another simulator.
  - **Not in `npm run check` or CI,** which have to work on Windows and Linux too. Without Xcode or `idb`, `npm run ios` says what's missing.

## Commands

- **`npm test`** runs the type check, Vitest, pytest and Playwright in turn, each even when one before it failed, and fails if any of them fails (Decision 15). `npm run test:types`, `test:unit`, `test:api` and `test:e2e` run one set each.
- **`npm run check`** runs the formatting, lint, complexity, type, citation and secrets checks, then `npm test`, and fails if any step fails. `npm run check:quick` leaves out the end-to-end tests, and `npm run format` fixes the formatting (Decision 23).
- **`npm run ios -- start`** starts a copy of the app with sample data and the two simulators, on a Mac with Xcode and `idb`, and `npm run ios -- stop` stops them. `npm run ios` alone lists the other commands: open a page, read it, take a screenshot, tap, type, scroll, swipe, drag, close the keyboard, turn the device, and set dark mode or the text size (Decision 46).
- **`git commit`** formats the staged files, then runs the lint, type and secrets checks on them, through lefthook's pre-commit hook (Decision 24).

## Testing

Tests sit beside what they test: `name.test.ts` or `name.test.tsx` for Vitest, `backend/tests/` for pytest, and one spec file per area in `e2e/` for Playwright.

- **pytest:**
  - BR-1 in every case, including reopening a deal and a deal won without a main contact
  - probabilities set by hand, and refused on Won and Lost
  - the main contact rule
  - each delete rule and its counts
  - the timeline rollups
  - each dashboard figure and the funnel
  - validation and duplicates
  - the names the backend answers to
  - the seed: relative dates, at least one of every case DATA-4 asks for, consistent history, "Sample data" as the author, and keeping to the SQLite file
  - sign-in: every route but `/api/config` refusing a missing, expired, badly signed or misdirected token, the person coming from the token, local mode's sign-in and where it refuses to run, and Supabase's keys fetched once
  - the migrations: the same tables as the code's on an empty database, an old database upgraded with its rows and duplicate checks, a failed upgrade changing nothing, and both compiling for Postgres with row-level security on every table
  - who did it: added and changed by, on each kind of record, a stage change and the status change it causes, and the names in lists, pages and timelines
  - the layout: which files may import an area, and no other area importing the CRM (Decision 47)
  - the built frontend: a page address gets the page, an asset gets the asset and is kept for a year, and nothing hides the API
- **Vitest:**
  - formatting money, numbers and dates in each language, and reading typed amounts (detail 29)
  - which language System gives, a browser that blocks site data, and the catalogues: the same places for names and numbers in each, and every plural its language needs. The type check finds a missing text
  - every error code the server sends has a text in each catalogue
  - the pipeline totals, with the same rounding cases as pytest
  - sorting, searching and filtering a table
  - form errors
  - the components with behaviour of their own, such as the pipeline card and the follow-ups
  - the theme, Light, Dark or System following the device, and the user menu with its initials, including a browser that blocks site data
  - the session in both modes, the sign-in screen and its messages, every route signed out, and the client sending the token and signing out on a 401
  - "Added by" in the tables, Details and the timeline
  - which layout each window size gets, a turned phone's included, and that every size in a media query is one of the layouts' (Decision 38)
  - the cards and "Sort by", the moves in a card's menu, a phone's one stage at a time, and the full dates by hover, tap and keyboard
  - an open form keeping to the part of the window above the on-screen keyboard, also with text at 200%, and staying as it is while the page is pinched; the page behind it staying where it was; and the focus going back without scrolling the page when it closes
  - a deal's name not taking a person's name from the browser
  - every hover colour being only for a pointer that can hover
  - the layout: only `App.tsx` importing an area, and no other area importing the CRM (Decision 47)
  - "Closes" for an open linked deal and "Closed" for one that's won or lost, and Edit, Delete and Done described by their own entry
  - an error message staying until it's closed, when newer messages come too, and no timer left running once the messages are gone
  - what the build puts in the files every page loads: their size, no Recharts, no fonts inside the CSS, and which letters each font file is for (PERF-4)
  - a chart whose drawing can't be loaded, and a record's page asking for its timeline before the record has arrived
  - the tokens: contrast in both modes, a dark value for every colour, and no colour written outside `tokens.css`
- **Playwright, in the installed Chrome:**
  - every section and action, including moving a card by dragging and by keyboard
  - changes surviving a refresh and a server restart, signing in again after a restart with a new key
  - signing in: every page signed out, the API refusing, a wrong password, and landing on the page asked for
  - who did it: a new contact, an edit, a moved card and the sample records
  - the delete dialogs
  - the reset prompt
  - what loads when: `/api/config` while the JavaScript is still on its way, the charts' file beside the figures, nothing on the dashboard moving when the charts appear, and the dashboard without the charts' file (PERF-4, Decision 45)
  - the speed targets with the large data set, whose size the setup checks first
  - slots and turns: two runs never in one slot, a turn that's alone beside no other, and both given back when a process is killed (Decision 48)
  - axe on every page, the sign-in screen, the dialogs, the search, the user menu, the chart tables and the card menu, and the focus visible on every control, in light and dark mode (Decision 12)
  - the theme: Dark on every section, Light, Dark and System each remembered after a reload and after `npm run seed`, System following an emulated change on the device, a dark page dark before the app's script runs, and each browser keeping its own choice
  - the language: chosen in the user menu and on the sign-in screen, and remembered after a reload and after `npm run seed`; System following the browser's languages; and a search, a filter and a half-filled form kept when it changes
  - nothing left in English in Dutch and in Spanish: no text of the English catalogue on any page, in the forms or in the search, and no name for a screen reader that isn't in the catalogues, such as one a library gives by itself
  - every page in Dutch and in Spanish at a phone's, a tablet's and a computer's size: nothing cut off or scrolling sideways, and axe on each
  - the layouts, with touch on for the phones and tablets: phones at 320 × 568 and 390 × 844, one turned at 844 × 390, tablets at 768 × 1024, 820 × 1180 and 1180 × 820, and a computer at 1280 × 800. On every page nothing scrolls sideways except the board on a tablet and a computer, no text is cut off, and the tab bar covers nothing
  - every kind of action on a phone, by tapping only, including moving a card to another stage and within its own, and turning the phone halfway through a form
  - text at 200% on a phone, a page of 195 × 357, in each language: on every page, in the forms, the menus, the search and the delete question, nothing scrolls sideways but the tab bar, no text lies over other text or runs out of its box, and no word or amount is broken over two lines
  - the forms with an on-screen keyboard, which the tests imitate by changing what the browser says can be seen: both buttons and the field in use above it on a phone and a tablet, the field alone on a turned phone, an error message above the buttons, and the page behind staying where it was
  - the dot between a contact's job title and organization being drawn, but not part of the link's name
  - a tapped button taking its own colour again, and the "Log activity" form without a ring while the next press on Tab shows one
  - on a tablet, and on a large iPad's 1366 × 1024, dragging a card by holding it, and a swipe that scrolls without moving one
  - screenshots of the dashboard and the pipeline on a phone, a tablet and a computer, which go with the report, in light and dark mode for the phone and the tablet, and of both pages in Dutch and in Spanish on a computer
  - the user menu by mouse and by keyboard, where it sits at 1280 px, and signing out, after which Back brings no data back
  - no errors in the console: any test fails if the browser logs one
- **Coverage:** Vitest and pytest each fail below 80% coverage. Vitest counts statements, branches, functions and lines in `frontend/src`, apart from the tests themselves; pytest counts lines and branches in `backend/accountable` (Decision 23).
- **Your data is safe:** the pytest and end-to-end setups refuse to start unless the database is in a temporary folder, and they run in local mode, so they never touch the team's data on Supabase (Decision 37). The end-to-end tests run one at a time (Decision 13), on ports of their own (Decision 48).
- **Speed** is measured on the dev server, which is what users run, at a computer's and a phone's window size. Both run on a computer, so they don't show how fast a real phone is. The speed tests visit each page once before measuring, measure inside the page from the action to the change on screen, and take the middle of three tries. Each runs even when one before it failed. The tests of other worktrees pause meanwhile (Decision 48).
- **By hand:** passing tests is necessary, but it isn't enough. What a change touches is also used in a real browser the way a salesperson would, with each screen checked by eye in light and dark mode and no errors in the console, in current Chrome, Edge, Firefox and Safari. Pipeline moves are also tried with a screen reader.
  - **On a simulated iPhone and iPad,** ios-check looks at Safari, upright and turned, because Chrome's phone sizes don't show Safari's sliding address bar, its on-screen keyboard or its zooming into fields (Decision 46).
  - **On a real iPhone and iPad,** a person tries what a simulator can't show, when a change touches it: VoiceOver by ear, on the iPhone, how touch and speed feel, and signing in with real Supabase. They can't open the local app themselves (Decision 21), so for the check a temporary forwarder on the computer passes them on to `npm run dev:local`, with sample data only.
  - **What axe can't judge** (A11Y-8): the order of the focus, what a screen reader says, text at 200%, wider text spacing, and the page at 400% zoom.
  - **The Dutch text** is read through on the main pages by someone who speaks it. No Spanish speaker has checked the Spanish.
  - No Android device is checked by hand. Android gets the same layouts, tested in Chrome at phone sizes.
