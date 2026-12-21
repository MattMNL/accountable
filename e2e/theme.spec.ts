// Dark mode (GEN-6, NAV-4, Decision 26): the switch at the foot of the sidebar turns every
// section dark, the choice is remembered in this browser and applied before the page is drawn,
// and what Radix draws outside the app follows it too.

import type { Page } from '@playwright/test'
import { getJson, type Deal, type Organization } from './support/api'
import { expect, reseed, test, THEME_KEY, toast } from './support/fixtures'
import { WEB_URL } from './support/servers'

// One test moves a card, so start from the sample data.
test.beforeAll(() => reseed())

/** What dark mode's page and text are, as the browser reports them. */
const DARK_PAGE = 'rgb(4, 35, 46)'
const DARK_INK = 'rgb(205, 216, 219)'
const LIGHT_PAGE = 'rgb(240, 244, 245)'

function darkModeSwitch(page: Page) {
  return page.getByRole('switch', { name: 'Dark mode' })
}

/** A colour token's value in the page's current mode, as the browser writes a colour: "#cdd8db"
 * becomes "rgb(205, 216, 219)". */
async function tokenColour(page: Page, name: string): Promise<string> {
  const hex = await page.evaluate((token) => getComputedStyle(document.documentElement).getPropertyValue(token).trim(), name)
  const [red, green, blue] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))
  return `rgb(${red}, ${green}, ${blue})`
}

async function expectDark(page: Page) {
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('body')).toHaveCSS('background-color', DARK_PAGE)
  await expect(page.locator('body')).toHaveCSS('color', DARK_INK)
  await expect(darkModeSwitch(page)).toBeChecked()
}

async function expectLight(page: Page) {
  await expect(page.locator('html')).not.toHaveAttribute('data-theme')
  await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_PAGE)
  await expect(darkModeSwitch(page)).not.toBeChecked()
}

test('a new browser starts in light mode, with the switch off', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard')
  await expectLight(page)
  expect(await page.evaluate((key) => localStorage.getItem(key), THEME_KEY)).toBeNull()
})

test('the switch turns every section dark, and stays on from page to page', async ({ page, request }) => {
  const [organization] = await getJson<Organization[]>(request, '/api/organizations')
  await page.goto('/')
  await darkModeSwitch(page).click()
  await expectDark(page)

  const nav = page.getByRole('navigation', { name: 'Main' })
  for (const [link, heading] of [
    ['Pipeline', 'Pipeline'],
    ['Deals', 'Deals'],
    ['Contacts', 'Contacts'],
    ['Organizations', 'Organizations'],
    ['Dashboard', 'Dashboard'],
  ]) {
    await nav.getByRole('link', { name: link }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
    await expectDark(page)
  }

  await nav.getByRole('link', { name: 'Organizations' }).click()
  await page.getByRole('main').getByRole('link', { name: organization!.name, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(organization!.name)
  await expectDark(page)
  await expect(page.getByRole('region', { name: 'Details' })).toHaveCSS('background-color', await tokenColour(page, '--panel'))
})

test('dark mode is remembered after a reload, and so is light mode once it is turned off', async ({ page }) => {
  await page.goto('/pipeline')
  await darkModeSwitch(page).click()
  await expectDark(page)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pipeline')
  await expectDark(page)

  await darkModeSwitch(page).click()
  await expectLight(page)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pipeline')
  await expectLight(page)
  expect(await page.evaluate((key) => localStorage.getItem(key), THEME_KEY)).toBe('light')
})

test("a dark page is dark before the app's script runs", async ({ page }) => {
  await page.goto('/')
  await darkModeSwitch(page).click()
  await expectDark(page)

  // Hold the app's script back, as a slow first load would, then let it go.
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route(
    (url) => url.pathname === '/src/main.tsx',
    async (route) => {
      await held
      await route.continue()
    },
  )
  await page.goto('/', { waitUntil: 'commit' })
  const html = page.locator('html')
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await expect(html).toHaveCSS('color-scheme', 'dark')
  await expect(page.locator('#root')).toBeEmpty()

  release()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard')
  await expectDark(page)
})

test('dialogs, toasts, card menus and the charts use the dark colours', async ({ page, request }) => {
  const deal = (await getJson<Deal[]>(request, '/api/deals')).find((d) => d.stage === 'new')!
  await page.goto('/')
  await darkModeSwitch(page).click()
  await expectDark(page)

  // The charts take their colours from the tokens, so they repaint when the mode changes.
  const revenueLine = page.locator('.recharts-line-curve').first()
  await expect(revenueLine).toHaveCSS('stroke', await tokenColour(page, '--primary'))
  const wonBar = page.getByRole('region', { name: 'Deals won, last 12 months' }).locator('.recharts-bar-rectangle path').first()
  const darkBars = await tokenColour(page, '--primary-text')
  await expect(wonBar).toHaveCSS('fill', darkBars)
  await darkModeSwitch(page).click()
  await expect(wonBar).toHaveCSS('fill', await tokenColour(page, '--primary-text'))
  await expect(wonBar).not.toHaveCSS('fill', darkBars)
  await darkModeSwitch(page).click()
  await expect(wonBar).toHaveCSS('fill', darkBars)

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Pipeline' }).click()
  const panel = await tokenColour(page, '--panel')
  const card = page.locator(`li:has(a[data-deal="${deal.id}"])`)
  await card.getByRole('button', { name: `Actions for ${deal.name}` }).click()
  const menu = page.getByRole('menu')
  await expect(menu).toHaveCSS('background-color', panel)
  await expect(menu.getByRole('menuitem', { name: 'Open' })).toHaveCSS('color', DARK_INK)
  await menu.getByRole('menuitem', { name: 'Qualified' }).click()

  const moved = toast(page, `Moved ${deal.name} to Qualified`)
  await expect(moved).toBeVisible()
  const message = page
    .getByRole('region', { name: /^Notifications/ })
    .locator('li')
    .filter({ hasText: `Moved ${deal.name} to Qualified` })
  await expect(message).toHaveCSS('background-color', await tokenColour(page, '--inverse'))
  await expect(message).toHaveCSS('color', await tokenColour(page, '--on-inverse'))

  await page.getByRole('button', { name: 'Add deal', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Add deal' })
  await expect(dialog).toHaveCSS('background-color', panel)
  await expect(dialog.getByRole('heading', { name: 'Add deal' })).toHaveCSS('color', DARK_INK)
})

test('dark mode stays after npm run seed and a reload', async ({ page }) => {
  await page.goto('/contacts')
  await darkModeSwitch(page).click()
  await expectDark(page)
  reseed()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contacts')
  await expectDark(page)
})

test('each browser keeps its own choice: another one starts in light mode', async ({ page, browser }) => {
  await page.goto('/')
  await darkModeSwitch(page).click()
  await expectDark(page)

  const other = await browser.newContext({ baseURL: WEB_URL })
  const otherPage = await other.newPage()
  await otherPage.goto('/')
  await expect(otherPage.getByRole('heading', { level: 1 })).toHaveText('Dashboard')
  await expectLight(otherPage)
  await other.close()
})
