// Persistence (GEN-2): a change outlives a refresh and a restart of the backend, and while
// the backend is stopped a banner says how to start it again. A restart in local mode makes a
// new key, so the test user signs in again first (AUTH-6).

import type { Page } from '@playwright/test'
import { expect, reseed, test, toast } from './support/fixtures'
import { restartTestBackend, startTestBackend, stopTestBackend, TEST_USER } from './support/servers'

test.beforeAll(() => reseed())

const BANNER = 'Accountable has stopped running. Start it again the way you started it before, then refresh this page.'

async function findOrganization(page: Page, name: string) {
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill(name)
  return page.getByRole('row').filter({ hasText: name })
}

async function signIn(page: Page) {
  await page.getByLabel(/^Email/).fill(TEST_USER.email)
  await page.getByLabel(/^Password/).fill(TEST_USER.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

// The old session's requests are refused once, before the page signs out.
test.use({ allowedConsoleErrors: /status of 401/ })

test('a change is still there after a refresh and after the backend restarts', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add organization' })
  await dialog.getByLabel(/^Name/).fill('Persistent Labs')
  await dialog.getByLabel('Website').fill('persistentlabs.example')
  await dialog.getByRole('button', { name: 'Add organization' }).click()
  await expect(toast(page, 'Organization added')).toBeVisible()

  await page.reload()
  await expect(await findOrganization(page, 'Persistent Labs')).toHaveCount(1)

  // A restart with a new key, as `npm run dev:local` makes at each start.
  await restartTestBackend({ seed: 'another key, for this restart only' })
  try {
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible()
    await signIn(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Organizations')
    const row = await findOrganization(page, 'Persistent Labs')
    await expect(row).toHaveCount(1)
    await expect(row).toContainText('persistentlabs.example')
  } finally {
    await restartTestBackend()
  }
})

test.describe('while the backend is stopped', () => {
  // The browser reports the requests that fail while the backend is down.
  test.use({ allowedConsoleErrors: /status of 50\d|status of 401|Failed to load resource/ })

  test('the banner says how to start it again, and goes once a request works', async ({ page }) => {
    await page.goto('/contacts')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contacts')
    const nav = page.getByRole('navigation', { name: 'Main' })
    await stopTestBackend()
    try {
      await nav.getByRole('link', { name: 'Organizations' }).click()
      await expect(page.getByRole('alert').filter({ hasText: BANNER })).toBeVisible()
    } finally {
      await startTestBackend()
    }
    await nav.getByRole('link', { name: 'Deals' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deals')
    await expect(page.getByRole('alert').filter({ hasText: BANNER })).toHaveCount(0)
  })
})
