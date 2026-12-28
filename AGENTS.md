# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It's a short summary of the whole product as it stands today, with an index of the area files in `docs/specs/`, which hold the detail. Then read only the area files the current change touches. Together they're the one place that describes the product.

- `docs/spec.md`: what Accountable is for and what it does, with an index that says which area file holds each ID the code cites, such as DEAL-4, detail 17 or Decision 16
- `docs/specs/`: one file per area, such as `deals.md`, `dashboard.md` or `visual-design.md`, with its requirements, rules, design and decisions
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them in all the code you write
- `docs/STATUS.md`: what's done so far
- `.claude/agents/`: three subagents that report and change no code. `reviewer` reviews a branch with `docs/REVIEW.md`, `ui-check` checks the running app in Chrome against the brand skill and the spec, and `ios-check` does so in Safari on a simulated iPhone and iPad (Decisions 28 and 46)

Update `docs/STATUS.md` when you finish a piece of work

## Running the app

- `npm run dev` uses Supabase: the team's real data and real sign-in, with the settings in `.env`. Don't run it, or `npm start`, unless the person asks.
- To try the app, run `npm run dev:local`: the local SQLite file, signed in as the test user, `test@example.com` with the password `accountable` (AUTH-6). ui-check uses it too.
- Another worktree's app, without this branch's change, may already be on the usual ports, 5173 and 8000. `npm run dev:local` then says that a port is in use. Don't stop that app: start this branch's on two other ports, and give ui-check its address: `ACCOUNTABLE_WEB_PORT=5190 ACCOUNTABLE_API_PORT=8190 npm run dev:local -- --no-open`.
- `npm run seed` and `npm run empty` only ever change the local SQLite file.
- `npm run ios -- start` runs a copy of the app of its own, with sample data, in Safari on two simulators, and `npm run ios -- stop` stops it. It needs a Mac with Xcode and `idb`. `npm run ios` lists what else it does. In zsh, put a page with a `?` in quotes. All worktrees share the two simulators: while another one uses them, `start` refuses and names it. Wait until it's done, and don't stop it. Stop your own as soon as you've finished looking.

## Changes

Each change has a folder named after its branch, `docs/changes/<branch name>/`, with its `intent.md` and `plan.md`. The MVP's is `docs/changes/mvp/`.

