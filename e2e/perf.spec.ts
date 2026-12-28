// The speed tests (PERF-1 to PERF-3), on the large data: 1,000 organizations, 3,000
// contacts, 2,000 deals, 10,000 activities and 1,000 products. Afterwards the normal data goes back.
//
// Users run the dev server, so that's what is measured: each page is visited
// once first, times are taken inside the page from the action to the change on screen, and
// each check takes the middle result of three tries.
//
// While they run, the tests of other worktrees pause, so these times don't depend on them (Decision 48).

import type { Page } from '@playwright/test'
import { getJson, type Contact, type Pipeline } from './support/api'
import { cardLink, expect, pickUpAndMove, test } from './support/fixtures'
import { countRecords, seed } from './support/servers'
import { touchScreen } from './support/screens'
import { timeIt, type Done } from './support/timing'

test.use({ alone: true })

test.beforeAll(() => {
  test.setTimeout(180_000)
  seed('large')
  // The large data is what PERF-1 says: 1,000 organizations with different names, 3,000
  // contacts, 2,000 deals with 400 of them open, 10,000 activities, and 1,000 products.
  expect(countRecords()).toEqual({
    organizations: 1000,
    names: 1000,
    contacts: 3000,
    deals: 2000,
    open_deals: 400,
    activities: 10_000,
    products: 1000,
  })
})

test.afterAll(() => {
  test.setTimeout(180_000)
  seed('normal')
})

const PAGE_LIMIT = 1000
const TABLE_LIMIT = 100
const SEARCH_LIMIT = 300
/** PERF-3: a moved card and its totals update at once. */
const MOVE_LIMIT = 100
const COUNT_LINE = 'main p[aria-live="polite"]'

/** The middle of three tries. `reset` puts the page back between tries, untimed. */
async function middleOfThree(page: Page, act: () => Promise<unknown>, done: Done, reset: () => Promise<unknown>) {
  const times: number[] = []
  for (let i = 0; i < 3; i++) {
    times.push(await timeIt(page, act, done))
    await reset()
  }
  return { middle: [...times].sort((a, b) => a - b)[1]!, times }
}

function note(what: string, result: { middle: number; times: number[] }) {
  test.info().annotations.push({ type: what, description: `${result.middle} ms (tries: ${result.times.join(', ')} ms)` })
}

// `shown` is how many the page starts with. Products leaves out its 100 archived ones (PROD-2).
const TABLES = [
  { link: 'Organizations', noun: 'organizations', shown: '1,000', total: '1,000', search: 'Search organizations' },
  { link: 'Contacts', noun: 'contacts', shown: '3,000', total: '3,000', search: 'Search contacts' },
  { link: 'Deals', noun: 'deals', shown: '2,000', total: '2,000', search: 'Search deals' },
  { link: 'Products', noun: 'products', shown: '900', total: '1,000', search: 'Search products' },
]

for (const { link, noun, shown, total, search } of TABLES) {
  test(`${link}: the page shows its data within 1 second, and search, sort and filter within 100 ms`, async ({ page }) => {
    const all = `Showing ${shown} of ${total} ${noun}`
    const allShown = () => expect(page.locator(COUNT_LINE)).toHaveText(all)
    const fromDashboard = async () => {
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard')
    }
    // The first visit, so Vite has prepared the page's code.
    await page.goto(`/${noun}`)
    await allShown()
    await fromDashboard()

    const opened = await middleOfThree(
      page,
      () => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: link }).click(),
      { selector: COUNT_LINE, text: `^${all}$` },
      fromDashboard,
    )
    note(`${link} page`, opened)
    expect(opened.middle, `${link} showed its ${shown} rows in ${opened.middle} ms`).toBeLessThan(PAGE_LIMIT)

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: link }).click()
    await allShown()
    const box = page.getByRole('searchbox', { name: search })
    const searched = await middleOfThree(
      page,
      () => box.fill('gr'),
      { selector: COUNT_LINE, text: `^Showing (?!${shown} of)` },
      async () => {
        await box.fill('')
        await allShown()
      },
    )
    note(`${link} search`, searched)
    expect(searched.middle, `${link} search took ${searched.middle} ms`).toBeLessThan(TABLE_LIMIT)

    // The second column: ascending, then descending, then ascending again.
    const heading = page.locator('thead th').nth(1)
    const sortTimes: number[] = []
    for (const direction of ['ascending', 'descending', 'ascending']) {
      sortTimes.push(
        await timeIt(page, () => heading.getByRole('button').click(), { selector: `thead th:nth-child(2)[aria-sort="${direction}"]` }),
      )
    }
    const sorted = { middle: [...sortTimes].sort((a, b) => a - b)[1]!, times: sortTimes }
    note(`${link} sort`, sorted)
    expect(sorted.middle, `${link} sort took ${sorted.middle} ms`).toBeLessThan(TABLE_LIMIT)

    const filters = page.getByRole('group', { name: /^Filter by/ })
    if ((await filters.count()) > 0) {
      const filtered = await middleOfThree(
        page,
        () => filters.getByRole('button').nth(1).click(),
        { selector: COUNT_LINE, text: `^Showing (?!${shown} of)` },
        async () => {
          await filters.getByRole('button').first().click()
          await allShown()
        },
      )
      note(`${link} filter`, filtered)
      expect(filtered.middle, `${link} filter took ${filtered.middle} ms`).toBeLessThan(TABLE_LIMIT)
    }
  })
}

