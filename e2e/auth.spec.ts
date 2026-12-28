// Sign-in (AUTH-1, AUTH-2, AUTH-6), in local mode: signed out, every page shows the sign-in
// screen and the API refuses; a wrong password says so; signing in lands on the page that was
// asked for and lasts through a reload. And axe on the sign-in screen, in light and dark mode.

import { expectNoAxeProblems } from './support/axe'
import { expect, openInDarkMode, SIGNED_OUT, test } from './support/fixtures'
import { API_URL, TEST_USER } from './support/servers'

test.use({ storageState: SIGNED_OUT })

const PAGES = [
  '/',
  '/pipeline',
  '/deals',
  '/deals/1',
  '/contacts',
  '/contacts/1',
  '/organizations',
  '/organizations/1',
  '/products',
  '/products/1',
  '/settings',
  '/no-such-page',
]

test('signed out, every page shows the sign-in screen and nothing else', async ({ page }) => {
  for (const path of PAGES) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 }), path).toHaveText('Sign in')
    await expect(page.getByRole('navigation', { name: 'Main' }), path).toHaveCount(0)
    await expect(page, path).toHaveTitle('Sign in · Accountable')
  }
})

test('signed out, the API refuses everything but its config', async ({ playwright }) => {
  const request = await playwright.request.newContext({ baseURL: API_URL })
  for (const path of [
    '/api/meta',
    '/api/organizations',
    '/api/contacts',
    '/api/deals',
    '/api/products',
    '/api/products/1',
    '/api/pipeline',
    '/api/dashboard',
    '/api/search?q=a',
    '/api/settings',
  ]) {
    const reply = await request.get(path)
    expect(reply.status(), path).toBe(401)
  }
  expect((await request.post('/api/organizations', { data: { name: 'Not Allowed Ltd' } })).status()).toBe(401)
  expect((await request.post('/api/products', { data: { name: 'Not allowed', unit_price_cents: 100 } })).status()).toBe(401)
  expect((await request.patch('/api/products/1', { data: { is_active: false } })).status()).toBe(401)
  expect((await request.patch('/api/settings', { data: { name: 'Not Allowed Ltd' } })).status()).toBe(401)
  expect(await (await request.get('/api/config')).json()).toEqual({ mode: 'local', supabase_url: null, publishable_key: null })
  await request.dispose()
})

test.describe('a wrong password', () => {
  // The browser reports the refused sign-in.
  test.use({ allowedConsoleErrors: /status of 400/ })

  test('says so, and the focus moves to the message', async ({ page }) => {
    await page.goto('/deals')
    await page.getByLabel(/^Email/).fill(TEST_USER.email)
    await page.getByLabel(/^Password/).fill('not the password')
    await page.getByRole('button', { name: 'Sign in' }).click()
    const problem = page.getByRole('alert').filter({ hasText: "That email and password don't match." })
    await expect(problem).toBeVisible()
    await expect(problem).toBeFocused()
    await expect(page.getByLabel(/^Password/)).toHaveValue('')
  })
})

test('signing in lands on the page that was asked for, and lasts through a reload', async ({ page }) => {
  await page.goto('/contacts?status=customer')
  await expect(page.getByText(`Sign in as ${TEST_USER.email} with the password ${TEST_USER.password}.`)).toBeVisible()
  await page.getByLabel(/^Email/).fill(TEST_USER.email)
  await page.getByLabel(/^Password/).fill(TEST_USER.password)
  await page.getByLabel(/^Password/).press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contacts')
  await expect(page).toHaveURL(/\/contacts\?status=customer$/)
  await expect(page.getByRole('row').nth(1)).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contacts')
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
})

test('the sign-in screen passes axe in light mode', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in')
  await expectNoAxeProblems(page, 'the sign-in screen in light mode')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('Enter your email.')).toBeVisible()
  await expectNoAxeProblems(page, 'the sign-in screen with its messages, in light mode')
})

test('the sign-in screen passes axe in dark mode', async ({ page }) => {
  await openInDarkMode(page)
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in')
  await expectNoAxeProblems(page, 'the sign-in screen in dark mode')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('Enter your email.')).toBeVisible()
  await expectNoAxeProblems(page, 'the sign-in screen with its messages, in dark mode')
})

test('the page asks for its config while its JavaScript is still loading (PERF-4)', async ({ page }) => {
  let send = () => {}
  const held = new Promise<void>((resolve) => (send = resolve))
  await page.route('**/src/main.tsx', async (route) => {
    await held
    await route.continue()
  })
  const config = page.waitForResponse('**/api/config')
  await page.goto('/', { waitUntil: 'commit' })
  expect((await config).status()).toBe(200)
  send()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in')
})