- Read only the current change's folder: the one named after the branch you're on (`git branch --show-current`). The other folders are past changes, kept as history. Don't read them.
- Before you write in the spec how the app is today, check it: read the code, and measure any size in the browser. Take care with words such as "every" and "always".
- What a library or a browser calls something isn't proof of what it does: TanStack Query's `refetchOnWindowFocus` does nothing when a window that stayed in view gets the focus, and Safari raises `visualViewport.scale` for large text as well as for pinching. Read its source or try it before you build on it or describe it in the spec.
- A change keeps the spec up to date in the same change: every area file in `docs/specs/` that it affects, and `docs/spec.md` when the summary or the index changes, such as a new area file or a new ID. That includes the spec's lists, such as the tokens in `visual-design.md` and the tests in `harness.md`. Once it's merged, the spec describes the product with the change in it.
- Two changes that are open at once both take the next free number, for a decision, a detail or a migration. The one merged second gives its own the next numbers, in the spec, the index, the code and `docs/STATUS.md`. `check:citations` and `test_migrations.py` fail until it has. `git merge-tree --write-tree --name-only <branch> <other branch>` shows beforehand which files conflict, and changes nothing.
- At the end of the build, go through each line the change adds to the spec (`git diff main -- docs/spec.md docs/specs`), and find the code and the test that make it true. What was written before the build is only a promise until then. Record the result in `docs/STATUS.md`, also when nothing was wrong.
- Do every check in the plan, the ones by hand included, before the review, and record each result in `docs/STATUS.md`. Go through its Proof line by line: each test it names is written, and each check has its result, in a list in the Proof's own order, so that a missing one shows. If only the person can do one, ask them for it then. Only the checks the plan leaves until after the merge can wait.
- At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md` to improve the harness.

## Text and languages

Accountable is in English, Dutch and Spanish (`docs/specs/language.md`). Every text is in the catalogues, `frontend/src/locales/en.ts`, `nl.ts` and `es.ts`: add a new one to all three, with the terms in "The main terms". ESLint refuses text in the rest of the frontend. A component that shows text, a date, a number or an amount calls `useText`. A library can bring English of its own, such as the name cmdk gives its list for a screen reader, which ESLint can't see: look for its defaults, and give it a text from the catalogues.

## Checks and tests

`npm run check` runs every check in turn, each even when one before it fails, then prints a summary, and exits with 1 if anything failed:

- formatting: Prettier for the frontend and ruff format for the backend
- lint: ESLint for the frontend, with the recommended TypeScript, React Hooks and accessibility rules, and ruff check for the backend. Both refuse a function with a cyclomatic complexity above 15. ESLint also refuses an empty `.catch(() => {})`, which loses the error, and in `e2e/` a key press or typing straight after a key press: wait for what the first one did. On a page that reads its record's id from the address (`useRecordId`), it refuses state, and drawing the record without a `key`: an open form would go on to the next record, and save there (TBL-6).
- types: tsc for the frontend and the end-to-end tests, and ty for the backend
- citations: code cites the spec's IDs, such as GEN-6 or Decision 26, and never a change's intent or plan, such as "(plan, risk 7)" or "SC8". Those are history once the change is merged. Each ID is defined once in `docs/specs/`.
- secrets: gitleaks, over every commit on every branch and the files on disk. It allows the git-ignored `.env`.
- `npm test`: the frontend unit tests (Vitest) and the backend tests (pytest), each with at least 80% coverage, and the end-to-end tests (Playwright, in the installed Chrome)

How to use them:

- Run `npm run check` before you call a piece of work finished, and fix what fails. A full run takes six to eight minutes on a fast computer, and up to twenty on a slow or busy one. `npm run check:quick` runs the same checks without the end-to-end tests, for a quicker loop while you work.
- Run the checks and tests one run at a time in each worktree, because two at once in the same folder make each other fail. `npm run check`, `npm run check:quick` and `npm test` refuse to start beside each other. Nothing stops a single step or set, such as `npm run test:unit`, so don't start one beside another run, or end your turn while one runs in the background.
- Another worktree's run can go on at the same time: each gets its own ports, with nothing to set (Decision 48). While one worktree's speed tests run, the other's tests pause for a minute or so, and say that they're waiting. That isn't a fault, so don't stop them.
- `npm run format` fixes the formatting.
- `git commit` runs a pre-commit hook (lefthook, `lefthook.yml`): it formats the staged files and adds the fixes, then runs ESLint, ruff check, tsc, ty and gitleaks. Don't skip it with `--no-verify`; fix what it finds.
- In Claude Code, two hooks run (`.claude/settings.json`). When you finish a turn, `npm run check:quick` runs if a file other than Markdown has changed since it last passed, or `npm run check:gitleaks` alone if only Markdown or the git history has, and if it fails your stop is blocked once with the failing steps' output: fix them. If `npm run check` is still running in the background, `check:quick` waits for your next stop. Any edit to a `.env` file, and any shell command that names one, is refused, even one that only searches for the name or writes it in a document. To write about `.env` in another file, use Edit or Write.
- CI (`.github/workflows/ci.yml`) runs gitleaks, then `npm run check:quick`, on every push to any branch. It leaves out the end-to-end tests, so they run only in your `npm run check`. A failure that only shows on GitHub's runner is still real: find the root cause and fix it, without skipping or weakening a test.
- Never turn off or loosen a rule, a threshold or an allowlist to make a check pass, and add no suppressions (`eslint-disable`, `@ts-ignore`, `# noqa`, `# type: ignore`). If a rule doesn't suit, ask first.
- To run one step: `npm run check:prettier`, `check:eslint`, `check:ruff-format`, `check:ruff`, `check:ty`, `check:citations` or `check:gitleaks`, or one set of tests: `npm run test:types`, `test:unit`, `test:api` or `test:e2e`. Playwright also takes a spec's name, with its folder: `npm run test:e2e -- e2e/pipeline`. Without the folder, a name that's also in the project's own path, such as `settings` in `accountable-company-settings`, runs every spec.
- A Mac's shell, zsh, doesn't run a command with an unquoted pattern that matches no file. "no matches found" means that a search never ran, not that it found nothing. Quote the pattern: `grep -rn useText frontend/src --include='*.tsx'`. Nor does a search or a test count when it ran in the wrong folder: a `cd` can last into the next command, so put it in brackets, `(cd frontend && …)`.
- The top-level `typescript` package is TypeScript 6's API (`@typescript/typescript6`), because typescript-eslint can't read TypeScript 7 yet. The frontend's own `tsc` is TypeScript 7.
- The tests use their own database in a temporary folder and ports no other run has, so they never touch your data and can run while `npm run dev` is open.
- The end-to-end tests run only in Chrome, so they can't show a fault of Safari's. When a change touches a form field, a control's look, touch or the layout on a phone or a tablet, run `ios-check` before the review, and name the pages the change touches: a full check takes about 25 minutes. Check its findings yourself before you fix them. Don't run it, or `npm run ios -- start`, beside the checks, another worktree's included: two simulators slow the timed tests down, and starting them has failed a unit test. `pgrep -fl scripts/check.mjs` shows whether any are running.
- Ask the person to try a real iPhone or iPad only for what a simulator can't show, and only when the change touches it: VoiceOver by ear, how touch and speed feel, and signing in with real Supabase. Without Xcode and `idb`, ask them for the rest of the Safari check too.
- See each new or changed test fail once, by breaking on purpose what it checks, and each thing it checks if there are several. A test that compares nothing passes too, and so does one that starts with the value it expects at the end. Then take each fix out where the app uses it, such as a prop on the page: if nothing fails, a test is missing.
- Try a fix in a shared part, such as `Field.tsx`, in each kind of place that uses it: in a dialog and on a long page, at normal and at 200% text, on a phone upright and turned, and with the on-screen keyboard closed and already open. A fix tried in one of them has twice left or made a fault in another. Start its test from those places too.
- A test left marked `.only` fails the run, so it can't quietly skip the others.
- The speed tests in `e2e/perf.spec.ts` time the app on a large data set. If one fails, the others still run. Rerun that spec once, because a busy machine can push a timing over its limit. If it fails again, treat it as a real slowdown.
- If any other test fails only by running out of time, such as "Test timed out in 5000ms", look at the machine's load (`uptime`), then rerun that test's file once, with nothing else running. If it times out again, it's a real failure. Say in your report that it needed a rerun, and never raise the time limit to get past it.
