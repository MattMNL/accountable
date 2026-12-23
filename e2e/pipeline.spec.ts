// The pipeline board (PIPE-1 to PIPE-7, DEAL-3, DEAL-7).
import type { Page } from '@playwright/test'
import { expectedRevenue } from '../frontend/src/features/pipeline/moves'
import { addDaysISO, formatDate, todayISO } from '../frontend/src/lib/dates'
import { formatMoney } from '../frontend/src/lib/format'
import { getJson, type Deal, type Pipeline } from './support/api'
import {
  boardColumn,
  card,
  cardIds,
  cardLink,
  dragAnnouncement,
  dragCard,
  expect,
  moveByKeyboard,
  pickUpAndMove,
  reseed,
  test,
  toast,
} from './support/fixtures'
import { SCREENS } from './support/screens'
import { rows, table } from './support/tables'

type Request = Parameters<typeof getJson>[0]

test.beforeEach(() => reseed())

async function board(request: Request): Promise<Pipeline> {
  return getJson<Pipeline>(request, '/api/pipeline')
}

function cards(pipeline: Pipeline, stage: string): Deal[] {
  return pipeline.columns.find((column) => column.stage === stage)!.deals
}

function ids(deals: Deal[]): number[] {
  return deals.map((deal) => deal.id)
}

async function openBoard(page: Page) {
  await page.goto('/pipeline')
  await expect(boardColumn(page, 'New')).toBeVisible()
}

/** Runs a move and waits until the server has saved it. */
async function saved(page: Page, act: () => Promise<void>) {
  const answer = page.waitForResponse((response) => /\/api\/deals\/\d+\/move$/.test(response.url()))
  await act()
  expect((await answer).status()).toBe(200)
}

function figure(page: Page, label: string) {
  return page
    .locator('dl > div')
    .filter({ has: page.getByText(label, { exact: true }) })
    .locator('dd')
}

test('the board shows six columns, the totals and each card as PIPE-7 says', async ({ page, request }) => {
  const pipeline = await board(request)
  await openBoard(page)
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'])
  await expect(figure(page, 'Open value')).toHaveText(formatMoney(pipeline.totals.value))
  await expect(figure(page, 'Open deals')).toHaveText(String(pipeline.totals.count))
  await expect(figure(page, 'Expected revenue')).toHaveText(formatMoney(pipeline.totals.expected))

  for (const column of pipeline.columns) {
    const name = column.stage[0]!.toUpperCase() + column.stage.slice(1)
    const head = boardColumn(page, name).locator('header')
    await expect(head).toContainText(`${column.count} ${column.count === 1 ? 'deal' : 'deals'}`)
    await expect(head).toContainText(formatMoney(column.value))
    if (column.stage === 'won' || column.stage === 'lost') await expect(head).toContainText('Closed in the last 30 days')
    else await expect(head).toContainText(`Expected ${formatMoney(column.expected)}`)
    expect(await cardIds(page, name)).toEqual(ids(column.deals))
  }

  // A card: its value, name, organization, main contact and close date, and Late or a
  // probability set by hand where they apply.
  const all = pipeline.columns.flatMap((column) => column.deals)
  const late = all.find((deal) => deal.is_late)!
  const byHand = all.find((deal) => deal.probability_by_hand)!
  const nobody = all.find((deal) => deal.main_contact_name === null)!
  await expect(card(page, late.id)).toContainText('Late')
  await expect(card(page, byHand.id)).toContainText(`${byHand.probability}% probability`)
  await expect(card(page, nobody.id)).toContainText('No main contact')
  const plain = all.find((deal) => deal.main_contact_name && !deal.is_late && !deal.probability_by_hand)!
  const plainCard = card(page, plain.id)
  for (const text of [
    formatMoney(plain.value),
    plain.name,
    plain.organization_name,
    plain.main_contact_name!,
    formatDate(plain.close_date),
  ]) {
    await expect(plainCard).toContainText(text)
  }
  await expect(plainCard).not.toContainText('Late')
  await expect(plainCard).not.toContainText('probability')
})

test('Won and Lost show only the deals closed in the last 30 days', async ({ page, request }) => {
  const deals = await getJson<Deal[]>(request, '/api/deals')
  const since = addDaysISO(todayISO(), -29)
  await openBoard(page)
  for (const [stage, name] of [
    ['won', 'Won'],
    ['lost', 'Lost'],
  ] as const) {
    const recent = deals.filter((deal) => deal.stage === stage && deal.close_date >= since && deal.close_date <= todayISO())
    const older = deals.filter((deal) => deal.stage === stage && deal.close_date < since)
    expect(older.length, `the sample data has older ${name} deals`).toBeGreaterThan(0)
    expect((await cardIds(page, name)).sort()).toEqual(ids(recent).sort())
  }
})

