// Layout (GEN-3): at 1280 px wide nothing scrolls sideways except the pipeline board, and the user
// menu sits at the top bar's right (NAV-4). On phones and tablets, upright and turned, the same holds
// on every page, but for the tab bar at 320 px, all the text can be read, and nothing ends under the tab bar. Screenshots of the
// dashboard and the pipeline go with the report, to compare with Mockup C's.

import { getJson, type Deal, type Organization } from './support/api'
import { expect, openInDarkMode, test } from './support/fixtures'
import {
  crampedHeadings,
  crampedStages,
  cutOffText,
  sidewaysScrollers,
  spillingButtons,
  splitPhoneNumbers,
  underTheTabBar,
  unreadableText,
} from './support/layout'
import { everyPage, openPage } from './support/pages'
import { PHONES, SCREENS, TABLETS, touchScreen } from './support/screens'

for (const name of [...PHONES, ...TABLETS]) {
  const { width, height } = SCREENS[name]
  test.describe(`on ${name}, ${width} × ${height}`, () => {
    test.use(touchScreen(name))
    const isPhone = (PHONES as readonly string[]).includes(name)
    // Six names don't fit at 320 px (NAV-1).
    const tabBarMay = name === 'a small phone'

    test('every page fits: nothing scrolls sideways but the board, all the text can be read, and nothing is under the tab bar', async ({
      page,
      request,
    }) => {
      for (const [path, heading] of await everyPage(request)) {
        await openPage(page, path, heading)
        expect(await sidewaysScrollers(page, { tabBarMay }), `sideways scrolling on ${path}`).toEqual([])
        expect(await unreadableText(page), `text that can't be read on ${path}`).toEqual([])
        expect(await spillingButtons(page), `words outside their button on ${path}`).toEqual([])
        expect(await crampedStages(page), `stages wider than their column on ${path}`).toEqual([])
        if (isPhone) await expect.poll(() => underTheTabBar(page), { message: `under the tab bar on ${path}` }).toEqual([])
      }

      // The board scrolls sideways on a tablet, and a phone has one stage across its width.
      await openPage(page, '/pipeline', 'Pipeline')
      await expect(page.locator('section[data-stage]')).toHaveCount(isPhone ? 1 : 6)
      if (!isPhone) {
        const board = page.locator(':has(> section[data-stage])')
        expect(await board.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
      }
    })

    test('the forms and the delete question fit, with their buttons in view', async ({ page, request }) => {
      const deal = (await getJson<Deal[]>(request, '/api/deals'))[0]!
      for (const [path, open, dialog, save] of [
        ['/deals', 'Add deal', 'Add deal', 'Add deal'],
        ['/contacts', 'Add contact', 'Add contact', 'Add contact'],
        ['/organizations', 'Add organization', 'Add organization', 'Add organization'],
        ['/products', 'Add product', 'Add product', 'Add product'],
        [`/deals/${deal.id}`, 'Delete', `Delete ${deal.name}?`, 'Delete deal'],
      ] as const) {
        await page.goto(path)
        await page.getByRole('button', { name: open, exact: true }).tap()
        const box = page.getByRole(open === 'Delete' ? 'alertdialog' : 'dialog', { name: dialog })
        await expect(box.getByRole('button', { name: save })).toBeVisible()
        expect(await sidewaysScrollers(page, { tabBarMay }), `sideways scrolling in "${dialog}"`).toEqual([])
        expect(await unreadableText(page), `text that can't be read in "${dialog}"`).toEqual([])
        if (isPhone) {
          await expect(box.getByRole('button', { name: save })).toBeInViewport({ ratio: 1 })
          if (open !== 'Delete') await expect.poll(async () => (await box.boundingBox())!).toEqual({ x: 0, y: 0, width, height })
        }
      }
    })
  })
}

test.describe('at 1280 px wide', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('nothing scrolls sideways except the board', async ({ page, request }) => {
    for (const [path, heading] of await everyPage(request)) {
      await openPage(page, path, heading)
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
    for (const path of ['/deals', '/contacts', '/organizations', '/products', '/products?filter=archived']) {
      await page.goto(path)
      await expect(page.locator('tbody a').first()).toBeVisible()
      expect(await cutOffText(page), `text cut off on ${path}`).toEqual([])
      expect(await crampedHeadings(page), `headings without room on ${path}`).toEqual([])
      expect(await splitPhoneNumbers(page), `phone numbers on two lines on ${path}`).toEqual([])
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

for (const name of ['a phone', 'a tablet'] as const) {
  test.describe(`on ${name}`, () => {
    test.use(touchScreen(name))
    for (const mode of ['light', 'dark'] as const) {
      test(`screenshots of the dashboard and the pipeline in ${mode} mode`, async ({ page }) => {
        if (mode === 'dark') await openInDarkMode(page)
        for (const [path, heading, drawn] of [
          ['/', 'Dashboard', '[role="application"] .recharts-bar-rectangle'],
          ['/pipeline', 'Pipeline', '[data-stage] a[data-deal]'],
        ] as const) {
          await openPage(page, path, heading)
          await expect(page.locator(drawn).first()).toBeVisible()
          await test
            .info()
            .attach(`${heading.toLowerCase()} on ${name}, ${mode}`, { body: await page.screenshot(), contentType: 'image/png' })
        }
      })
    }
  })
}
