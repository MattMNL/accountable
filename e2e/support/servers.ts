// The tests' own servers: the backend on port 8100 and Vite on 5180, with a database in a
// temporary folder. Their process IDs are kept in a file, so a test can restart the backend
// and the teardown can stop both.

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  IS_WINDOWS,
  ROOT,
  isPortFree,
  startBackend,
  startFrontend,
  stopPid,
  waitForUrl,
} from '../../scripts/servers.mjs'

export const API_PORT = 8100
export const WEB_PORT = 5180
export const WEB_URL = `http://127.0.0.1:${WEB_PORT}`
export const API_URL = `http://127.0.0.1:${API_PORT}`
export const DIR = path.join(os.tmpdir(), 'accountable-e2e')
export const DB_PATH = path.join(DIR, 'accountable.db')
const STATE = path.join(DIR, 'servers.json')

/** The environment every test server and seed run gets. */
export const TEST_ENV = { ACCOUNTABLE_DB_PATH: DB_PATH, ACCOUNTABLE_TESTING: '1' }

type State = { backend?: number; frontend?: number }

/** Refuses to go on unless the tests' database is in a temporary folder (code rule 4). */
export function checkSafePath() {
  const temp = fs.realpathSync(os.tmpdir())
  fs.mkdirSync(DIR, { recursive: true })
  const dir = fs.realpathSync(DIR)
  if (!dir.startsWith(temp + path.sep)) {
    throw new Error(`The end-to-end database must be in a temporary folder, not ${DB_PATH}.`)
  }
}

function readState(): State {
  try {
    return JSON.parse(fs.readFileSync(STATE, 'utf8')) as State
  } catch {
    return {}
  }
}

function writeState(state: State) {
  fs.writeFileSync(STATE, JSON.stringify(state))
}

function logTo(name: string) {
  const fd = fs.openSync(path.join(DIR, `${name}.log`), 'a')
  return ['ignore', fd, fd] as ['ignore', number, number]
}

async function waitForBackend() {
  if (!(await waitForUrl(`${API_URL}/api/meta`, { timeoutMs: 60_000 }))) {
    throw new Error(`The test backend didn't start. See ${path.join(DIR, 'backend.log')}.`)
  }
}

export async function startTestBackend() {
  const child = startBackend({ port: API_PORT, env: TEST_ENV, stdio: logTo('backend') })
  child.unref()
  writeState({ ...readState(), backend: child.pid })
  await waitForBackend()
}

export async function stopTestBackend() {
  const state = readState()
  await stopPid(state.backend)
  writeState({ ...state, backend: undefined })
}

export async function restartTestBackend() {
  await stopTestBackend()
  await startTestBackend()
}

export async function startTestServers() {
  checkSafePath()
  await stopTestServers()
  for (const port of [API_PORT, WEB_PORT]) {
    if (!(await isPortFree(port))) {
      throw new Error(`Port ${port} is in use, and the end-to-end tests need it. Stop what's using it.`)
    }
  }
  await startTestBackend()
  const web = startFrontend({ port: WEB_PORT, apiPort: API_PORT, env: TEST_ENV, stdio: logTo('web') })
  web.unref()
  writeState({ ...readState(), frontend: web.pid })
  if (!(await waitForUrl(`${WEB_URL}/api/meta`, { timeoutMs: 60_000 }))) {
    throw new Error(`The test web server didn't start. See ${path.join(DIR, 'web.log')}.`)
  }
}

export async function stopTestServers() {
  const state = readState()
  await Promise.all([stopPid(state.backend), stopPid(state.frontend)])
  writeState({})
}

/** Replaces the tests' data with the sample data, through the real seed command. */
export function seed(size: 'normal' | 'large' = 'normal') {
  checkSafePath()
  const result = spawnSync('uv', ['run', '--quiet', 'python', '-m', 'accountable.seed', '--yes', '--size', size], {
    cwd: ROOT,
    env: { ...process.env, ...TEST_ENV },
    encoding: 'utf8',
    shell: IS_WINDOWS,
  })
  if (result.status !== 0) throw new Error(`The seed command failed:\n${result.stdout}\n${result.stderr}`)
}