test('dragging a card to another column changes its stage and probability, and the Deals table shows both', async ({ page, request }) => {
  const pipeline = await board(request)
  const deal = cards(pipeline, 'new').find((d) => !d.probability_by_hand)!
  const proposal = ids(cards(pipeline, 'proposal'))
  await openBoard(page)

  // Dropped between the first two cards of Proposal.
  await saved(page, () => dragCard(page, card(page, deal.id), card(page, proposal[1]!)))
  await expect.poll(() => cardIds(page, 'Proposal')).toEqual([proposal[0], deal.id, ...proposal.slice(1)])
  expect(await cardIds(page, 'New')).not.toContain(deal.id)
  const after = await getJson<Deal>(request, `/api/deals/${deal.id}`)
  expect(after).toMatchObject({ stage: 'proposal', probability: 50, probability_by_hand: false })

  await page.getByRole('navigation').getByRole('link', { name: 'Deals' }).click()
  await page.getByRole('searchbox', { name: 'Search deals' }).fill(deal.name)
  const row = rows(table(page, 'Deals')).filter({ hasText: deal.organization_name })
  await expect(row.getByRole('cell').nth(3)).toHaveText('Proposal')
  await expect(row.getByRole('cell').nth(5)).toHaveText('50%')
})

test("dropping on Won sets today's close date, and moving it back keeps that date (DEAL-3)", async ({ page, request }) => {
  const pipeline = await board(request)
  const deal = cards(pipeline, 'negotiation').find((d) => d.close_date !== todayISO())!
  const won = ids(cards(pipeline, 'won'))
  await openBoard(page)

  await saved(page, () => dragCard(page, card(page, deal.id), card(page, won[0]!)))
  await expect.poll(() => cardIds(page, 'Won')).toEqual([deal.id, ...won])
  await expect(card(page, deal.id)).toContainText(formatDate(todayISO()))
  expect(await getJson<Deal>(request, `/api/deals/${deal.id}`)).toMatchObject({ stage: 'won', probability: 100, close_date: todayISO() })

  await card(page, deal.id)
    .getByRole('button', { name: `Actions for ${deal.name}` })
    .click()
  await saved(page, () => page.getByRole('menuitem', { name: 'Proposal' }).click())
  expect(await getJson<Deal>(request, `/api/deals/${deal.id}`)).toMatchObject({
    stage: 'proposal',
    probability: 50,
    close_date: todayISO(),
  })
})

test.describe('in a window tall enough to show a whole column', () => {
  test.use({ viewport: { width: 1440, height: 1800 } })

  test('a card dropped higher, lower or last in its column, or between two cards in another, stays there after a refresh', async ({
    page,
    request,
  }) => {
    const pipeline = await board(request)
    const start = ids(cards(pipeline, 'new'))
    const qualified = ids(cards(pipeline, 'qualified'))
    expect(start.length).toBeGreaterThanOrEqual(5)
    await openBoard(page)

    // Higher: the third card onto the first.
    const [a, b, c, ...rest] = start as [number, number, number, ...number[]]
    await saved(page, () => dragCard(page, card(page, c), card(page, a)))
    let order = [c, a, b, ...rest]
    await expect.poll(() => cardIds(page, 'New')).toEqual(order)

    // Lower: the first card onto the third.
    await saved(page, () => dragCard(page, card(page, c), card(page, b)))
    order = [a, b, c, ...rest]
    await expect.poll(() => cardIds(page, 'New')).toEqual(order)

    // Last: onto the lower half of the last card.
    await saved(page, () => dragCard(page, card(page, a), card(page, order[order.length - 1]!), 'lower'))
    order = [b, c, ...rest, a]
    await expect.poll(() => cardIds(page, 'New')).toEqual(order)

    // Between the third and fourth cards of Qualified.
    await saved(page, () => dragCard(page, card(page, b), card(page, qualified[3]!)))
    order = [c, ...rest, a]
    const intoQualified = [...qualified.slice(0, 3), b, ...qualified.slice(3)]
    await expect.poll(() => cardIds(page, 'Qualified')).toEqual(intoQualified)

    await page.reload()
    await expect.poll(() => cardIds(page, 'New')).toEqual(order)
    await expect.poll(() => cardIds(page, 'Qualified')).toEqual(intoQualified)
    const again = await board(request)
    expect(ids(cards(again, 'new'))).toEqual(order)
    expect(ids(cards(again, 'qualified'))).toEqual(intoQualified)
  })

  test('the arrow keys move a card into an empty column, from either side', async ({ page, request }) => {
    // Empty Qualified: its deals go to Proposal.
    for (const deal of cards(await board(request), 'qualified')) {
      const moved = await request.post(`/api/deals/${deal.id}/move`, { data: { stage: 'proposal' } })
      expect(moved.ok()).toBe(true)
    }
    const pipeline = await board(request)
    const fromNew = cards(pipeline, 'new')[0]!
    const fromProposal = cards(pipeline, 'proposal')[0]!
    const said = dragAnnouncement(page)
    await openBoard(page)
    await expect.poll(() => cardIds(page, 'Qualified')).toEqual([])

    await pickUpAndMove(page, fromNew.id, ['ArrowRight'])
    await expect(said).toHaveText('Qualified, position 1 of 1.')
    await page.keyboard.press('Escape')

    await pickUpAndMove(page, fromProposal.id, ['ArrowLeft'])
    await expect(said).toHaveText('Qualified, position 1 of 1.')
    await saved(page, () => page.keyboard.press('Space'))
    await expect.poll(() => cardIds(page, 'Qualified')).toEqual([fromProposal.id])
    expect(await getJson<Deal>(request, `/api/deals/${fromProposal.id}`)).toMatchObject({ stage: 'qualified' })
  })
})

