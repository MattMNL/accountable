# Tests, checks and the harness

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Decisions

- **Decision 13. End-to-end tests run one at a time** (one worker), on a database the setup seeds. Files that change data reseed it first.
- **Decision 15. `npm test`** runs `scripts/test.mjs`, which runs `test:types` (`tsc --noEmit`), `test:unit` (Vitest, with coverage), `test:api` (pytest, with coverage) and `test:e2e` (Playwright) in turn, through `scripts/steps.mjs`. Each set runs even when one before it failed, so one run shows everything that's wrong. It ends with a summary of what passed and failed, and exits with 1 if anything failed.
- **Decision 23. The checks.** `npm run check` runs `scripts/check.mjs`, which runs these in turn through `scripts/steps.mjs`, each even when one before it failed, then `npm test`'s sets. `npm run check:quick` runs the same without `test:e2e`.
  - `check:prettier`: Prettier, with no semicolons, single quotes and lines up to 140 characters. It formats the code and its config, not the documents (`.prettierignore`).
  - `check:eslint`: ESLint with the recommended rules of ESLint, typescript-eslint, React Hooks and jsx-a11y, the last two on `frontend/src`, and `complexity` at 15. Any warning fails it too. typescript-eslint can't read TypeScript 7, so the top-level `typescript` package is TypeScript 6's API (`@typescript/typescript6`), which only the linting uses; the frontend's `tsc` is TypeScript 7. jsx-a11y doesn't list ESLint 10 yet, so an npm override lets it use the installed ESLint.
  - `check:ruff-format` and `check:ruff`: ruff's formatter and its default rules, with lines up to 120 characters and C901 at 15.
  - `check:ty`: ty on `backend/`.
  - `check:citations`: `scripts/check-citations.mjs` reads every file git doesn't ignore, apart from Markdown, the lockfiles (`package-lock.json` and `uv.lock`), `docs/`, `course/` and `community_contributions/`. It fails on a citation of a change's intent or plan, such as "(plan, Decision 4)", "(see intent", "risk 7", "phase 3", "criterion 5", "SC8", `plan.md` or `intent.md`. Once a change is merged those are history and their numbers start again, so code cites this spec's IDs instead (STANDARDS.md 10).
  - `check:gitleaks`: gitleaks over every commit on every branch, then over the files on disk. `.gitleaks.toml` allows the git-ignored `.env`, and the git-ignored folders of installed packages, caches, build output and test reports, which the scan of the disk can't otherwise skip.
  - Coverage: `test:unit` runs Vitest with `--coverage`, and `test:api` runs pytest with `--cov`. Both fail below 80%.
  - `npm run format` runs Prettier and ruff's formatter on everything they check.
- **Decision 24. The hooks.**
  - **Git's pre-commit hook** runs with lefthook (`lefthook.yml`), which `npm install` installs through the `prepare` script. It formats the staged files with Prettier and ruff's formatter and adds the fixes to the commit. Then it runs, side by side, ESLint and ruff check on the staged files, tsc when frontend code is staged, ty when backend code is staged, and gitleaks on the staged changes. It leaves out the tests, so a commit stays quick. If formatting fails, the checks don't run. `git commit --no-verify` skips the hook.
  - **Claude Code's Stop hook** (`.claude/hooks/check-on-stop.mjs`) checks the work each time the agent finishes a turn, but only what has changed since the checks last passed. After a pass it keeps three fingerprints in `.git/claude-check-quick-passed`: one of the files git doesn't ignore, apart from Markdown, with their contents; one of the Markdown files; and one of the commits that HEAD, the branches, the remote branches and the tags point to. If the first differs, it runs `npm run check:quick`. If only the Markdown's or the commits' differs, as after editing the docs, a fetch, a merge or a commit, it runs `npm run check:gitleaks` alone, since gitleaks is the only check that reads them: Prettier skips Markdown, and no code reads it. If none differs, it runs nothing, so a push or a renamed remote costs no run. The date isn't part of any fingerprint, so a turn that changes only the docs on a new day doesn't run every test; a test that starts failing because the date moved shows up at the next change to the code, at `npm run check`, or in CI. While it runs, Claude Code shows "Running the checks if needed", whichever it runs. If a step fails, it blocks the stop and sends the agent each failing step's output, up to its last 150 lines, and the summary. It blocks only once in a row: the stop after a block runs the checks again but always goes through, and if they still fail it tells the user which steps failed.
  - **Claude Code's PreToolUse hook** (`.claude/hooks/protect-env.mjs`) refuses an Edit, Write or NotebookEdit to any file named `.env`, and any Bash or PowerShell command that names one, since a shell command can change a file in too many ways to tell an edit from a read. It goes by name, so a script that builds the name itself isn't caught, and a harmless command that mentions `.env` is refused too. Reading `.env` is denied by a permission rule in the same settings.
