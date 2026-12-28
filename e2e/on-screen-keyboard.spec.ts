// The forms while an on-screen keyboard is open (GEN-3, A11Y-2). Chrome on a computer has none, so these tests change what
// the browser says can be seen, as Safari does when its keyboard slides over the page. Safari itself is checked by ios-check.

import type { Locator, Page } from '@playwright/test'
import { expect, test } from './support/fixtures'
import { openPage } from './support/pages'
import { SCREENS, touchScreen } from './support/screens'

test.beforeEach(async ({ page }) => {
  // Without the form sliding in, its place can be measured at once. It also has to work for someone with reduced motion.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    // The whole window, until `showOnly` says otherwise
    class Area extends EventTarget {
      shown: number | undefined
      readonly offsetTop = 0
      readonly scale = 1
      get width() {
        return document.documentElement.clientWidth
      }
      get height() {
        return this.shown ?? window.innerHeight
      }
    }
    Object.defineProperty(window, 'visualViewport', { value: new Area() })
  })
})

/** Says that only the top of the window can be seen, `height` px of it. */
async function showOnly(page: Page, height: number) {
  await page.evaluate((height) => {
    Object.assign(window.visualViewport!, { shown: height })
    window.visualViewport!.dispatchEvent(new Event('resize'))
  }, height)
}

for (const [name, keyboardTop] of [
  ['a phone', 384],
  ['a phone with large text', 192],
  ['a tablet', 760],
  ['a turned tablet', 400],
] as const) {
  test.describe(`on ${name}`, () => {
    test.use(touchScreen(name))

    test('both buttons and the field in use stay above the keyboard, in the first field and in the last', async ({ page }) => {
      await page.goto('/deals')
      await page.getByRole('button', { name: 'Add deal' }).tap()
      const form = page.getByRole('dialog', { name: 'Add deal' })
      const bottomOf = async (what: 'Cancel' | 'Add deal') => {
        const box = (await form.getByRole('button', { name: what }).boundingBox())!
        return box.y + box.height
      }
      const before = await form.boundingBox()
      for (const label of [/^Name/, /^Close date/]) {
        const field = form.getByLabel(label)
        await field.focus()
        await showOnly(page, keyboardTop)
        for (const button of ['Cancel', 'Add deal'] as const) expect(await bottomOf(button)).toBeLessThanOrEqual(keyboardTop)
        const box = (await field.boundingBox())!
        const footerTop = (await form.getByRole('button', { name: 'Cancel' }).boundingBox())!.y
        expect(box.y).toBeGreaterThanOrEqual(0)
        expect(box.y + box.height).toBeLessThanOrEqual(footerTop)
        await showOnly(page, SCREENS[name].height)
        expect(await form.boundingBox()).toEqual(before)
      }
    })
  })
}

test.describe('tapping another field while the keyboard stays open', () => {
  test.use(touchScreen('a phone'))

  for (const [path, action, first, low] of [
    ['/products', 'Add product', /^Name/, /^Unit price/],
    ['/deals', 'Add deal', /^Name/, /^Value/],
    ['/contacts', 'Add contact', /^First name/, /^Email/],
  ] as const) {
    test(`${action}: a field partly behind the buttons comes into view whole`, async ({ page }) => {
      await page.goto(path)
      await page.getByRole('button', { name: action }).tap()
      const form = page.getByRole('dialog', { name: action })
      const field = form.getByLabel(low)
      const boxOf = async (locator: Locator) => (await locator.boundingBox())!
      const footer = page.locator('[role="dialog"] form > :last-child')
      await expect(form.getByLabel(first)).toBeFocused()
      // As much room as leaves only the field's top 16 px above the buttons.
      const footerHeight = (await boxOf(footer)).height
      await showOnly(page, Math.round((await boxOf(field)).y + 16 + footerHeight))
      const { x, y, height } = await boxOf(field)
      expect(y + height).toBeGreaterThan((await boxOf(footer)).y)

      await page.touchscreen.tap(x + 40, y + 6)
      await expect(field).toBeFocused()
      const after = await boxOf(field)
      expect(after.y).toBeGreaterThanOrEqual(0)
      expect(after.y + after.height).toBeLessThanOrEqual((await boxOf(footer)).y)
    })
  }
})

