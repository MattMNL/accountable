// The tests' own servers: the backend on port 8100 and Vite on 5180, with a database in a
// temporary folder. Their process IDs are kept in a file, so a test can restart the backend
// and the teardown can stop both.
//
// They run in local mode with none of Supabase's settings, so the tests never reach Supabase
// (AUTH-6). The backend signs its tokens with a key made from a seed the global setup makes for
// the run and never saves, so a session lasts through a restart of the backend.

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { IS_WINDOWS, LOCAL_MODE_ENV, ROOT, isPortFree, startBackend, startFrontend, stopPid, waitForUrl } from '../../scripts/servers.mjs'

export const API_PORT = 8100
export const WEB_PORT = 5180
export const WEB_URL = `http://127.0.0.1:${WEB_PORT}`
export const API_URL = `http://127.0.0.1:${API_PORT}`
export const DIR = path.join(os.tmpdir(), 'accountable-e2e')
export const DB_PATH = path.join(DIR, 'accountable.db')
const STATE = path.join(DIR, 'servers.json')
/** The test user's saved session, which every test starts with (AUTH-6). */
export const SIGNED_IN = path.join(DIR, 'signed-in.json')
/** The local test user (AUTH-6). */
export const TEST_USER = { email: 'test@example.com', password: 'accountable' } as const
export const KEY_SEED_SETTING = 'ACCOUNTABLE_LOCAL_KEY_SEED'

/** Chrome finds no address but this computer's, so a request that would leave it fails at
 * once. The fixtures also fail any test whose page tries (AUTH-6). */
export const CHROME_ARGS = ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']

/** The run's seed for the backend's key. The global setup makes it, and each worker gets it
 * through the environment. */
export function keySeed(): string {
  const seed = process.env[KEY_SEED_SETTING]
  if (!seed) throw new Error(`${KEY_SEED_SETTING} isn't set. The global setup makes it.`)
  return seed
}

/** The environment every test server and seed run gets. */
export function testEnv(seed = keySeed()) {
  return { ...LOCAL_MODE_ENV, ACCOUNTABLE_DB_PATH: DB_PATH, ACCOUNTABLE_TESTING: '1', [KEY_SEED_SETTING]: seed }
}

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
  // The one route that answers before sign-in (Decision 31).
  if (!(await waitForUrl(`${API_URL}/api/config`, { timeoutMs: 60_000 }))) {
    throw new Error(`The test backend didn't start. See ${path.join(DIR, 'backend.log')}.`)
  }
}

/** Starts the backend. With another seed it signs with another key, as after a restart of
 * `npm run dev:local`, and everyone must sign in again. */
export async function startTestBackend({ seed = keySeed() }: { seed?: string } = {}) {
  const child = startBackend({ port: API_PORT, env: testEnv(seed), stdio: logTo('backend') })
  child.unref()
  writeState({ ...readState(), backend: child.pid })
  await waitForBackend()
}

export async function stopTestBackend() {
  const state = readState()
  await stopPid(state.backend)
  writeState({ ...state, backend: undefined })
}

export async function restartTestBackend(options: { seed?: string } = {}) {
  await stopTestBackend()
  await startTestBackend(options)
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
  const web = startFrontend({ port: WEB_PORT, apiPort: API_PORT, env: testEnv(), stdio: logTo('web') })
  web.unref()
  writeState({ ...readState(), frontend: web.pid })
  if (!(await waitForUrl(`${WEB_URL}/api/config`, { timeoutMs: 60_000 }))) {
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
    env: { ...process.env, ...testEnv() },
    encoding: 'utf8',
    shell: IS_WINDOWS,
  })
  if (result.status !== 0) throw new Error(`The seed command failed:\n${result.stdout}\n${result.stderr}`)
}

// Counted by the app's own code, straight from the tests' database.
const COUNT = `
import json
from sqlalchemy import distinct, func, select
from accountable import db
from accountable.crm import meta, tables
with db.read() as conn:
    def count(query):
        return conn.execute(query).scalar_one()
    print(json.dumps({
        "organizations": count(select(func.count()).select_from(tables.organizations)),
        "names": count(select(func.count(distinct(func.lower(tables.organizations.c.name))))),
        "contacts": count(select(func.count()).select_from(tables.contacts)),
        "deals": count(select(func.count()).select_from(tables.deals)),
        "open_deals": count(select(func.count()).select_from(tables.deals).where(tables.deals.c.stage.in_(meta.OPEN_STAGES))),
        "activities": count(select(func.count()).select_from(tables.activities)),
    }))
`

/** How many of each record the tests' database holds. */
export function countRecords(): Record<string, number> {
  checkSafePath()
  const result = spawnSync('uv', ['run', '--quiet', 'python', '-'], {
    input: COUNT,
    cwd: ROOT,
    env: { ...process.env, ...testEnv() },
    encoding: 'utf8',
    shell: IS_WINDOWS,
  })
  if (result.status !== 0) throw new Error(`Counting the records failed:\n${result.stderr}`)
  return JSON.parse(result.stdout) as Record<string, number>
}
