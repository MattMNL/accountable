// Starts and stops Accountable's two servers: the FastAPI backend (through uv) and Vite.
// Both `npm run dev` (scripts/dev.mjs) and the end-to-end tests use it, so every platform
// difference lives here. Only Node's built-in modules are used.

import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const IS_WINDOWS = process.platform === 'win32'

/** The settings file for Supabase mode, which git ignores (AUTH-6). */
export const SETTINGS_FILE = path.join(ROOT, '.env')

/** What Supabase mode needs, in the order they're asked for. */
export const SUPABASE_SETTINGS = ['DATABASE_URL', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY']

/** Local mode (Decision 30), with none of Supabase's settings, even ones the shell has set. */
export const LOCAL_MODE_ENV = Object.freeze({
  ACCOUNTABLE_MODE: 'local',
  ...Object.fromEntries(SUPABASE_SETTINGS.map((name) => [name, undefined])),
})

/** The first of Supabase's settings the file lacks, or null when it has them all. A missing file
 * lacks the first. Only the names are looked at: the values are never shown. */
export function missingSetting(file = SETTINGS_FILE) {
  let values = {}
  try {
    values = parseEnv(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  return SUPABASE_SETTINGS.find((name) => !(values[name] ?? '').trim()) ?? null
}

function launch(command, args, { env = {}, stdio = 'inherit' } = {}) {
  const child = spawn(command, args, {
    cwd: ROOT,
    env: { ...process.env, ...env },
    stdio,
    // On Windows, npm and uv are .cmd shims that need a shell. Elsewhere each server gets
    // its own process group, so stopping it also stops the processes it started.
    shell: IS_WINDOWS,
    detached: !IS_WINDOWS,
    windowsHide: true,
  })
  child.exited = new Promise((resolve) => {
    child.once('exit', (code, signal) => resolve({ code, signal }))
    child.once('error', (error) => resolve({ code: 1, signal: null, error }))
  })
  return child
}

/** Starts the backend on 127.0.0.1 with the given port and database file. With `settingsFile`,
 * uvicorn reads Supabase's settings from it. */
export function startBackend({ port, dbPath, env = {}, stdio, settingsFile } = {}) {
  const extra = { ...env }
  if (dbPath) extra.ACCOUNTABLE_DB_PATH = dbPath
  const args = [
    'run',
    '--quiet',
    'uvicorn',
    'accountable.main:app',
    '--host',
    '127.0.0.1',
    '--port',
    String(port),
    '--log-level',
    'warning',
  ]
  if (settingsFile) args.push('--env-file', settingsFile)
  return launch('uv', args, { env: extra, stdio })
}

/** Starts Vite on 127.0.0.1, passing /api on to the backend's port. */
export function startFrontend({ port, apiPort, env = {}, stdio } = {}) {
  const extra = { ...env, ACCOUNTABLE_WEB_PORT: String(port), ACCOUNTABLE_API_PORT: String(apiPort) }
  const args = ['run', 'dev', '--workspace', 'frontend', '--silent']
  // A test's server keeps out of the way of the app the person may have open: Vite's
  // one-server-a-project lock is off, and it keeps its own copy of the prepared libraries.
  if ((env.ACCOUNTABLE_TESTING ?? process.env.ACCOUNTABLE_TESTING) === '1') {
    extra.ACCOUNTABLE_VITE_CACHE = path.join(os.tmpdir(), `accountable-vite-${port}`)
    args.push('--', '--bypass-lock')
  }
  return launch('npm', args, { env: extra, stdio })
}

/** Stops a server and everything it started, and waits until it has gone. */
export async function stopProcess(child, { timeoutMs = 5000 } = {}) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return
  if (IS_WINDOWS) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
  } else {
    signalGroup(child, 'SIGTERM')
    const timer = setTimeout(() => signalGroup(child, 'SIGKILL'), timeoutMs)
    await child.exited
    clearTimeout(timer)
    // Stop anything left in the group, such as a server process uv started.
    signalGroup(child, 'SIGKILL')
    return
  }
  await child.exited
}

function signalGroup(child, signal) {
  try {
    process.kill(-child.pid, signal)
  } catch {
    // The group has already gone.
  }
}

/** Resolves true when nothing is listening on the port at 127.0.0.1. */
export function isPortFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.once('listening', () => server.close(() => resolve(true)))
    server.listen(port, '127.0.0.1')
  })
}

/** Asks the URL every intervalMs until it answers with a success, for up to timeoutMs. */
export async function waitForUrl(url, { timeoutMs = 60_000, intervalMs = 250, stopIf } = {}) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (stopIf?.()) return false
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) })
      if (response.ok) return true
    } catch {
      // Not answering yet.
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs))
  }
  return false
}

/** Starts both servers. Returns their processes and a stop() that stops both. */
export function startServers({ apiPort, webPort, dbPath, env, stdio, settingsFile } = {}) {
  const backend = startBackend({ port: apiPort, dbPath, env, stdio, settingsFile })
  const frontend = startFrontend({ port: webPort, apiPort, env, stdio })
  const stop = () => Promise.all([stopProcess(backend), stopProcess(frontend)])
  return { backend, frontend, stop }
}

/** Stops a server started by another process, by its process ID, and waits until it has gone. */
export async function stopPid(pid, { timeoutMs = 5000 } = {}) {
  if (!pid) return
  if (IS_WINDOWS) {
    spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
    return
  }
  const alive = () => {
    try {
      process.kill(pid, 0)
      return true
    } catch {
      return false
    }
  }
  try {
    process.kill(-pid, 'SIGTERM')
  } catch {
    return
  }
  const deadline = Date.now() + timeoutMs
  while (alive() && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 100))
  try {
    process.kill(-pid, 'SIGKILL')
  } catch {
    // Already gone.
  }
}
