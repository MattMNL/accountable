// `npm test`: the type check and every set of tests, in turn. Each set runs even when one
// before it failed, so one run shows everything that's wrong. A summary at the end lists what
// passed and failed, and the command exits with 1 if anything failed.
//
// Each set is also an npm script of its own, to run on its own: test:types, test:unit,
// test:api and test:e2e.

import { spawnSync } from 'node:child_process'
import { IS_WINDOWS, ROOT } from './servers.mjs'

const SETS = [
  ['test:types', 'Type check (tsc)'],
  ['test:unit', 'Frontend unit tests (Vitest)'],
  ['test:api', 'Backend tests (pytest)'],
  ['test:e2e', 'End-to-end tests (Playwright)'],
]

function duration(ms) {
  const seconds = Math.round(ms / 1000)
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`
}

const results = []
for (const [script, name] of SETS) {
  console.log(`\n=== ${name}: npm run ${script}\n`)
  const started = Date.now()
  const run = spawnSync('npm', ['run', script], { cwd: ROOT, stdio: 'inherit', shell: IS_WINDOWS })
  const took = duration(Date.now() - started)
  if (run.signal) {
    // Stopped with Ctrl+C, or killed: don't go on to the next set.
    console.log(`\n${name} was stopped (${run.signal}). The sets after it didn't run.`)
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
  console.log(`\nnpm test failed: ${failed.map((result) => result.name).join(', ')}. The output above says why.\n`)
  process.exitCode = 1
} else {
  console.log('\nnpm test passed: every set of tests passed.\n')
}
