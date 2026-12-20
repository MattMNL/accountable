// The one command (SC1, RUN-1, DATA-2): `npm run dev` on spare ports and a new database starts
// both servers and fills the database with the sample data, the dashboard shows it, and Ctrl+C
// stops both servers.

import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { ROOT, isPortFree } from '../scripts/servers.mjs'
import { expect, test } from './support/fixtures'

const API_PORT = 8102
const WEB_PORT = 5182

test('npm run dev starts Accountable on a new database with the sample data, and Ctrl+C stops it', async ({ page }) => {
  test.setTimeout(180_000)
  for (const port of [API_PORT, WEB_PORT]) expect(await isPortFree(port), `port ${port} is free for this test`).toBe(true)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'accountable-run-'))
  const dbPath = path.join(dir, 'accountable.db')

  const dev = spawn(process.execPath, ['scripts/dev.mjs', '--no-open'], {
    cwd: ROOT,
    env: {
      ...process.env,
      ACCOUNTABLE_DB_PATH: dbPath,
      ACCOUNTABLE_TESTING: '1',
      ACCOUNTABLE_API_PORT: String(API_PORT),
      ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
    },
  })
  let output = ''
  dev.stdout.on('data', (chunk) => (output += chunk))
  dev.stderr.on('data', (chunk) => (output += chunk))
  const exited = new Promise<number | null>((resolve) => dev.on('exit', (code) => resolve(code)))

  try {
    const address = `http://localhost:${WEB_PORT}`
    await expect
      .poll(() => output, { timeout: 150_000, message: 'the app says where it is running' })
      .toContain(`Accountable is running at ${address}`)
    expect(output).toContain('Press Ctrl+C to stop it.')
    expect(fs.existsSync(dbPath), 'a new database was made').toBe(true)

    await page.goto(address)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard')
    await expect(page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem')).toHaveCount(10)
    const openPipeline = page.getByRole('region', { name: 'Key figures and revenue won' }).locator('dl > div').first().locator('dd').first()
    await expect(openPipeline).toHaveText(/^\$[1-9][\d,]*$/)
  } finally {
    // Ctrl+C in the terminal sends SIGINT.
    dev.kill('SIGINT')
    await exited
  }
  expect(output).toContain('Stopping Accountable...')
  expect(await isPortFree(API_PORT), 'the backend has stopped').toBe(true)
  expect(await isPortFree(WEB_PORT), 'the web server has stopped').toBe(true)
  fs.rmSync(dir, { recursive: true, force: true })
})