test("the top bar's results appear within 300 ms of the last key", async ({ page, request }) => {
  const results = await getJson<{ contacts: Contact[] }>(request, '/api/search?q=gra')
  const first = results.contacts[0]!
  await page.goto('/contacts')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contacts')
  const dialog = page.getByRole('dialog', { name: 'Search' })
  const open = async () => {
    await page.keyboard.press('Control+k')
    await expect(dialog.getByRole('combobox')).toBeFocused()
  }
  await open()

  const shown = await middleOfThree(
    page,
    () => page.keyboard.type('gra', { delay: 40 }),
    { selector: '[cmdk-item]', text: first.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') },
    async () => {
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await open()
    },
  )
  note('top bar search', shown)
  expect(shown.middle, `results showed ${shown.middle} ms after the last key`).toBeLessThan(SEARCH_LIMIT)
})

test('the dashboard shows its figures and charts within 1 second', async ({ page }) => {
  const dashboardLink = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' })
  // Done once the last chart, deals won, has drawn its bars.
  const charted = '[role="application"] .recharts-bar-rectangle'
  const fromOrganizations = async () => {
    await page.goto('/organizations')
    await expect(page.locator(COUNT_LINE)).toHaveText('Showing 1,000 of 1,000 organizations')
  }
  await page.goto('/')
  await expect(page.locator(charted).first()).toBeVisible()
  await fromOrganizations()

  const opened = await middleOfThree(page, () => dashboardLink.click(), { selector: charted }, fromOrganizations)
  note('dashboard page', opened)
  expect(opened.middle, `the dashboard showed its figures in ${opened.middle} ms`).toBeLessThan(PAGE_LIMIT)
  await dashboardLink.click()
  await expect(page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem')).toHaveCount(10)
})

test('the pipeline shows its cards within 1 second, and a moved card and its totals change at once', async ({ page, request }) => {
  const pipeline = await getJson<Pipeline>(request, '/api/pipeline')
  const column = (stage: string) => pipeline.columns.find((c) => c.stage === stage)!
  const everyColumn = '[data-stage="lost"] a[data-deal]'
  const pipelineLink = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Pipeline' })
  const fromDashboard = async () => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard')
  }
  await page.goto('/pipeline')
  await expect(page.locator(everyColumn).first()).toBeVisible()
  await fromDashboard()

  // The board shows the cards in view first, in every column, and draws the rest just after.
  const opened = await middleOfThree(page, () => pipelineLink.click(), { selector: everyColumn }, fromDashboard)
  note('pipeline page', opened)
  expect(opened.middle, `the board showed its cards in ${opened.middle} ms`).toBeLessThan(PAGE_LIMIT)
  const cardCount = pipeline.columns.reduce((n, c) => n + c.deals.length, 0)
  const complete = await middleOfThree(
    page,
    () => pipelineLink.click(),
    { selector: '[data-stage] a[data-deal]', count: cardCount },
    fromDashboard,
  )
  note(`pipeline page, all ${cardCount} cards`, complete)

  await pipelineLink.click()
  await expect(page.locator(everyColumn).first()).toBeVisible()
  const news = column('new').deals
  let qualified = column('qualified').count
  const QUALIFIED_COUNT = '[data-stage="qualified"] h2 + span'
  const saved = () => page.waitForResponse((response) => /\/api\/deals\/\d+\/move$/.test(response.url()))

  // Dropped with the keyboard: from Space to the new count in the column's header.
  const dropTimes: number[] = []
  for (const deal of news.slice(0, 3)) {
    await pickUpAndMove(page, deal.id, ['ArrowRight'])
    qualified += 1
    const answer = saved()
    dropTimes.push(await timeIt(page, () => page.keyboard.press('Space'), { selector: QUALIFIED_COUNT, text: `^${qualified} deals$` }))
    await answer
    await expect(cardLink(page, deal.id)).toBeFocused()
  }
  const dropped = { middle: [...dropTimes].sort((a, b) => a - b)[1]!, times: dropTimes }
  note('card dropped', dropped)
  expect(dropped.middle, `a dropped card's totals took ${dropped.middle} ms`).toBeLessThan(MOVE_LIMIT)

  // Moved with the card's menu: from the click on the stage to the new count.
  const menuTimes: number[] = []
  for (const deal of news.slice(3, 6)) {
    await page
      .locator(`li:has(a[data-deal="${deal.id}"])`)
      .getByRole('button', { name: `Actions for ${deal.name}` })
      .click()
    qualified += 1
    const answer = saved()
    menuTimes.push(
      await timeIt(page, () => page.getByRole('menuitem', { name: 'Qualified' }).click(), {
        selector: QUALIFIED_COUNT,
        text: `^${qualified} deals$`,
      }),
    )
    await answer
  }
  const moved = { middle: [...menuTimes].sort((a, b) => a - b)[1]!, times: menuTimes }
  note('card moved by its menu', moved)
  expect(moved.middle, `a card moved by its menu took ${moved.middle} ms`).toBeLessThan(MOVE_LIMIT)
})

/** The links of the tab bar or the rail, by touch. */
const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name })