type PressWatch = { reached: boolean[]; done: boolean }

/** From the next time the pointer lets go until a second later, notes on every frame whether a press
 * on the deal's card would reach the card, or something drawn over it. Returns a way to read them. */
async function watchPresses(page: Page, dealId: number): Promise<() => Promise<boolean[]>> {
  await page.evaluate((id) => {
    const watch: PressWatch = { reached: [], done: false }
    Object.assign(window, { pressWatch: watch })
    document.addEventListener(
      'pointerup',
      () => {
        const end = performance.now() + 1000
        const frame = () => {
          const slot = document.querySelector(`a[data-deal="${id}"]`)?.closest('li')
          const box = slot?.getBoundingClientRect()
          if (slot && box) watch.reached.push(slot.contains(document.elementFromPoint(box.left + 40, box.top + 12)))
          if (performance.now() < end) requestAnimationFrame(frame)
          else watch.done = true
        }
        requestAnimationFrame(frame)
      },
      { once: true },
    )
  }, dealId)
  return async () => {
    await page.waitForFunction(() => (window as unknown as { pressWatch: PressWatch }).pressWatch.done)
    return page.evaluate(() => (window as unknown as { pressWatch: PressWatch }).pressWatch.reached)
  }
}

test('a dropped card can be pressed and picked up again at once, while it still glides into place', async ({ page, request }) => {
  const [a, , c] = ids(cards(await board(request), 'new')) as [number, number, number]
  await openBoard(page)
  const presses = await watchPresses(page, c)
  await saved(page, () => dragCard(page, card(page, c), card(page, a)))
  const reached = await presses()
  expect(reached.length).toBeGreaterThan(0)
  expect(reached).not.toContain(false)
})

