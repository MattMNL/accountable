// Resetting the data (DATA-3): with the app running, `npm run seed` names the database,
// asks first, changes nothing on "no", and brings back the sample data on "yes".

import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { IS_WINDOWS, ROOT } from '../scripts/servers.mjs'
import type { Settings } from '../frontend/src/company/api'
import { getJson, type Organization } from './support/api'
import { expect, reseed, test } from './support/fixtures'
import { DB_PATH, testEnv } from './support/servers'

test.beforeAll(() => reseed())

/** Runs `npm run seed`, typing `answer` at its question, and returns what it printed. */
function runSeed(answer: string): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve) => {
    const child = spawn('npm', ['run', 'seed', '--silent'], { cwd: ROOT, env: { ...process.env, ...testEnv() }, shell: IS_WINDOWS })
    let output = ''
    child.stdout.on('data', (chunk) => (output += chunk))
    child.stderr.on('data', (chunk) => (output += chunk))
    child.on('exit', (code) => resolve({ code, output }))
    child.stdin.end(`${answer}\n`)
  })
}

test('"no" changes nothing and "yes" brings back the sample data, while the app runs', async ({ page, request }) => {
  test.setTimeout(90_000)
  const sample = await getJson<Organization[]>(request, '/api/organizations')
  const added = await request.post('/api/organizations', { data: { name: 'Reset Check Ltd' } })
  expect(added.status()).toBe(201)
  const { name: company } = await getJson<Settings>(request, '/api/settings')
  expect((await request.patch('/api/settings', { data: { name: 'Our Own Ltd', tax_rate: 21 } })).status()).toBe(200)
  await page.goto('/organizations')
  const search = page.getByRole('searchbox', { name: 'Search organizations' })
  await search.fill('Reset Check')
  await expect(page.getByRole('row').filter({ hasText: 'Reset Check Ltd' })).toHaveCount(1)

  const no = await runSeed('no')
  expect(no.code).toBe(0)
  // The seed names the file it would replace, by its real path.
  expect(no.output).toContain(`Database: ${fs.realpathSync(DB_PATH)}`)
  expect(no.output).toContain('This replaces all your data with the sample data. Type yes to continue:')
  expect(no.output).toContain('Cancelled. Nothing was changed.')
  expect((await getJson<Organization[]>(request, '/api/organizations')).length).toBe(sample.length + 1)
  expect(await getJson<Settings>(request, '/api/settings')).toMatchObject({ name: 'Our Own Ltd', updated_by_name: 'Test User' })

  const yes = await runSeed('yes')
  expect(yes.code).toBe(0)
  expect(yes.output).toContain('Sample data loaded. Refresh your browser to see it.')
  const after = await getJson<Organization[]>(request, '/api/organizations')
  expect(after.map((o) => o.name).sort()).toEqual(sample.map((o) => o.name).sort())

  await page.reload()
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('Reset Check')
  await expect(page.getByText('No organizations match "Reset Check".')).toBeVisible()
  await page.goto('/settings')
  await expect(page.getByLabel(/^Company name/)).toHaveValue(company)
  await expect(page.getByLabel('Tax rate (%)')).toHaveValue('8.875')
  await expect(page.getByText(/^Last changed by Sample data/)).toBeVisible()
})
