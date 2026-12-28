// The user menu (NAV-4, AUTH-4): your initials at the right of the top bar open your name and
// email, the theme, the language, Settings, and Sign out. It works by mouse and by keyboard, and signing out
// leaves no data behind for Back to bring back.

import type { Page } from '@playwright/test'
import { arrowDownTo, expect, test } from './support/fixtures'

function menuButton(page: Page) {
  return page.getByRole('banner').getByRole('button', { name: 'TU, signed in as Test User' })
}

function menu(page: Page) {
  return page.getByRole('menu', { name: 'TU, signed in as Test User' })
}

async function open(page: Page, path: string, heading: string) {
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
}

test('the menu shows your initials, name and email, and works by mouse', async ({ page }) => {
  await open(page, '/', 'Dashboard')
  await expect(menuButton(page)).toHaveText('TU')
  await menuButton(page).click()
  await expect(menu(page)).toBeVisible()
  await expect(menu(page).getByText('Test User', { exact: true })).toBeVisible()
  await expect(menu(page).getByText('test@example.com')).toBeVisible()
  await expect(menu(page).getByRole('group', { name: 'Theme' }).getByRole('menuitemradio')).toHaveText(['Light', 'Dark', 'System'])
  await expect(menu(page).getByRole('group', { name: 'Language' }).getByRole('menuitemradio')).toHaveText([
    'System',
    'English',
    'Nederlands',
    'Español',
  ])
  await expect(menu(page).getByRole('menuitem', { name: 'Sign out' })).toBeVisible()

  // A click outside closes it.
  await page.getByRole('heading', { level: 1 }).click()
  await expect(menu(page)).toBeHidden()

  await menuButton(page).click()
  await menu(page).getByRole('menuitemradio', { name: 'Dark' }).click()
  await expect(menu(page)).toBeHidden()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('the menu works by keyboard alone', async ({ page }) => {
  await open(page, '/contacts', 'Contacts')
  await page.getByRole('button', { name: 'Search organizations, contacts, deals and products' }).focus()
  await page.keyboard.press('Tab')
  await expect(menuButton(page)).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(menu(page)).toBeVisible()
  await expect(page.getByRole('menuitemradio', { name: 'Light' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitemradio', { name: 'Dark' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('group', { name: 'Theme' }).getByRole('menuitemradio', { name: 'System' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('group', { name: 'Language' }).getByRole('menuitemradio', { name: 'System' })).toBeFocused()
  await arrowDownTo(page, page.getByRole('menuitem', { name: 'Sign out' }))
  await page.keyboard.press('Escape')
  await expect(menu(page)).toBeHidden()
  await expect(menuButton(page)).toBeFocused()

  await page.keyboard.press('Space')
  await expect(menu(page)).toBeVisible()
  await expect(page.getByRole('menuitemradio', { name: 'Light' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  // Radix moves the focus in a timer, so Enter waits for it, or it would choose Light.
  await expect(page.getByRole('menuitemradio', { name: 'Dark' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(menu(page)).toBeHidden()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(menuButton(page)).toBeFocused()
})

test('"Settings" opens the company\'s settings, by mouse and by keyboard, and closes the menu', async ({ page }) => {
  const opened = async () => {
    await expect(page).toHaveURL(/\/settings$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings')
    await expect(page.locator('main form')).toBeVisible()
    await expect(menu(page)).toBeHidden()
  }
  await open(page, '/deals', 'Deals')
  await menuButton(page).click()
  await expect(menu(page).getByRole('menuitem')).toHaveText(['Settings', 'Sign out'])
  await menu(page).getByRole('menuitem', { name: 'Settings' }).click()
  await opened()

  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deals')
  await menuButton(page).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitemradio', { name: 'Light' })).toBeFocused()
  await page.keyboard.press('End')
  await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeFocused()
  await page.keyboard.press('Enter')
  await opened()
})

test("signing out shows the sign-in screen, and Back doesn't bring the data back", async ({ page }) => {
  await open(page, '/contacts', 'Contacts')
  await expect(page.getByRole('table', { name: 'Contacts' })).toBeVisible()
  await open(page, '/deals', 'Deals')

  await menuButton(page).click()
  await menu(page).getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in')
  await expect(page).toHaveURL(/\/deals$/)
  await expect(page.getByRole('table')).toHaveCount(0)
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('accountable-session')))).toEqual([])

  await page.goBack()
  await expect(page).toHaveURL(/\/contacts$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in')
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByText('Showing', { exact: false })).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in')
})
