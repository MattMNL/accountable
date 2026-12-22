// Layout (GEN-3): at 1280 px wide nothing scrolls sideways except the pipeline board, the user
// menu sits at the top bar's right (NAV-4), and
// screenshots of the dashboard and the pipeline go with the report, to compare with Mockup C's.

import type { Page } from '@playwright/test'
import { getJson, type Contact, type Deal, type Organization } from './support/api'
import { expect, test } from './support/fixtures'

/** Whatever scrolls sideways: the page itself, or any box inside it. The board, the box that
 * holds the pipeline's columns, is meant to. */
function sidewaysScrollers(page: Page) {
  return page.evaluate(() => {
    const found: string[] = []
    const root = document.scrollingElement!
    if (root.scrollWidth > root.clientWidth + 1) found.push(`the page (${root.scrollWidth} px in ${root.clientWidth} px)`)
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      const { overflowX } = getComputedStyle(el)
      if (overflowX !== 'auto' && overflowX !== 'scroll') continue
      if (el.scrollWidth <= el.clientWidth + 1) continue
      if (el.querySelector(':scope > section[data-stage]')) continue
      found.push(`${el.tagName.toLowerCase()}.${el.className} (${el.scrollWidth} px in ${el.clientWidth} px)`)
    }
    return found
  })
}

/** The table headings whose words or sort icon reach outside their cell's padding, on either side. */
function crampedHeadings(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('main th:has(button)')]
      .filter((cell) => {
        const range = document.createRange()
        range.selectNodeContents(cell.querySelector('button')!)
        const content = range.getBoundingClientRect()
        const box = cell.getBoundingClientRect()
        const { paddingLeft, paddingRight } = getComputedStyle(cell)
        return content.left < box.left + parseFloat(paddingLeft) - 1 || content.right > box.right - parseFloat(paddingRight) + 1
      })
      .map((cell) => cell.innerText),
  )
}

/** The text in the page's tables, follow-ups and recent activity that's cut off, sideways or
 * after its last line. */
function cutOffText(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('main :is(td, td > div, li p)')]
      .filter((el) => !el.closest('[aria-hidden="true"]') && getComputedStyle(el).display !== 'inline')
      .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
      .map((el) => el.innerText),
  )
}

test.describe('at 1280 px wide', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('nothing scrolls sideways except the board', async ({ page, request }) => {
    const organization = (await getJson<Organization[]>(request, '/api/organizations'))[0]!
    const contact = (await getJson<Contact[]>(request, '/api/contacts')).find((c) => c.organization_id)!
    const deal = (await getJson<Deal[]>(request, '/api/deals')).find((d) => d.main_contact_id)!
    const pages: [string, string][] = [
      ['/', 'Dashboard'],
      ['/pipeline', 'Pipeline'],
      ['/deals', 'Deals'],
      ['/contacts', 'Contacts'],
      ['/organizations', 'Organizations'],
      [`/organizations/${organization.id}`, organization.name],
      [`/contacts/${contact.id}`, contact.name],
      [`/deals/${deal.id}`, deal.name],
    ]
    for (const [path, heading] of pages) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
      await expect(page.getByRole('status', { name: /^Loading/ })).toHaveCount(0)
      expect(await sidewaysScrollers(page), `sideways scrolling on ${path}`).toEqual([])
    }

    // The board does scroll sideways at this width, with all six columns in it.
    await page.goto('/pipeline')
    const board = page.locator(':has(> section[data-stage])')
    await expect(board.locator(':scope > section[data-stage]')).toHaveCount(6)
    expect(await board.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
  })

  test("the sample data's names and details can be read in full in the tables and on the dashboard", async ({ page }) => {
    // Tall enough for the tables to draw every row.
    await page.setViewportSize({ width: 1280, height: 4200 })
    for (const path of ['/deals', '/contacts', '/organizations']) {
      await page.goto(path)
      await expect(page.locator('tbody a').first()).toBeVisible()
      expect(await cutOffText(page), `text cut off on ${path}`).toEqual([])
      expect(await crampedHeadings(page), `headings without room on ${path}`).toEqual([])
      const heights = await page.locator('tbody tr').evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height))
      expect(new Set(heights), `row heights on ${path}`).toEqual(new Set([44]))
    }
    await page.goto('/')
    await expect(page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem').first()).toBeVisible()
    await expect(page.locator('[data-follow-up]').first()).toBeVisible()
    expect(await cutOffText(page), 'text cut off on the dashboard').toEqual([])
  })

  test("a deal of millions, late since last year, still fits the Deals table's row", async ({ page, request }) => {
    const { id: organization } = (await getJson<Organization[]>(request, '/api/organizations'))[0]!
    const data = { name: 'Fleet renewal', organization_id: organization, value: 25_000_000, close_date: '2024-12-20' }
    const made = await request.post('/api/deals', { data })
    expect(made.ok()).toBe(true)
    const { id } = (await made.json()) as Deal
    try {
      await page.goto('/deals')
      await page.getByRole('searchbox', { name: 'Search deals' }).fill('Fleet renewal')
      const row = page.getByRole('row', { name: /Fleet renewal/ })
      await expect(row).toContainText('$25,000,000')
      await expect(row).toContainText('Late')
      expect(await cutOffText(page)).toEqual([])
      expect((await row.boundingBox())!.height).toBe(44)
    } finally {
      await request.delete(`/api/deals/${id}`)
    }
  })

  test('a name too long for two lines shows in full in a tooltip when its link has the focus', async ({ page, request }) => {
    const name = 'Northern European Industrial Refrigeration and Cold Storage Holdings, Rotterdam Regional Procurement Office'
    const made = await request.post('/api/organizations', { data: { name } })
    expect(made.ok()).toBe(true)
    const { id } = (await made.json()) as Organization
    try {
      await page.goto('/organizations')
      await page.getByRole('searchbox', { name: 'Search organizations' }).fill('Refrigeration')
      await page.getByRole('link', { name }).focus()
      await expect(page.getByRole('tooltip')).toHaveText(name)
    } finally {
      await request.delete(`/api/organizations/${id}`)
    }
  })

  test("the user menu sits at the top bar's right, lined up with the page, and opens inside the window", async ({ page }) => {
    await page.goto('/contacts')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contacts')
    const button = page.getByRole('banner').getByRole('button', { name: 'TU, signed in as Test User' })
    const buttonBox = (await button.boundingBox())!
    const mainBox = (await page.getByRole('main').boundingBox())!
    expect(Math.abs(buttonBox.x + buttonBox.width - (mainBox.x + mainBox.width))).toBeLessThanOrEqual(1)

    await button.click()
    const menuBox = (await page.getByRole('menu', { name: 'TU, signed in as Test User' }).boundingBox())!
    expect(menuBox.x).toBeGreaterThanOrEqual(0)
    expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(1280)
    expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(800)
    expect(await sidewaysScrollers(page)).toEqual([])
  })
})

test('screenshots of the dashboard and the pipeline, to compare with Mockup C', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem').first()).toBeVisible()
  await expect(page.locator('[role="application"] .recharts-bar-rectangle').first()).toBeVisible()
  await test.info().attach('dashboard', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' })

  await page.goto('/pipeline')
  await expect(page.locator('[data-stage="lost"] a[data-deal]').first()).toBeVisible()
  await test.info().attach('pipeline', { body: await page.screenshot(), contentType: 'image/png' })
})