async function fromDashboard(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard')
}

for (const screen of ['a phone', 'a tablet'] as const) {
  test.describe(`the cards on ${screen}`, () => {
    test.use(touchScreen(screen))
    for (const { link, noun, shown, total, search } of TABLES) {
      test(`${link}: they show within 1 second, and search, sort and filter within 100 ms`, async ({ page }) => {
        const all = `Showing ${shown} of ${total} ${noun}`
        const allShown = () => expect(page.locator(COUNT_LINE)).toHaveText(all)
        const cards = `ul[aria-label="${link}"] > li`
        await page.goto(`/${noun}`)
        await allShown()
        await fromDashboard(page)

        const opened = await middleOfThree(
          page,
          () => tab(page, link).tap(),
          { selector: cards },
          () => fromDashboard(page),
        )
        note(`${link} page on ${screen}`, opened)
        expect(opened.middle, `${link} showed its cards in ${opened.middle} ms`).toBeLessThan(PAGE_LIMIT)

        await tab(page, link).tap()
        await allShown()
        const box = page.getByRole('searchbox', { name: search })
        const searched = await middleOfThree(
          page,
          () => box.fill('gr'),
          { selector: COUNT_LINE, text: `^Showing (?!${shown} of)` },
          async () => {
            await box.fill('')
            await allShown()
          },
        )
        note(`${link} search on ${screen}`, searched)
        expect(searched.middle, `${link} search took ${searched.middle} ms`).toBeLessThan(TABLE_LIMIT)

        const direction = page.getByRole('button', { name: /^Sort direction/ })
        const sortTimes: number[] = []
        for (let i = 0; i < 3; i++) {
          const next = (await direction.textContent())!.includes('Ascending') ? 'Descending' : 'Ascending'
          sortTimes.push(await timeIt(page, () => direction.tap(), { selector: 'main button', text: `Sort direction: ${next}` }))
        }
        const sorted = { middle: [...sortTimes].sort((a, b) => a - b)[1]!, times: sortTimes }
        note(`${link} sort on ${screen}`, sorted)
        expect(sorted.middle, `${link} sort took ${sorted.middle} ms`).toBeLessThan(TABLE_LIMIT)

        // A dropdown on a phone, and a row of buttons on a tablet.
        const dropdown = page.getByLabel(/^(Stage|Status)$/)
        const buttons = page.getByRole('group', { name: /^Filter by/ }).getByRole('button')
        const choose = (index: number) => (screen === 'a phone' ? dropdown.selectOption({ index }) : buttons.nth(index).tap())
        if (link !== 'Organizations') {
          const filtered = await middleOfThree(
            page,
            () => choose(1),
            { selector: COUNT_LINE, text: `^Showing (?!${shown} of)` },
            async () => {
              await choose(0)
              await allShown()
            },
          )
          note(`${link} filter on ${screen}`, filtered)
          expect(filtered.middle, `${link} filter took ${filtered.middle} ms`).toBeLessThan(TABLE_LIMIT)
        }
      })
    }
  })
}

