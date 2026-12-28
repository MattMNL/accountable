// The company's settings (SET-1 to SET-5): opened from the user menu, changed, saved and there for everyone, with who
// changed them last; refused when a value is wrong, on the page and by the API; a tax rate in Dutch; and the page's
// three panels at each size.

import type { APIRequestContext, Page } from '@playwright/test'
import type { Settings } from '../frontend/src/company/api'
import { getJson } from './support/api'
import { expect, openInLanguage, reseed, test, toast } from './support/fixtures'
import { openPage, TEXTS } from './support/pages'
import { SCREENS, touchScreen } from './support/screens'
import { SIGNED_IN, WEB_URL } from './support/servers'

test.beforeEach(() => reseed())

const saved = (request: APIRequestContext) => getJson<Settings>(request, '/api/settings')
const saveButton = (page: Page) => page.getByRole('button', { name: 'Save', exact: true })
const lastChanged = (page: Page) => page.getByText(/^Last changed by/)

test('changed settings are there after a refresh and in a second browser, with who changed them last', async ({
  page,
  browser,
  request,
}) => {
  await page.goto('/')
  await page.getByRole('banner').getByRole('button', { name: /^TU, / }).click()
  await page.getByRole('menuitem', { name: 'Settings' }).click()
  await expect(page).toHaveURL(/\/settings$/)
  await expect(page.getByLabel(/^Company name/)).toHaveValue('Quillmere Software')
  await expect(lastChanged(page)).toContainText('Last changed by Sample data')

  const address = 'Harbour House\n4th floor\n1 New Road\nShelbyville'
  await page.getByLabel(/^Company name/).fill('Halvard & Finch Ltd')
  await page.getByLabel('Address').fill(address)
  await page.getByLabel('Tax rate (%)').fill('0')
  await page.getByLabel('Payment terms (days)').fill('')
  await page.getByLabel('Quote prefix').fill('Q2026-')
  await saveButton(page).click()
  await expect(toast(page, 'Settings saved')).toBeVisible()
  await expect(lastChanged(page)).toContainText('Last changed by Test User')

  const expectSaved = async (shown: Page) => {
    await openPage(shown, '/settings', 'Settings')
    await expect(shown.getByLabel(/^Company name/)).toHaveValue('Halvard & Finch Ltd')
    await expect(shown.getByLabel('Address')).toHaveValue(address)
    await expect(shown.getByLabel('Tax rate (%)')).toHaveValue('0')
    await expect(shown.getByLabel('Payment terms (days)')).toHaveValue('')
    await expect(shown.getByLabel('Quote prefix')).toHaveValue('Q2026-')
    await expect(shown.getByLabel('Invoice prefix')).toHaveValue('INV-')
    await expect(lastChanged(shown)).toContainText('Last changed by Test User')
  }
  await expectSaved(page)
  const second = await browser.newContext({ baseURL: WEB_URL, storageState: SIGNED_IN, locale: 'en-US' })
  await expectSaved(await second.newPage())
  await second.close()

  const { updated_at: changedAt } = await saved(request)
  await lastChanged(page).getByRole('button').click()
  const day = new Date(changedAt).toLocaleDateString('en-US', { dateStyle: 'full' })
  await expect(page.getByRole('tooltip')).toContainText(day)
})

test('with the keyboard alone, the focus stays on Save while it saves and after it, and a second press sends nothing', async ({ page }) => {
  await openPage(page, '/settings', 'Settings')
  await page.getByLabel('Invoice prefix').focus()
  await page.keyboard.type('X-')
  await page.keyboard.press('Tab')
  await expect(saveButton(page)).toBeFocused()

  // The server takes its time, as Render's does when it wakes up.
  let answer = () => {}
  const held = new Promise<void>((done) => (answer = done))
  let sent = 0
  await page.route('**/api/settings', async (route) => {
    if (route.request().method() === 'PATCH') {
      sent += 1
      await held
    }
    await route.continue()
  })
  await page.keyboard.press('Enter')
  await expect.poll(() => sent).toBe(1)
  await expect(saveButton(page)).toBeFocused()
  await page.keyboard.press('Enter')
  answer()
  await expect(toast(page, 'Settings saved')).toBeVisible()
  await expect(lastChanged(page)).toContainText('Test User')
  await expect(saveButton(page)).toBeFocused()
  expect(sent).toBe(1)
})

test('a rate of 150% and terms of 400 days are refused on the page, and by the API, and nothing is saved', async ({ page, request }) => {
  const before = await saved(request)
  let sent = 0
  page.on('request', (sending) => {
    if (sending.method() === 'PATCH') sent += 1
  })
  await openPage(page, '/settings', 'Settings')
  await page.getByLabel(/^Company name/).fill('Not Saved Ltd')
  await page.getByLabel('Tax rate (%)').fill('150')
  await page.getByLabel('Payment terms (days)').fill('400')
  await saveButton(page).click()
  await expect(page.getByLabel('Tax rate (%)')).toBeFocused()
  await expect(page.getByLabel('Tax rate (%)')).toHaveAccessibleDescription(/^Enter a percentage from 0 to 100/)
  await expect(page.getByLabel('Payment terms (days)')).toHaveAccessibleDescription(/^Enter a whole number of days from 0 to 365\./)
  await expect(toast(page, 'Settings saved')).toHaveCount(0)
  expect(sent).toBe(0)

  const reply = await request.patch('/api/settings', { data: { name: 'Not Saved Ltd', tax_rate: 150, payment_terms_days: 400 } })
  expect(reply.status()).toBe(422)
  const { errors } = (await reply.json()) as { errors: Record<string, string> }
  expect(Object.keys(errors).sort()).toEqual(['payment_terms_days', 'tax_rate'])
  expect(await saved(request)).toEqual(before)
})