test('Space, the arrow keys and Space move a card, Escape cancels, and a screen reader hears where it is', async ({ page, request }) => {
  const pipeline = await board(request)
  const news = cards(pipeline, 'new')
  const qualified = ids(cards(pipeline, 'qualified'))
  const deal = news[0]!
  const said = dragAnnouncement(page)
  await openBoard(page)

  await pickUpAndMove(page, deal.id, [])
  await expect(said).toHaveText(`Picked up ${deal.name}. New, position 1 of ${news.length}.`)
  await page.keyboard.press('ArrowRight')
  await expect(said).toHaveText(`Qualified, position 1 of ${qualified.length + 1}.`)
  await page.keyboard.press('ArrowDown')
  await expect(said).toHaveText(`Qualified, position 2 of ${qualified.length + 1}.`)
  await saved(page, () => page.keyboard.press('Space'))
  await expect(said).toHaveText(`Dropped ${deal.name}. Qualified, position 2 of ${qualified.length + 1}.`)
  await expect.poll(() => cardIds(page, 'Qualified')).toEqual([qualified[0], deal.id, ...qualified.slice(1)])
  await expect(cardLink(page, deal.id)).toBeFocused()
  expect(await getJson<Deal>(request, `/api/deals/${deal.id}`)).toMatchObject({ stage: 'qualified', probability: 25 })

  // Escape puts the card back where it was.
  const other = news[1]!
  const left = await cardIds(page, 'New')
  await pickUpAndMove(page, other.id, ['ArrowRight', 'ArrowRight'])
  await expect(said).toHaveText(/^Proposal, position 1 of /)
  await page.keyboard.press('Escape')
  await expect(said).toHaveText(`Cancelled. ${other.name} is back in New, position 1 of ${left.length}.`)
  expect(await cardIds(page, 'New')).toEqual(left)
  await expect(cardLink(page, other.id)).toBeFocused()

  // Moving down within a column, and Enter still opens the deal.
  await moveByKeyboard(page, other.id, ['ArrowDown', 'ArrowDown'])
  await expect.poll(() => cardIds(page, 'New')).toEqual([left[1], left[2], other.id, ...left.slice(3)])
  await expect(cardLink(page, other.id)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(`/deals/${other.id}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(other.name)
})

test('"Move to" in a card\'s menu moves it to the top of that stage', async ({ page, request }) => {
  const pipeline = await board(request)
  const deal = cards(pipeline, 'qualified')[2]!
  const negotiation = ids(cards(pipeline, 'negotiation'))
  await openBoard(page)

  await card(page, deal.id)
    .getByRole('button', { name: `Actions for ${deal.name}` })
    .click()
  const menu = page.getByRole('menu', { name: `Actions for ${deal.name}` })
  await expect(menu.getByRole('menuitem')).toHaveText([
    'Open',
    'Edit',
    'Move up',
    'Move down',
    'Move to top',
    'Move to bottom',
    'New',
    'Proposal',
    'Negotiation',
    'Won',
    'Lost',
    'Delete deal',
  ])
  await saved(page, () => menu.getByRole('menuitem', { name: 'Negotiation' }).click())
  await expect(toast(page, `Moved ${deal.name} to Negotiation`)).toBeVisible()
  await expect.poll(() => cardIds(page, 'Negotiation')).toEqual([deal.id, ...negotiation])
  await expect(cardLink(page, deal.id)).toBeFocused()
  expect(await getJson<Deal>(request, `/api/deals/${deal.id}`)).toMatchObject({ stage: 'negotiation', probability: 75 })
})

for (const [item, place] of [
  ['Move up', () => 1],
  ['Move down', () => 3],
  ['Move to top', () => 0],
  ['Move to bottom', (last: number) => last],
] as const) {
  for (const by of ['mouse', 'keyboard'] as const) {
    test(`"${item}" in a card's menu, by ${by}, keeps the focus on the card, and it stays there after a refresh`, async ({
      page,
      request,
    }) => {
      const before = cards(await board(request), 'qualified')
      const deal = before[2]!
      const to = place(before.length - 1)
      await openBoard(page)

      const menuButton = card(page, deal.id).getByRole('button', { name: `Actions for ${deal.name}` })
      const choice = page.getByRole('menuitem', { name: item, exact: true })
      if (by === 'mouse') {
        await menuButton.click()
        await saved(page, () => choice.click())
      } else {
        await cardLink(page, deal.id).focus()
        await page.keyboard.press('Tab')
        await expect(menuButton).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(page.getByRole('menuitem', { name: 'Open' })).toBeFocused()
        while (!(await choice.evaluate((element) => element === document.activeElement))) await page.keyboard.press('ArrowDown')
        await saved(page, () => page.keyboard.press('Enter'))
      }

      const expected = ids(before).filter((id) => id !== deal.id)
      expected.splice(to, 0, deal.id)
      await expect(toast(page, `Moved ${deal.name} to ${to + 1} of ${before.length} in Qualified`)).toBeVisible()
      await expect(cardLink(page, deal.id)).toBeFocused()
      expect(await cardIds(page, 'Qualified')).toEqual(expected)
      await page.reload()
      await expect.poll(() => cardIds(page, 'Qualified')).toEqual(expected)
    })
  }
}

test('the totals change before the server answers', async ({ page, request }) => {
  const pipeline = await board(request)
  const deal = cards(pipeline, 'new')[0]!
  const open = pipeline.columns.filter((column) => !['won', 'lost'].includes(column.stage)).flatMap((column) => column.deals)
  const expected = expectedRevenue(open.map((d) => [d.value, d.id === deal.id ? 50 : d.probability] as const))
  const proposal = pipeline.columns.find((column) => column.stage === 'proposal')!

  let release = () => {}
  const held = new Promise<void>((done) => (release = done))
  await page.route('**/api/deals/*/move', async (route) => {
    await held
    await route.continue()
  })
  await openBoard(page)
  await card(page, deal.id)
    .getByRole('button', { name: `Actions for ${deal.name}` })
    .click()
  await page.getByRole('menuitem', { name: 'Proposal' }).click()

  await expect(figure(page, 'Expected revenue')).toHaveText(formatMoney(expected))
  await expect(boardColumn(page, 'Proposal').locator('header')).toContainText(`${proposal.count + 1} deals`)
  await expect(boardColumn(page, 'Proposal').locator('header')).toContainText(formatMoney(proposal.value + deal.value))
  expect((await cardIds(page, 'Proposal'))[0]).toBe(deal.id)
  // The server hasn't saved the move yet.
  expect((await getJson<Deal>(request, `/api/deals/${deal.id}`)).stage).toBe('new')

  const answer = page.waitForResponse((response) => response.url().endsWith(`/api/deals/${deal.id}/move`))
  release()
  expect((await answer).status()).toBe(200)
  expect((await getJson<Deal>(request, `/api/deals/${deal.id}`)).stage).toBe('proposal')
  await expect(figure(page, 'Expected revenue')).toHaveText(formatMoney((await board(request)).totals.expected))
})

