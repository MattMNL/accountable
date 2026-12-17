# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

`npm test` runs every check: the type check, the frontend unit tests (Vitest), the backend tests (pytest) and the end-to-end tests (Playwright, in the installed Chrome). It runs each set even when one before it fails, ends with a summary of what passed and failed, and exits with 1 if anything failed.

- Run `npm test` before you call a piece of work finished, and fix what fails. A full run takes about ten minutes.
- To run one set: `npm run test:types`, `npm run test:unit`, `npm run test:api` or `npm run test:e2e`. Playwright also takes a spec's name: `npm run test:e2e -- pipeline`.
- The tests use their own database in a temporary folder and their own ports, so they never touch your data and can run while `npm run dev` is open.
- A test left marked `.only` fails the run, so it can't quietly skip the others.
- The speed tests in `e2e/perf.spec.ts` time the app on a large data set. If one fails, rerun that spec once, because a busy machine can push a timing over its limit. If it fails again, treat it as a real slowdown.
