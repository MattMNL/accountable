// `npm start`: runs the built app on this computer the way Render runs it (Decision 36). One
// server, FastAPI, serves the API and the built frontend from frontend/dist, signed in with
// Supabase, with the settings read from the settings file. Run `npm run build` first.
//
// Render starts the same app with its own command (render.yaml), and its settings come from
// the service's environment instead of a file.

import fs from 'node:fs'
import path from 'node:path'
import { ROOT, SETTINGS_FILE, isPortFree, missingSetting, startBackend, stopProcess, waitForUrl } from './servers.mjs'

const PORT = Number(process.env.ACCOUNTABLE_API_PORT || 8000)
const ADDRESS = `http://localhost:${PORT}`

function fail(message) {
  console.error(`\n${message}\n`)
  process.exit(1)
}

async function main() {
  if (!fs.existsSync(path.join(ROOT, 'frontend', 'dist', 'index.html'))) {
    fail('The frontend isn’t built yet. Run npm run build, then npm start.')
  }
  const missing = missingSetting()
  if (missing) {
    fail(
      `${missing} is missing from ${path.relative(ROOT, SETTINGS_FILE)}. npm start signs in with Supabase, so it needs all three settings.`,
    )
  }
  if (!(await isPortFree(PORT))) fail(`Port ${PORT} is in use. Accountable may already be running at ${ADDRESS}.`)

  console.log('Starting the built Accountable...')
  const server = startBackend({ port: PORT, env: { ACCOUNTABLE_MODE: 'supabase' }, settingsFile: SETTINGS_FILE })
  let stopping = false
  const stop = async (code) => {
    if (stopping) return
    stopping = true
    await stopProcess(server)
    process.exit(code)
  }
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop(0))
  server.exited.then(() => {
    if (!stopping) {
      console.error('\nAccountable stopped. The messages above say why.')
      stop(1)
    }
  })

  if (!(await waitForUrl(`http://127.0.0.1:${PORT}/api/config`, { stopIf: () => stopping }))) {
    if (stopping) return
    console.error("\nAccountable didn't start within a minute. The messages above say why.")
    await stop(1)
    return
  }
  console.log(`\nAccountable is running at ${ADDRESS}\nPress Ctrl+C to stop it.\n`)
}

main()
