// The dashboard (ACT-3, DASH-1 to DASH-8). Its figures are worked out here again from
// the records themselves, as the API lists them.

import type { APIRequestContext, Page } from '@playwright/test'
import { addDaysISO, formatDate, todayISO } from '../frontend/src/lib/dates'
import { formatMoney } from '../frontend/src/lib/format'
import { getJson, type Contact, type Deal, type Entry, type Organization, type TimelinePage } from './support/api'
import { count, expect, reseed, test } from './support/fixtures'

test.beforeEach(() => reseed())

const OPEN = ['new', 'qualified', 'proposal', 'negotiation']
const FUNNEL = ['new', 'qualified', 'proposal', 'negotiation', 'won']
const NAMES: Record<string, string> = { new: 'New', qualified: 'Qualified', proposal: 'Proposal', negotiation: 'Negotiation', won: 'Won' }

/** "2026-12" for the month `back` months before today's. */
function monthOf(today: string, back: number): string {
  const index = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1 - back
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}

const expected = (deals: Deal[]) => Math.floor((deals.reduce((sum, d) => sum + d.value * d.probability, 0) + 50) / 100)
const sum = (deals: Deal[]) => deals.reduce((total, d) => total + d.value, 0)

/** Every timeline entry: each organization's timeline holds its contacts' and deals', and
 * contacts without an organization have their own. */
async function allEntries(request: APIRequestContext): Promise<Entry[]> {
  const organizations = await getJson<Organization[]>(request, '/api/organizations')
  const contacts = await getJson<Contact[]>(request, '/api/contacts')
  const sources = [
    ...organizations.map((o) => `/api/organizations/${o.id}`),
    ...contacts.filter((c) => !c.organization_id).map((c) => `/api/contacts/${c.id}`),
  ]
  const entries = new Map<string, Entry>()
  for (const source of sources) {
    let before: string | null = null
    do {
      const page: TimelinePage = await getJson<TimelinePage>(
        request,
        `${source}/timeline?limit=200${before ? `&before=${encodeURIComponent(before)}` : ''}`,
      )
      for (const entry of page.entries) entries.set(entry.key, entry)
      before = page.next_before
    } while (before)
  }
  return [...entries.values()]
}

/** Follow-ups not done that are overdue or due in the next 7 days, soonest first. */
function followUpsOf(entries: Entry[], today: string): Entry[] {
  const last = addDaysISO(today, 7)
  return entries
    .filter((e) => e.kind === 'activity' && e.follow_up_on && !e.done && e.follow_up_on <= last)
    .sort((a, b) => a.follow_up_on!.localeCompare(b.follow_up_on!) || a.occurred_at.localeCompare(b.occurred_at) || a.id - b.id)
}

function hero(page: Page) {
  return page.getByRole('region', { name: 'Key figures and revenue won' })
}

/** One of the hero's four figures: its value and the line under it. */
function figure(page: Page, label: string) {
  const box = hero(page)
    .locator('dl > div')
    .filter({ has: page.locator('dt', { hasText: label }) })
  return { value: box.locator('dd').first(), foot: box.locator('dd').nth(1) }
}

function followUpList(page: Page) {
  return page.getByRole('region', { name: 'Follow-ups' }).getByRole('listitem')
}

function followUpRow(page: Page, description: string) {
  return followUpList(page).filter({ hasText: description })
}

async function openDashboard(page: Page) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'Recent activity' })).toBeVisible()
}

async function logFollowUp(page: Page, path: string, description: string, due: string) {
  await page.goto(path)
  const form = page.getByRole('form', { name: 'Log activity' })
  await form.getByRole('radio', { name: 'Call' }).check()
  await form.getByLabel('Description').fill(description)
  await form.getByLabel('Follow up on').fill(due)
  await form.getByLabel('Description').press('Control+Enter')
  await expect(page.getByRole('list', { name: 'Timeline entries' }).locator(':scope > li').first()).toContainText(description)
}

