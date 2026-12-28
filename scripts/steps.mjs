// Runs npm scripts in turn for npm test and npm run check. Each runs even when one before it
// failed, so one run shows everything that's wrong. A summary at the end lists what passed and
// failed, and the command exits with 1 if anything failed.
//
// Runs in other worktrees can go on at the same time. Each step first waits until none of them is
// timing the app, which needs the computer to itself (see turns.mjs).

import { spawnSync } from 'node:child_process'
import { currentRun, startRun } from './current-run.mjs'
import { IS_WINDOWS, ROOT } from './servers.mjs'
import { takeTurn } from './turns.mjs'

/** The checks that read the code without running it: npm run check runs them before the tests. */
export const CHECKS = [
  ['check:prettier', 'Formatting, frontend (Prettier)'],
  ['check:eslint', 'Lint and complexity, frontend (ESLint)'],
  ['check:ruff-format', 'Formatting, backend (ruff format)'],
  ['check:ruff', 'Lint and complexity, backend (ruff check)'],
  ['check:ty', 'Type check, backend (ty)'],
  ['check:citations', 'Citations (spec IDs, not a plan)'],
  ['check:gitleaks', 'Secrets (gitleaks)'],
]

/** npm test: the type check of the frontend and the end-to-end tests, and every set of tests, with coverage for the
 * unit tests. */
export const TESTS = [
  ['test:types', 'Type check, frontend and e2e (tsc)'],
  ['test:unit', 'Frontend unit tests and coverage (Vitest)'],
  ['test:api', 'Backend tests and coverage (pytest)'],
  ['test:e2e', 'End-to-end tests (Playwright)'],
]

function duration(ms) {
  const seconds = Math.round(ms / 1000)
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`
}

/** Runs each [script, name] in `steps`, then prints the summary under `command`'s name. It refuses to
 * start beside another run, since the two would make each other fail. */
export async function runSteps(command, steps) {
  const other = currentRun()
  if (other) {
    console.error(`${other.command} is already running (process ${other.pid}), and two runs at once make each other fail.`)
    console.error(`Wait for it to finish, then run ${command} again.`)
    process.exit(1)
  }
  startRun(command)

  const results = []
  for (const [script, name] of steps) {
    console.log(`\n=== ${name}: npm run ${script}\n`)
    // The end-to-end tests take turns by themselves, test by test (e2e/support/fixtures.ts).
    const turn = script === 'test:e2e' ? null : await takeTurn('shared')
    const started = Date.now()
    const run = spawnSync('npm', ['run', script], { cwd: ROOT, stdio: 'inherit', shell: IS_WINDOWS })
    const took = duration(Date.now() - started)
    await turn?.release()
    if (run.signal) {
      // Stopped with Ctrl+C, or killed: don't go on to the next step.
      console.log(`\n${name} was stopped (${run.signal}). The steps after it didn't run.`)
      process.exit(1)
    }
    if (run.error) console.error(`\nCouldn't start npm run ${script}: ${run.error.message}`)
    results.push({ name, passed: run.status === 0, took })
  }

  const failed = results.filter((result) => !result.passed)
  const width = Math.max(...results.map((result) => result.name.length))
  console.log('\n=== Summary\n')
  for (const { name, passed, took } of results) {
    console.log(`  ${passed ? 'passed' : 'FAILED'}  ${name.padEnd(width)}  ${took}`)
  }
  if (failed.length) {
    console.log(`\n${command} failed: ${failed.map((result) => result.name).join(', ')}. The output above says why.\n`)
    process.exitCode = 1
  } else {
    console.log(`\n${command} passed: every step passed.\n`)
  }
}
