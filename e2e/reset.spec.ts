// Resetting the data (DATA-3, DATA-5): with the app running, `npm run seed` and `npm run empty` name the
// database, ask first and change nothing on "no". On "yes", seed brings back the sample data, and empty
// deletes every record.

import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { IS_WINDOWS, ROOT } from '../scripts/servers.mjs'
import type { Settings } from '../frontend/src/company/api'
import { getJson, type Contact, type Deal, type Organization, type Product } from './support/api'
import { expect, reseed, test } from './support/fixtures'
import { DB_PATH, testEnv } from './support/servers'

test.beforeEach(() => reseed())

/** Runs `npm run seed` or `npm run empty`, typing `answer` at its question, and returns what it printed. */
function run(command: 'seed' | 'empty', answer: string): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve) => {
    const child = spawn('npm', ['run', command, '--silent'], { cwd: ROOT, env: { ...process.env, ...testEnv() }, shell: IS_WINDOWS })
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

  const no = await run('seed', 'no')
  expect(no.code).toBe(0)
  // The seed names the file it would replace, by its real path.
  expect(no.output).toContain(`Database: ${fs.realpathSync(DB_PATH)}`)
  expect(no.output).toContain('This replaces all your data with the sample data. Type yes to continue:')
  expect(no.output).toContain('Cancelled. Nothing was changed.')
  expect((await getJson<Organization[]>(request, '/api/organizations')).length).toBe(sample.length + 1)
  expect(await getJson<Settings>(request, '/api/settings')).toMatchObject({ name: 'Our Own Ltd', updated_by_name: 'Test User' })

  const yes = await run('seed', 'yes')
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

test('npm run empty changes nothing on "no" and empties every list on "yes", and npm run seed brings the products back', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000)
  const names = async () =>
    Object.fromEntries(
      await Promise.all(
        ['organizations', 'contacts', 'deals', 'products'].map(async (kind) => {
          const records = await getJson<(Organization | Contact | Deal | Product)[]>(request, `/api/${kind}`)
          return [kind, records.map(({ name }) => name).sort()] as const
        }),
      ),
    )
  const sample = await names()
  const settings = await getJson<Settings>(request, '/api/settings')
  for (const [kind, list] of Object.entries(sample)) expect(list.length, kind).toBeGreaterThan(5)

  const no = await run('empty', 'no')
  expect(no.code).toBe(0)
  expect(no.output).toContain(`Database: ${fs.realpathSync(DB_PATH)}`)
  expect(no.output).toContain("This deletes every record and leaves Accountable empty. You can't undo this. Type yes to continue:")
  expect(no.output).toContain('Cancelled. Nothing was changed.')
  expect(await names()).toEqual(sample)

  const yes = await run('empty', 'yes')
  expect(yes.code).toBe(0)
  expect(yes.output).toContain('Every record deleted. Refresh your browser to see it.')
  expect(await names()).toEqual({ organizations: [], contacts: [], deals: [], products: [] })
  // They aren't a record, and are never missing (SET-5).
  expect(await getJson<Settings>(request, '/api/settings')).toEqual(settings)
  // The test user stays signed in, and sees every page without a record.
  for (const [path, message] of [
    ['/organizations', 'No organizations yet.'],
    ['/contacts', 'No contacts yet.'],
    ['/deals', 'No deals yet.'],
    ['/products', 'No products yet.'],
  ] as const) {
    await page.goto(path)
    await expect(page.getByText(message, { exact: true }), path).toBeVisible()
  }
  await page.goto('/pipeline')
  await expect(page.locator('section[data-stage]')).toHaveCount(6)
  await expect(page.locator('a[data-deal]')).toHaveCount(0)
  await page.goto('/')
  await expect(page.getByText('Nothing to follow up in the next 7 days.')).toBeVisible()

  expect((await run('seed', 'yes')).code).toBe(0)
  expect(await names()).toEqual(sample)
  await page.goto('/products')
  await expect(page.getByRole('link', { name: 'Training day', exact: true })).toBeVisible()
})
