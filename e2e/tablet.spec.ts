// The tablet's layout (GEN-3, NAV-1, TBL-7), by touch: the rail, the cards in two columns, and a
// card that's dragged by pressing and holding it, while a swipe only scrolls (Decision 40).

import type { Page } from '@playwright/test'
import { getJson, type Pipeline } from './support/api'
import { card, cardIds, expect, reseed, test } from './support/fixtures'
import { holdAndDrag, swipe, touchScreen } from './support/screens'

test.beforeEach(() => reseed())

test.describe('on a tablet', () => {
  test.use(touchScreen('a tablet'))

  test('a rail on the left has the six links, with the open page marked', async ({ page }) => {
    await page.goto('/')
    const rail = page.getByRole('navigation', { name: 'Main' })
    await expect(rail.getByRole('link')).toHaveText(['Dashboard', 'Pipeline', 'Deals', 'Contacts', 'Organizations', 'Products'])
    await rail.getByRole('link', { name: 'Deals' }).tap()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deals')
    await expect(rail.getByRole('link', { name: 'Deals' })).toHaveAttribute('aria-current', 'page')
    const railBox = (await rail.boundingBox())!
    const mainBox = (await page.getByRole('main').boundingBox())!
    expect(railBox.x + railBox.width).toBeLessThanOrEqual(mainBox.x + 1)
    for (const link of await rail.getByRole('link').all()) {
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    }
  })

  for (const [path, list] of [
    ['/deals', 'Deals'],
    ['/contacts', 'Contacts'],
    ['/organizations', 'Organizations'],
    ['/products', 'Products'],
  ] as const) {
    test(`${list} are cards in two columns, read across`, async ({ page }) => {
      await page.goto(path)
      const cards = page.getByRole('list', { name: list, exact: true }).locator(':scope > li')
      await expect(cards.nth(3)).toBeVisible()
      const [first, second, third] = await Promise.all([0, 1, 2].map(async (index) => (await cards.nth(index).boundingBox())!))
      expect(second!.y).toBe(first!.y)
      expect(second!.x).toBeGreaterThan(first!.x + first!.width)
      expect(third!.x).toBe(first!.x)
      expect(third!.y).toBeGreaterThan(first!.y)
      await expect(page.getByRole('table')).toHaveCount(0)
    })
  }
})

/** Everything about where the cards are, to see that a swipe moved none. */
async function places(page: Page) {
  return [await cardIds(page, 'New'), await cardIds(page, 'Qualified')]
}

for (const name of ['a tablet', 'a large tablet, turned'] as const) {
  test.describe(`the board on ${name}`, () => {
    test.use(touchScreen(name))

    test('pressing and holding a card drags it to another column, and it stays there', async ({ page, request }) => {
      const pipeline = await getJson<Pipeline>(request, '/api/pipeline')
      const ids = (stage: string) => pipeline.columns.find((column) => column.stage === stage)!.deals.map((deal) => deal.id)
      const [moved, ...left] = ids('new')
      await page.goto('/pipeline')
      await expect(card(page, moved!)).toBeVisible()
      const saved = page.waitForResponse((response) => /\/api\/deals\/\d+\/move$/.test(response.url()))
      await holdAndDrag(page, card(page, moved!), card(page, ids('qualified')[0]!))
      expect((await saved).status()).toBe(200)
      await page.reload()
      await expect.poll(() => cardIds(page, 'New')).toEqual(left)
      expect([...(await cardIds(page, 'Qualified'))].sort()).toEqual([moved, ...ids('qualified')].sort())
      await expect(page).toHaveURL(/\/pipeline$/)
    })

    test('a swipe that starts on a card, or on its menu, scrolls and moves nothing', async ({ page, request }) => {
      const deals = (await getJson<Pipeline>(request, '/api/pipeline')).columns.find((column) => column.stage === 'new')!.deals
      await page.goto('/pipeline')
      await expect(card(page, deals[0]!.id)).toBeVisible()
      const before = await places(page)
      const column = page.getByRole('list', { name: 'New deals' })
      const board = page.locator(':has(> section[data-stage])')

      await swipe(page, card(page, deals[1]!.id), { x: 0, y: -150 })
      await expect.poll(() => column.evaluate((element) => element.scrollTop)).toBeGreaterThan(50)
      await column.evaluate((element) => (element.scrollTop = 0))
      await swipe(page, card(page, deals[1]!.id).getByRole('button'), { x: 0, y: -150 })
      await expect.poll(() => column.evaluate((element) => element.scrollTop)).toBeGreaterThan(50)
      await swipe(page, card(page, deals[2]!.id), { x: -120, y: 0 })
      await expect.poll(() => board.evaluate((element) => element.scrollLeft)).toBeGreaterThan(50)

      expect(await places(page)).toEqual(before)
      await expect(page.getByRole('menu')).toHaveCount(0)
      await expect(page).toHaveURL(/\/pipeline$/)
    })
  })
}
