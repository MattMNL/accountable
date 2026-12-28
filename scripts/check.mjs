// `npm run check`: the formatting, lint, complexity, type, citation and secrets checks, then
// npm test's type check and tests with coverage, in turn (see steps.mjs). `npm run check:quick`
// (--quick) leaves out the end-to-end tests.
//
// Each check is also an npm script of its own, to run on its own, such as check:eslint.
// npm run format fixes what the two formatting checks find.

import { CHECKS, runSteps, TESTS } from './steps.mjs'

const quick = process.argv.includes('--quick')
const tests = quick ? TESTS.filter(([script]) => script !== 'test:e2e') : TESTS
await runSteps(quick ? 'npm run check:quick' : 'npm run check', [...CHECKS, ...tests])