test('every figure matches the records it comes from, and both charts cover 12 months', async ({ page, request }) => {
  const today = todayISO()
  const deals = await getJson<Deal[]>(request, '/api/deals')
  const entries = await allEntries(request)
  const open = deals.filter((d) => OPEN.includes(d.stage))
  const wonIn = (month: string) => deals.filter((d) => d.stage === 'won' && d.close_date.startsWith(month))
  const thisMonth = wonIn(monthOf(today, 0))
  const followUps = followUpsOf(entries, today)
  const overdue = followUps.filter((f) => f.follow_up_on! < today).length

  await page.goto('/')
  await expect(figure(page, 'Open pipeline').value).toHaveText(formatMoney(sum(open)))
  await expect(figure(page, 'Open pipeline').foot).toHaveText(count(open.length, 'open deal'))
  await expect(figure(page, 'Expected revenue').value).toHaveText(formatMoney(expected(open)))
  await expect(figure(page, 'Won this month').value).toHaveText(formatMoney(sum(thisMonth)))
  await expect(figure(page, 'Won this month').foot).toContainText(count(thisMonth.length, 'deal'))
  await expect(figure(page, 'Follow-ups').value).toContainText(String(overdue))
  await expect(figure(page, 'Follow-ups').foot).toHaveText(`${followUps.length - overdue} due in the next 7 days`)

  // Both charts, as tables: this month and the 11 before it.
  const months = Array.from({ length: 12 }, (_, i) => monthOf(today, 11 - i))
  const yearWon = months.flatMap(wonIn)
  await expect(hero(page).getByText(formatMoney(sum(yearWon)), { exact: true })).toBeVisible()
  await hero(page).getByRole('button', { name: 'Show as table' }).click()
  const revenue = page.getByRole('table', { name: 'Revenue won per month' }).locator('tbody tr')
  await expect(revenue).toHaveCount(12)
  for (const [i, month] of months.entries()) {
    await expect(revenue.nth(i).locator('td').nth(1)).toHaveText(formatMoney(sum(wonIn(month))))
    await expect(revenue.nth(i).locator('td').nth(2)).toHaveText(String(wonIn(month).length))
  }
  const dealsWon = page.getByRole('region', { name: 'Deals won, last 12 months' })
  await expect(dealsWon).toContainText(count(yearWon.length, 'deal'))
  await dealsWon.getByRole('button', { name: 'Show as table' }).click()
  const counts = page.getByRole('table', { name: 'Deals won per month' }).locator('tbody tr')
  await expect(counts).toHaveCount(12)
  for (const [i, month] of months.entries()) await expect(counts.nth(i).locator('td').nth(1)).toHaveText(String(wonIn(month).length))

  // The open pipeline by stage, and the late deals under it.
  const stages = page.getByRole('region', { name: 'Open pipeline by stage' })
  await stages.getByRole('button', { name: 'Show as table' }).click()
  const stageRows = page.getByRole('table', { name: 'Open pipeline by stage' }).locator('tbody tr')
  for (const [i, stage] of OPEN.entries()) {
    const inStage = open.filter((d) => d.stage === stage)
    await expect(stageRows.nth(i)).toHaveText(
      [NAMES[stage], String(inStage.length), formatMoney(sum(inStage)), formatMoney(expected(inStage))].join(''),
    )
  }
  const late = open.filter((d) => d.close_date < today).length
  await expect(stages).toContainText(`${count(late, 'deal')} past their close date`)

  // The funnel counts the deals added since the start of the month 11 months ago, at each stage
  // up to the furthest they reached.
  const windowStart = new Date(`${months[0]}-01T00:00:00`)
  const added = deals.filter((d) => new Date(d.created_at) >= windowStart)
  const funnel = page.getByRole('region', { name: 'Funnel, deals added in the last 12 months' })
  await funnel.getByRole('button', { name: 'Show as table' }).click()
  const steps = page.getByRole('table', { name: 'Funnel, deals added in the last 12 months' }).locator('tbody tr')
  for (const i of FUNNEL.keys()) {
    const reached = added.filter((d) => FUNNEL.indexOf(d.furthest_stage) >= i)
    await expect(steps.nth(i).locator('td').nth(1)).toHaveText(String(reached.length))
    await expect(steps.nth(i).locator('td').nth(2)).toHaveText(formatMoney(sum(reached)))
  }

  // Recent activity: the 10 newest entries by when they were recorded, with links to their records.
  const newest = [...entries].sort((a, b) => b.recorded_at.localeCompare(a.recorded_at)).slice(0, 10)
  const recent = page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem')
  await expect(recent).toHaveCount(10)
  const shown = await recent.getByRole('link').allTextContents()
  expect(shown.sort()).toEqual(newest.map((e) => e.record.name).sort())
})