test.describe('on a turned phone', () => {
  test.use(touchScreen('a turned phone'))

  test('the field in use gets the little room there is, and the buttons come back when the keyboard closes', async ({ page }) => {
    await page.goto('/deals')
    await page.getByRole('button', { name: 'Add deal' }).tap()
    const form = page.getByRole('dialog', { name: 'Add deal' })
    const save = form.getByRole('button', { name: 'Add deal' })
    const field = form.getByLabel(/^Value/)
    await field.focus()
    await showOnly(page, 70)
    const box = (await field.boundingBox())!
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThanOrEqual(70)
    expect((await save.boundingBox())!.y).toBeGreaterThan(70)
    await showOnly(page, SCREENS['a turned phone'].height)
    await expect(save).toBeInViewport({ ratio: 1 })
  })
})

test.describe('on a phone with large text', () => {
  test.use(touchScreen('a phone with large text'))

  test("an error can be read above the buttons, once it's under the field with the focus", async ({ page }) => {
    await page.goto('/organizations')
    await page.getByRole('button', { name: 'Add organization' }).tap()
    const form = page.getByRole('dialog', { name: 'Add organization' })
    await expect(form.getByLabel(/^Name/)).toBeFocused()
    await showOnly(page, 192)
    await form.getByRole('button', { name: 'Add organization' }).tap()
    const error = form.getByText('Enter a name.')
    await expect(error).toBeVisible()
    const top = (await form.getByRole('button', { name: 'Cancel' }).boundingBox())!.y
    await expect
      .poll(async () => {
        const box = (await error.boundingBox())!
        return box.y + box.height
      })
      .toBeLessThanOrEqual(top)
  })
})

for (const [name, keyboardTop, isTabBar] of [
  ['a phone', 384, true],
  ['a turned phone', 70, true],
  ['a phone with large text', 192, true],
  ['a tablet', 760, false],
] as const) {
  test.describe(`a form on the page, on ${name}`, () => {
    test.use(touchScreen(name))

    test(`the main links ${isTabBar ? 'go away while the keyboard is open, and come back' : 'stay beside it'}`, async ({ page }) => {
      await openPage(page, '/settings', 'Settings')
      const links = page.getByRole('navigation', { name: 'Main' })
      await expect(links).toBeVisible()
      await page.getByLabel('Email').focus()
      await showOnly(page, keyboardTop)
      await expect(links).toBeVisible({ visible: !isTabBar })
      await expect(page.getByLabel('Email')).toBeFocused()
      await showOnly(page, SCREENS[name].height)
      await expect(links).toBeVisible()
    })
  })
}

test.describe('on a small phone, whose tab bar scrolls when upright', () => {
  test.use(touchScreen('a small phone'))

  test("the open page's tab is whole when the keyboard closes on a phone that was turned meanwhile (NAV-1)", async ({ page }) => {
    const { width, height } = SCREENS['a small phone']
    await page.setViewportSize({ width: height, height: width })
    await openPage(page, '/products', 'Products')
    const bar = page.locator('aside')
    const scrolled = () => bar.evaluate((element) => element.scrollLeft)
    expect(await scrolled()).toBe(0)
    await page.getByRole('button', { name: 'Add product' }).tap()
    await expect(page.getByRole('dialog', { name: 'Add product' })).toBeVisible()
    await showOnly(page, 120)
    await expect(bar).toBeHidden()
    await page.setViewportSize({ width, height })
    await showOnly(page, height)
    await expect(bar).toBeVisible()
    // Not by its role, which the open dialog hides from a screen reader.
    await expect(bar.locator('[aria-current="page"]')).toBeInViewport({ ratio: 1 })
    // Not all six fit here, or the test would show nothing.
    expect(await scrolled()).toBeGreaterThan(0)
  })
})

test.describe('the page behind a form', () => {
  test.use(touchScreen('a phone'))

  test('goes back to where it was when the browser scrolls it for a low field', async ({ page }) => {
    await page.goto('/deals')
    await expect(page.getByRole('list', { name: 'Deals', exact: true })).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 60))
    await page.getByRole('button', { name: 'Add deal' }).tap()
    await expect(page.getByRole('dialog', { name: 'Add deal' })).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 260))
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(60)
    await page.getByRole('button', { name: 'Cancel' }).tap()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(await page.evaluate(() => window.scrollY)).toBe(60)
  })
})