test.describe('when saving a move fails', () => {
  test.use({ allowedConsoleErrors: /status of 500/ })

  test('the card goes back where it was and a message says so', async ({ page, request }) => {
    const pipeline = await board(request)
    const news = ids(cards(pipeline, 'new'))
    const deal = cards(pipeline, 'new')[1]!
    await page.route('**/api/deals/*/move', (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ detail: 'Something went wrong.' }) }),
    )
    await openBoard(page)
    await dragCard(page, card(page, deal.id), card(page, cards(pipeline, 'qualified')[0]!.id))
    const text = `Couldn't move ${deal.name}. It's back where it was.`
    await expect(toast(page, text)).toBeVisible()
    // It reads as a problem, not a success.
    await expect(page.locator('[data-tone]', { hasText: text })).toHaveAttribute('data-tone', 'error')
    await expect.poll(() => cardIds(page, 'New')).toEqual(news)
    await expect(figure(page, 'Expected revenue')).toHaveText(formatMoney(pipeline.totals.expected))
    expect((await getJson<Deal>(request, `/api/deals/${deal.id}`)).stage).toBe('new')
  })

  for (const size of ['a computer', 'a tablet', 'a phone', 'a turned phone'] as const) {
    test(`on ${size}, only the error shows, and closing it over an open form keeps the form`, async ({ page, request }) => {
      const deal = cards(await board(request), 'new')[0]!
      await page.setViewportSize(size === 'a computer' ? { width: 1280, height: 800 } : SCREENS[size])
      await page.route('**/api/deals/*/move', (route) =>
        route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ detail: 'Something went wrong.' }) }),
      )
      await page.goto('/pipeline')
      await card(page, deal.id)
        .getByRole('button', { name: `Actions for ${deal.name}` })
        .click()
      await page.getByRole('menuitem', { name: 'Qualified' }).click()
      const error = page.locator('[data-tone]', { hasText: `Couldn't move ${deal.name}. It's back where it was.` })
      await expect(error).toBeVisible()
      await expect(page.locator('[data-tone]')).toHaveCount(1)

      await page
        .getByRole('button', { name: /^Add deal/ })
        .first()
        .click()
      const name = page.getByRole('dialog', { name: 'Add deal' }).getByLabel('Name')
      await name.fill('Harbour expansion')
      // By its place on the screen, as a hand presses it: whatever is on top there takes the press.
      const dismiss = (await error.locator('button').boundingBox())!
      await page.mouse.click(dismiss.x + dismiss.width / 2, dismiss.y + dismiss.height / 2)
      await expect(error).toHaveCount(0)
      await expect(name).toHaveValue('Harbour expansion')
    })
  }
})

test('a deal added in a column starts at that stage, at the top', async ({ page, request }) => {
  const pipeline = await board(request)
  const negotiation = ids(cards(pipeline, 'negotiation'))
  await openBoard(page)

  await page.getByRole('button', { name: 'Add deal to Negotiation' }).click()
  const add = page.getByRole('dialog', { name: 'Add deal' })
  await expect(add.getByLabel('Stage')).toHaveValue('negotiation')
  await add.getByLabel('Name').fill('Regional rollout')
  await add.getByLabel('Organization').selectOption({ label: 'Halcyon Bank' })
  await add.getByLabel('Value').fill('$36,000')
  await add.getByRole('button', { name: 'Add deal' }).click()
  await expect(toast(page, 'Deal added')).toBeVisible()

  const column = boardColumn(page, 'Negotiation')
  await expect(column.locator('a[data-deal]').first()).toHaveText('Regional rollout')
  expect((await cardIds(page, 'Negotiation')).slice(1)).toEqual(negotiation)
  await expect(column.locator('li').first()).toContainText('$36,000')
})