test('follow-ups are soonest first, with overdue ones marked', async ({ page, request }) => {
  const today = todayISO()
  const followUps = followUpsOf(await allEntries(request), today)
  expect(
    followUps.some((f) => f.follow_up_on! < today),
    'the sample data has overdue follow-ups',
  ).toBe(true)

  await page.goto('/')
  const rows = followUpList(page)
  await expect(rows).toHaveCount(followUps.length)
  for (const [i, f] of followUps.entries()) {
    const row = rows.nth(i)
    await expect(row).toContainText(f.description!)
    await expect(row).toContainText(`Due ${formatDate(f.follow_up_on!)}`)
    await expect(row.getByText('Overdue', { exact: true })).toHaveCount(f.follow_up_on! < today ? 1 : 0)
    await expect(row.getByText('Today', { exact: true })).toHaveCount(f.follow_up_on === today ? 1 : 0)
    await expect(row.getByRole('link', { name: f.record.name })).toHaveAttribute('href', `/${f.record.kind}s/${f.record.id}`)
  }
})

test('marking a deal won and adding a follow-up change the figures', async ({ page, request }) => {
  const deals = await getJson<Deal[]>(request, '/api/deals')
  const open = deals.filter((d) => OPEN.includes(d.stage))
  const deal = open.find((d) => d.stage === 'negotiation')!
  const today = todayISO()
  const thisMonth = deals.filter((d) => d.stage === 'won' && d.close_date.startsWith(today.slice(0, 7)))

  await page.goto('/')
  const due = Number((await figure(page, 'Follow-ups').foot.textContent())!.split(' ')[0])

  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('radiogroup', { name: 'Stage' }).getByRole('radio', { name: 'Won' }).click()
  await expect(page.getByRole('radiogroup', { name: 'Stage' }).getByRole('radio', { name: 'Won' })).toBeChecked()
  await openDashboard(page)
  await expect(figure(page, 'Won this month').value).toHaveText(formatMoney(sum(thisMonth) + deal.value))
  await expect(figure(page, 'Won this month').foot).toContainText(count(thisMonth.length + 1, 'deal'))
  await expect(figure(page, 'Open pipeline').value).toHaveText(formatMoney(sum(open) - deal.value))
  await expect(figure(page, 'Open pipeline').foot).toHaveText(count(open.length - 1, 'open deal'))

  const contact = (await getJson<Contact[]>(request, '/api/contacts'))[0]!
  await logFollowUp(page, `/contacts/${contact.id}`, 'Call to agree the rollout plan', addDaysISO(today, 2))
  await openDashboard(page)
  await expect(figure(page, 'Follow-ups').foot).toHaveText(`${due + 1} due in the next 7 days`)
  await expect(followUpRow(page, 'Call to agree the rollout plan')).toBeVisible()
})

test('a new follow-up shows until it is marked done, Undo brings it back, and one marked done on a timeline leaves the dashboard', async ({
  page,
  request,
}) => {
  const deal = (await getJson<Deal[]>(request, '/api/deals')).find((d) => d.stage === 'proposal')!
  const soon = addDaysISO(todayISO(), 1)
  await logFollowUp(page, `/deals/${deal.id}`, 'Send the signed proposal back', soon)
  await logFollowUp(page, `/deals/${deal.id}`, 'Confirm the kick-off date', soon)
  await openDashboard(page)
  const due = () => figure(page, 'Follow-ups').foot
  const before = Number((await due().textContent())!.split(' ')[0])

  // Marked done: struck through with Undo, and the figures change at once. It's gone next time.
  const signed = followUpRow(page, 'Send the signed proposal back')
  await signed.getByRole('button', { name: 'Mark done' }).click()
  await expect(signed.getByRole('button', { name: 'Undo' })).toBeVisible()
  await expect(signed.getByText('Done', { exact: true })).toBeVisible()
  await expect(signed.getByText('Send the signed proposal back')).toHaveCSS('text-decoration-line', 'line-through')
  await expect(due()).toHaveText(`${before - 1} due in the next 7 days`)
  await page.waitForTimeout(500)
  await expect(signed).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Recent activity' })).toBeVisible()
  await expect(followUpRow(page, 'Send the signed proposal back')).toHaveCount(0)
  await expect(due()).toHaveText(`${before - 1} due in the next 7 days`)

  // Undo brings it back, and it stays.
  const kickOff = followUpRow(page, 'Confirm the kick-off date')
  await kickOff.getByRole('button', { name: 'Mark done' }).click()
  await kickOff.getByRole('button', { name: 'Undo' }).click()
  await expect(kickOff.getByRole('button', { name: 'Mark done' })).toBeVisible()
  await expect(due()).toHaveText(`${before - 1} due in the next 7 days`)
  await page.reload()
  await expect(followUpRow(page, 'Confirm the kick-off date')).toBeVisible()

  // Marked done on the deal's timeline, it leaves the dashboard.
  await page.goto(`/deals/${deal.id}`)
  const entry = page.getByRole('list', { name: 'Timeline entries' }).locator(':scope > li').filter({ hasText: 'Confirm the kick-off date' })
  await entry.getByRole('checkbox', { name: 'Done' }).click()
  await expect(entry.getByRole('checkbox', { name: 'Done' })).toBeChecked()
  await openDashboard(page)
  await expect(followUpRow(page, 'Confirm the kick-off date')).toHaveCount(0)
  await expect(due()).toHaveText(`${before - 2} due in the next 7 days`)
})

