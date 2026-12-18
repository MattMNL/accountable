// `npm test`: the frontend's type check and every set of tests, in turn (see steps.mjs).
//
// Each set is also an npm script of its own, to run on its own: test:types, test:unit,
// test:api and test:e2e.

import { runSteps, TESTS } from './steps.mjs'

runSteps('npm test', TESTS)
