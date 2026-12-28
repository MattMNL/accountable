// A phone set to show text at 200%, which makes the page about 195 px wide (GEN-3). Everything can still be read there, in
// each language: nothing scrolls sideways but the tab bar, no words lie over others or run out of their box, and no word
// or amount is broken over two lines.

import type { Page } from '@playwright/test'
import { getJson, type Deal } from './support/api'
import { expect, openInLanguage, reseed, test } from './support/fixtures'
import {
  brokenWords,
  overlappingText,
  sidewaysScrollers,
  spillingButtons,
  splitAmounts,
  underTheTabBar,
  unreadableText,
} from './support/layout'
import { everyPage, openPage, refuseSettings, TEXTS } from './support/pages'
import { touchScreen } from './support/screens'

test.use(touchScreen('a phone with large text'))
test.beforeAll(() => reseed())

async function expectItCanBeRead(page: Page, where: string) {
  const scrollers = await sidewaysScrollers(page, { tabBarMay: true })
  expect.soft(scrollers, `sideways scrolling in ${where}`).toEqual([])
  // A dropdown has one line, so a long choice ends in "…" there. Its list shows it in full.
  const unreadable = (await unreadableText(page, 'main')).filter((text) => !text.endsWith('is cut off in its dropdown'))
  expect.soft(unreadable, `text that can't be read in ${where}`).toEqual([])
  for (const dropdown of await page.locator('main select, [role="dialog"] select').all()) {
    await expect.soft(dropdown, `a dropdown in ${where}`).toHaveCSS('text-overflow', 'ellipsis')
    // Enough for the first word or two, beside its caret
    expect.soft((await dropdown.boundingBox())!.width, `the width of a dropdown in ${where}`).toBeGreaterThan(80)
  }
  expect.soft(await spillingButtons(page), `words outside their button in ${where}`).toEqual([])
  expect.soft(await overlappingText(page), `text over other text in ${where}`).toEqual([])
  expect.soft(await splitAmounts(page), `amounts on two lines in ${where}`).toEqual([])
  expect.soft(await brokenWords(page), `words broken in the middle in ${where}`).toEqual([])
}

for (const language of ['en', 'nl', 'es'] as const) {
  const texts = TEXTS[language]
  test.describe(`in "${language}"`, () => {
    test.beforeEach(({ page }) => openInLanguage(page, language))

    test('every page can be read', async ({ page, request }) => {
      const pages = await everyPage(request, language)
      expect(pages).toHaveLength(11)
      for (const [path, heading] of pages) {
        await openPage(page, path, heading)
        if (path === '/') await expect(page.locator('.recharts-surface')).toHaveCount(2)
        await expectItCanBeRead(page, path)
        await expect.poll(() => underTheTabBar(page), { message: `under the tab bar on ${path}` }).toEqual([])
      }
    })

    test("a card's menu and the user menu are inside the window", async ({ page }) => {
      await openPage(page, '/pipeline', texts.pages.pipeline)
      const expectInside = async (name: string) => {
        await expect(page.getByRole('menu')).toBeVisible()
        const box = (await page.getByRole('menu').boundingBox())!
        expect.soft(box.x, `the left edge of ${name}`).toBeGreaterThanOrEqual(0)
        expect.soft(box.x + box.width, `the right edge of ${name}`).toBeLessThanOrEqual(195)
        await page.keyboard.press('Escape')
        await expect(page.getByRole('menu')).toHaveCount(0)
      }
      await page.locator('section[data-stage] button[aria-haspopup="menu"]').first().tap()
      await expectInside("a card's menu")
      await page.getByRole('banner').getByRole('button', { name: /^TU, / }).tap()
      await expectInside('the user menu')
    })

    test('the search shows its hint and what you type in full', async ({ page }) => {
      await openPage(page, '/', texts.pages.dashboard)
      await page
        .getByRole('banner')
        .getByRole('button', { name: texts.search.field.split(' <')[0] })
        .tap()
      const field = page.getByRole('combobox')
      const wordsFit = () =>
        field.evaluate((input: HTMLInputElement) => {
          const pen = document.createElement('canvas').getContext('2d')!
          pen.font = getComputedStyle(input).font
          return pen.measureText(input.value || input.placeholder).width <= input.clientWidth
        })
      expect(await wordsFit()).toBe(true)
      await field.fill('beacon')
      expect(await wordsFit()).toBe(true)
      await expect(page.getByRole('option').first()).toBeVisible()
      await expectItCanBeRead(page, 'the search')
    })

    test('the forms with their messages, Settings too, and the delete question, can be read', async ({ page, request }) => {
      for (const [path, open] of [
        ['/deals', texts.actions.addDeal],
        ['/contacts', texts.actions.addContact],
        ['/organizations', texts.actions.addOrganization],
        ['/products', texts.actions.addProduct],
      ] as const) {
        await page.goto(path)
        await page.getByRole('button', { name: open, exact: true }).tap()
        const form = page.getByRole('dialog', { name: open })
        await form.getByRole('button', { name: open }).tap()
        await expect(form.locator('[aria-invalid="true"]').first()).toBeVisible()
        await expect(form.getByRole('button', { name: open })).toBeInViewport({ ratio: 1 })
        await expectItCanBeRead(page, `the form "${open}"`)
      }
      await refuseSettings(page, language)
      await expectItCanBeRead(page, 'Settings with its messages')
      const deal = (await getJson<Deal[]>(request, '/api/deals'))[0]!
      await page.goto(`/deals/${deal.id}`)
      await page.getByRole('button', { name: texts.actions.delete, exact: true }).tap()
      await expect(page.getByRole('alertdialog').getByRole('button', { name: texts.delete.deal.confirm })).toBeVisible()
      await expectItCanBeRead(page, 'the delete question')
    })
  })
}