test('each chart can be shown as a table, and back', async ({ page }) => {
  await page.goto('/')
  const charts = [
    { panel: hero(page), table: 'Revenue won per month', rows: 12 },
    { panel: page.getByRole('region', { name: 'Open pipeline by stage' }), table: 'Open pipeline by stage', rows: 4 },
    { panel: page.getByRole('region', { name: 'Deals won, last 12 months' }), table: 'Deals won per month', rows: 12 },
    {
      panel: page.getByRole('region', { name: 'Funnel, deals added in the last 12 months' }),
      table: 'Funnel, deals added in the last 12 months',
      rows: 5,
    },
  ]
  await expect(page.getByRole('button', { name: 'Show as table' })).toHaveCount(charts.length)
  for (const chart of charts) {
    await chart.panel.getByRole('button', { name: 'Show as table' }).click()
    await expect(page.getByRole('table', { name: chart.table }).locator('tbody tr')).toHaveCount(chart.rows)
    await chart.panel.getByRole('button', { name: 'Show as chart' }).click()
    await expect(page.getByRole('table', { name: chart.table })).toHaveCount(0)
    await expect(chart.panel.getByRole('button', { name: 'Show as table' })).toBeFocused()
  }
})

/** The charts' own file (Decision 45), as the dev server names it. */
const CHARTS_FILE = '**/dashboard/drawnCharts.ts*'
const drawings = (page: Page) => page.getByRole('application', { name: /won per month$/ })

test('the charts’ file is asked for beside the figures, not after them (PERF-4)', async ({ page }) => {
  let send = () => {}
  const held = new Promise<void>((resolve) => (send = resolve))
  await page.route('**/api/dashboard', async (route) => {
    await held
    await route.continue()
  })
  const charts = page.waitForResponse(CHARTS_FILE)
  await page.goto('/')
  expect((await charts).ok()).toBe(true)
  await expect(hero(page)).toHaveCount(0)
  send()
  await expect(drawings(page)).toHaveCount(2)
})

test('nothing on the dashboard moves when its charts appear', async ({ page }) => {
  let send = () => {}
  const held = new Promise<void>((resolve) => (send = resolve))
  await page.route(CHARTS_FILE, async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/')
  await expect(page.getByRole('status', { name: 'Loading the chart' })).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Show as table' })).toHaveCount(4)
  await expect(drawings(page)).toHaveCount(0)
  await page.evaluate(() => document.fonts.ready)
  const places = () =>
    page.locator('main').evaluate((main) =>
      [...main.querySelectorAll('section, section h2, section button')].map((element) => {
        const { x, y, width, height } = element.getBoundingClientRect()
        return [element.textContent?.slice(0, 20), x, y, width, element.tagName === 'SECTION' ? height : 0]
      }),
    )
  const before = await places()
  expect(before.length).toBeGreaterThan(10)
  send()
  await expect(drawings(page)).toHaveCount(2)
  await expect(drawings(page).first().locator('.recharts-line-curve')).toBeVisible()
  expect(await places()).toEqual(before)
})

test.describe('without the charts’ file, as in a tab left open since before a release', () => {
  // The browser reports the file, and React the chart that needed it.
  test.use({ allowedConsoleErrors: /ERR_FAILED|dynamically imported module/ })

  test('the rest of the dashboard shows, and the charts as tables', async ({ page }) => {
    await page.route(CHARTS_FILE, (route) => route.abort())
    await page.goto('/')
    const won = page.getByRole('region', { name: 'Deals won, last 12 months' })
    const problem = "Couldn't load the chart. Refresh this page, or show it as a table."
    for (const panel of [hero(page), won]) await expect(panel.getByText(problem)).toBeVisible()
    await expect(hero(page).locator('dl dd').first()).toHaveText(/^\$[1-9]/)
    await expect(page.getByRole('region', { name: 'Follow-ups' }).getByRole('listitem').first()).toBeVisible()
    await expect(page.getByRole('region', { name: 'Funnel, deals added in the last 12 months' })).toBeVisible()
    for (const panel of [hero(page), won]) {
      await panel.getByRole('button', { name: 'Show as table' }).click()
      await expect(panel.getByRole('table').locator('tbody tr')).toHaveCount(12)
    }
  })
})
