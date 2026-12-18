// `npm run dev`: the one command that installs what's missing, starts Accountable and opens
// it in the browser. Only Node's built-in modules are used, since packages may not be
// installed yet. Ctrl+C stops it.
//
// For tests: ACCOUNTABLE_API_PORT and ACCOUNTABLE_WEB_PORT choose other ports, and --no-open
// skips opening the browser.

import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { IS_WINDOWS, ROOT, isPortFree, startServers, waitForUrl } from './servers.mjs'

const API_PORT = Number(process.env.ACCOUNTABLE_API_PORT || 8000)
const WEB_PORT = Number(process.env.ACCOUNTABLE_WEB_PORT || 5173)
const OPEN = !process.argv.includes('--no-open')
const ADDRESS = `http://localhost:${WEB_PORT}`
const HELP = 'The steps are in docs/STATUS.md, under "Install once".'

function fail(message) {
  console.error(`\n${message}\n`)
  process.exit(1)
}

function run(command, args) {
  const result = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit', shell: IS_WINDOWS })
  return result.status === 0
}

function checkTools() {
  const major = Number(process.versions.node.split('.')[0])
  if (major < 24) {
    fail(
      `Accountable needs Node 24 or later, and this computer has Node ${process.versions.node}.\nInstall the current Node LTS from https://nodejs.org, then run npm run dev again.\n${HELP}`,
    )
  }
  const uv = spawnSync('uv', ['--version'], { stdio: 'ignore', shell: IS_WINDOWS })
  if (uv.status !== 0) {
    fail(
      `Accountable needs uv, which runs its Python backend, and it isn't installed.\nInstall uv from https://docs.astral.sh/uv/, open a new terminal, then run npm run dev again.\n${HELP}`,
    )
  }
}

function installPackages() {
  const marker = path.join(ROOT, 'node_modules', '.package-lock.json')
  const lock = path.join(ROOT, 'package-lock.json')
  const stale = !fs.existsSync(marker) || fs.statSync(marker).mtimeMs < fs.statSync(lock).mtimeMs
  if (stale) {
    console.log('Installing packages. This takes a minute the first time.')
    if (!run('npm', ['install', '--no-audit', '--no-fund'])) fail('npm install failed. The messages above say why.')
  }
  if (!run('uv', ['sync', '--quiet'])) fail('uv sync failed. The messages above say why.')
}

async function checkPorts() {
  for (const port of [WEB_PORT, API_PORT]) {
    if (!(await isPortFree(port))) {
      fail(`Port ${port} is in use. Accountable may already be running at ${ADDRESS}.`)
    }
  }
}

function openBrowser(url) {
  const [command, args] =
    process.platform === 'darwin' ? ['open', [url]] : IS_WINDOWS ? ['cmd', ['/c', 'start', '""', url]] : ['xdg-open', [url]]
  const child = spawn(command, args, { stdio: 'ignore', detached: true, windowsVerbatimArguments: IS_WINDOWS })
  child.on('error', () => {})
  child.unref()
}

async function main() {
  checkTools()
  installPackages()
  await checkPorts()

  console.log('Starting Accountable...')
  const servers = startServers({ apiPort: API_PORT, webPort: WEB_PORT })
  let stopping = false
  const stop = async (code) => {
    if (stopping) return
    stopping = true
    console.log('\nStopping Accountable...')
    await servers.stop()
    process.exit(code)
  }
  process.on('SIGINT', () => stop(0))
  process.on('SIGTERM', () => stop(0))
  process.on('SIGHUP', () => stop(0))
  for (const [name, child] of [
    ['backend', servers.backend],
    ['web server', servers.frontend],
  ]) {
    child.exited.then(() => {
      if (!stopping) {
        console.error(`\nThe ${name} stopped, so Accountable has stopped too.`)
        stop(1)
      }
    })
  }

  // Wait for the backend itself first, so Vite isn't asked to pass on requests it can't yet.
  const startedAt = Date.now()
  const backendUp = await waitForUrl(`http://127.0.0.1:${API_PORT}/api/meta`, { stopIf: () => stopping })
  const ready =
    backendUp &&
    (await waitForUrl(`http://127.0.0.1:${WEB_PORT}/api/meta`, {
      timeoutMs: Math.max(1000, 60_000 - (Date.now() - startedAt)),
      stopIf: () => stopping,
    }))
  if (stopping) return
  if (!ready) {
    console.error("\nAccountable didn't start within a minute. The messages above say why.")
    await stop(1)
    return
  }
  console.log(`\nAccountable is running at ${ADDRESS}\nPress Ctrl+C to stop it.\n`)
  if (OPEN) openBrowser(ADDRESS)
}

main()