test.describe('on a phone', () => {
  test.use(touchScreen('a phone'))

  test('the dashboard shows its figures and charts within 1 second', async ({ page }) => {
    const charted = '[role="application"] .recharts-bar-rectangle'
    const fromOrganizations = async () => {
      await page.goto('/organizations')
      await expect(page.locator(COUNT_LINE)).toHaveText('Showing 1,000 of 1,000 organizations')
    }
    await page.goto('/')
    await expect(page.locator(charted).first()).toBeVisible()
    await fromOrganizations()
    const opened = await middleOfThree(page, () => tab(page, 'Dashboard').tap(), { selector: charted }, fromOrganizations)
    note('dashboard page on a phone', opened)
    expect(opened.middle, `the dashboard showed its figures in ${opened.middle} ms`).toBeLessThan(PAGE_LIMIT)
  })

  test('the pipeline shows a stage within 1 second, and another stage and a moved card at once', async ({ page, request }) => {
    const pipeline = await getJson<Pipeline>(request, '/api/pipeline')
    const deals = pipeline.columns.find((column) => column.stage === 'proposal')!.deals
    await page.goto('/pipeline')
    await expect(page.locator('[data-stage="new"] a[data-deal]').first()).toBeVisible()
    await fromDashboard(page)
    const opened = await middleOfThree(
      page,
      () => tab(page, 'Pipeline').tap(),
      { selector: '[data-stage="new"] a[data-deal]' },
      () => fromDashboard(page),
    )
    note('pipeline page on a phone', opened)
    expect(opened.middle, `the stage showed its cards in ${opened.middle} ms`).toBeLessThan(PAGE_LIMIT)

    await tab(page, 'Pipeline').tap()
    const stage = (name: string) => page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: new RegExp(`^${name}, `) })
    const chosen = await middleOfThree(
      page,
      () => stage('Proposal').tap(),
      { selector: '[data-stage="proposal"] a[data-deal]' },
      async () => {
        await stage('New').tap()
        await expect(page.locator('[data-stage="new"] a[data-deal]').first()).toBeVisible()
      },
    )
    note('stage chosen on a phone', chosen)
    expect(chosen.middle, `the other stage took ${chosen.middle} ms`).toBeLessThan(MOVE_LIMIT)

    await stage('Proposal').tap()
    const moveTimes: number[] = []
    for (const [index, deal] of deals.slice(0, 3).entries()) {
      await page.locator(`li:has(a[data-deal="${deal.id}"])`).getByRole('button').tap()
      const answer = page.waitForResponse((response) => /\/api\/deals\/\d+\/move$/.test(response.url()))
      moveTimes.push(
        await timeIt(page, () => page.getByRole('menuitem', { name: 'Qualified' }).tap(), {
          selector: '[data-stage="proposal"] h2 + span',
          text: `^${deals.length - index - 1} deals$`,
        }),
      )
      await answer
    }
    const moved = { middle: [...moveTimes].sort((a, b) => a - b)[1]!, times: moveTimes }
    note('card moved on a phone', moved)
    expect(moved.middle, `a moved card's totals took ${moved.middle} ms`).toBeLessThan(MOVE_LIMIT)
  })
})