- **Decision 25. CI.** `.github/workflows/ci.yml` runs one job, `check`, on GitHub's Ubuntu runner on every push to any branch. It uses no secrets and reads the repository only.
  - It fetches every commit on every branch, installs gitleaks 8.30.1 after checking its download against a pinned SHA-256, and runs `npm run check:gitleaks` with the runner's own npm, before anything else is installed, so a leaked secret fails the run within a minute.
  - Then it installs Node 26 with npm's cache, and the latest uv with `astral-sh/setup-uv`, which has no major version tags, so the workflow names its full version. `npm ci` and `uv sync` install the packages, and `npm run check:quick` runs every check and test but the end-to-end tests, gitleaks included again.
  - The end-to-end tests are left out, because on GitHub's small runner they took most of each run. They run on the developer's machine in `npm run check`, which AGENTS.md asks for before a piece of work is called finished. So CI needs no browser and uploads no Playwright report.
- **Decision 28. Subagents.** Two project subagents in `.claude/agents/` run on Sonnet, report what they find and change nothing.
  - **reviewer** reviews a branch against `main` with `docs/REVIEW.md`. It reads AGENTS.md, this spec, `docs/STANDARDS.md` and the change's own folder, makes each of the policy's passes, and reports its findings by severity: Important, then other findings, then at most five nits. It has Read, Grep, Glob and Bash.
  - Claude Code can't limit a subagent's Bash to some commands through its tool list, so a PreToolUse hook in the reviewer's file, `.claude/hooks/reviewer-read-only.mjs`, lets through only commands that read: git's reading commands, and grep, rg, find, ls, cat and the like, alone or in pipes and lists. It refuses any other command, and anything that could run another command or write a file, such as `$( )`, `>` into a file, `find -exec` or `git branch -D`, and tells the reviewer why. If the hook itself fails, it refuses. Claude Code runs a project subagent's hooks only once the folder is trusted.
  - **ui-check** checks the running app at `http://localhost:5173` with the Playwright MCP server (`.mcp.json`), with the brand skill loaded. At 1280 × 800 it opens each page, a record page of each kind, the Add deal dialog, the search and a card menu, first in light mode and then in dark mode. It takes a screenshot of each in `.playwright-mcp/ui-check/`, which git ignores, checks it against the brand skill and this spec's visual design, and reports what's broken, then what's off-brand. It changes no data and leaves the browser in light mode.
  - ui-check has Read, Grep, Glob and the Playwright tools, apart from `browser_run_code_unsafe`, which runs any code. It has no Bash, so it can't start the app or change the code: if the app isn't running, it says so.

## Commands

- **`npm test`** runs the type check, Vitest, pytest and Playwright in turn, each even when one before it failed, and fails if any of them fails (Decision 15). `npm run test:types`, `test:unit`, `test:api` and `test:e2e` run one set each.
- **`npm run check`** runs the formatting, lint, complexity, type, citation and secrets checks, then `npm test`, and fails if any step fails. `npm run check:quick` leaves out the end-to-end tests, and `npm run format` fixes the formatting (Decision 23).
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
  - the seed: relative dates, at least one of every case DATA-4 asks for, and consistent history
- **Vitest:**
  - formatting money and dates
  - the pipeline totals, with the same rounding cases as pytest
  - sorting, searching and filtering a table
  - form errors
  - the components with behaviour of their own, such as the pipeline card and the follow-ups
  - the colour mode and its switch, including a browser that blocks site data
  - the tokens: contrast in both modes, a dark value for every colour, and no colour written outside `tokens.css`
- **Playwright, in the installed Chrome:**
  - every section and action, including moving a card by dragging and by keyboard
  - changes surviving a refresh and a server restart
  - the delete dialogs
  - the reset prompt
  - the speed targets with the large data set
  - axe on every page, the dialogs, the search, the chart tables and the card menu, and the focus visible on every control, in light and dark mode (Decision 12)
  - dark mode: the switch on every section, the choice remembered after a reload and after `npm run seed`, a dark page dark before the app's script runs, and each browser keeping its own choice
  - no errors in the console: any test fails if the browser logs one
- **Coverage:** Vitest and pytest each fail below 80% coverage. Vitest counts statements, branches, functions and lines in `frontend/src`, apart from the tests themselves; pytest counts lines and branches in `backend/accountable` (Decision 23).
- **Your data is safe:** the pytest and end-to-end setups refuse to start unless the database is in a temporary folder. The end-to-end tests run one at a time on their own ports (Decision 13).
- **Speed** is measured on the dev server, which is what users run. The speed tests visit each page once before measuring, measure inside the page from the action to the change on screen, and take the middle of three tries.
- **By hand:** passing tests is necessary, but it isn't enough. What a change touches is also used in a real browser the way a salesperson would, with each screen checked by eye in light and dark mode and no errors in the console, in current Chrome, Edge, Firefox and Safari. Pipeline moves are also tried with a screen reader.