test('in Dutch "8,875" is a rate and "8.875" is refused, and a change of language writes the rate its way', async ({ page, request }) => {
  await openInLanguage(page, 'nl')
  const texts = TEXTS.nl
  expect((await request.patch('/api/settings', { data: { tax_rate: 21 } })).ok()).toBe(true)
  await openPage(page, '/settings', texts.pages.settings)
  const rate = page.getByLabel(texts.settings.taxRate)
  await expect(rate).toHaveValue('21')
  await rate.fill('8.875')
  await page.getByRole('button', { name: texts.actions.save }).click()
  await expect(rate).toBeFocused()
  await expect(rate).toHaveAccessibleDescription(new RegExp(`^${texts.errors.enter_tax_rate}`))
  expect((await saved(request)).tax_rate).toBe(21)

  await rate.fill('8,875')
  await page.getByRole('button', { name: texts.actions.save }).click()
  await expect(toast(page, texts.done.settingsSaved)).toBeVisible()
  expect((await saved(request)).tax_rate).toBe(8.875)

  await page.getByRole('banner').getByRole('button', { name: /^TU, / }).click()
  await page.getByRole('menuitemradio', { name: 'English' }).click()
  await expect(page.getByLabel('Tax rate (%)')).toHaveValue('8.875')
})

test('the panels are at most 720 px wide, under one another and lined up with the title, with the pairs in one column on a phone', async ({
  page,
}) => {
  await openPage(page, '/settings', 'Settings')
  const box = async (name: string) => (await page.getByLabel(name).boundingBox())!
  for (const [screen, size] of Object.entries({
    'a computer': { width: 1440, height: 900 },
    'a tablet': SCREENS['a tablet'],
    'a turned tablet': SCREENS['a turned tablet'],
    'a phone': SCREENS['a phone'],
    'a turned phone': SCREENS['a turned phone'],
  })) {
    await page.setViewportSize(size)
    const isPhone = screen.endsWith('phone')
    const title = (await page.getByRole('heading', { level: 1 }).boundingBox())!
    const panels = await Promise.all(
      ['Company', 'Tax and payment', 'Document numbers'].map(async (name) => (await page.getByRole('region', { name }).boundingBox())!),
    )
    // As wide as the page gives them, up to 720 px.
    const room = (await page.locator('main').boundingBox())!.width
    for (const panel of panels) {
      expect(panel.x, `the left edge of a panel on ${screen}`).toBeCloseTo(title.x, 0)
      expect(panel.width, `the width of a panel on ${screen}`).toBeCloseTo(Math.min(720, room), 0)
    }
    expect(panels[1]!.y).toBeGreaterThan(panels[0]!.y + panels[0]!.height)
    expect(panels[2]!.y).toBeGreaterThan(panels[1]!.y + panels[1]!.height)

    for (const [left, right] of [
      ['Email', 'Phone'],
      ['Tax label', 'Tax rate (%)'],
      ['Quote prefix', 'Invoice prefix'],
    ] as const) {
      const [first, second] = [await box(left), await box(right)]
      if (isPhone) {
        expect(second.x, `${right} on ${screen}`).toBeCloseTo(first.x, 0)
        expect(second.y, `${right} on ${screen}`).toBeGreaterThan(first.y + first.height)
      } else {
        expect(second.x, `${right} on ${screen}`).toBeGreaterThan(first.x + first.width)
        expect(second.y, `${right} on ${screen}`).toBeCloseTo(first.y, 0)
      }
    }
  }
})

test.describe('on a phone', () => {
  test.use(touchScreen('a phone'))
  // The browser reports the save that fails.
  test.use({ allowedConsoleErrors: /status of 502/ })

  test('the first refused save shows the whole field with the focus, from its label to its error', async ({ page }) => {
    // Safari on an iPhone may not have scrolled to the field yet when its error appears.
    await page.addInitScript(() => {
      const focus = HTMLElement.prototype.focus
      HTMLElement.prototype.focus = function (options) {
        focus.call(this, { ...options, preventScroll: true })
      }
    })
    await openPage(page, '/settings', 'Settings')
    await page.getByLabel('Email').fill('billing')
    await saveButton(page).tap()
    await expect(page.getByLabel('Email')).toBeFocused()
    await expect(page.getByText('Email', { exact: true })).toBeInViewport({ ratio: 1 })
    await expect(page.getByLabel('Email')).toBeInViewport({ ratio: 1 })
    await expect(page.getByText(/^Enter an email like/)).toBeInViewport({ ratio: 1 })
  })

  test("a problem above Save doesn't push the button behind the tab bar", async ({ page }) => {
    await openPage(page, '/settings', 'Settings')
    await page.route('**/api/settings', (route) =>
      route.request().method() === 'PATCH' ? route.fulfill({ status: 502, body: '' }) : route.continue(),
    )
    await page.getByLabel('Phone').fill('555')
    await saveButton(page).tap()
    await expect(page.getByRole('main').getByRole('alert')).toHaveText('Accountable has stopped running.')
    const bar = page.getByRole('navigation', { name: 'Main' })
    const edge = async () => {
      const [button, tabs] = [(await saveButton(page).boundingBox())!, (await bar.boundingBox())!]
      return tabs.y - (button.y + button.height)
    }
    await expect.poll(edge, { message: 'the room between Save and the tab bar' }).toBeGreaterThanOrEqual(0)
  })
})
