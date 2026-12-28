// `npm test`: the type check of the frontend and the end-to-end tests, and every set of tests, in turn (see steps.mjs).
//
// Each set is also an npm script of its own, to run on its own: test:types, test:unit,
// test:api and test:e2e.

import { runSteps, TESTS } from './steps.mjs'

await runSteps('npm test', TESTS)
