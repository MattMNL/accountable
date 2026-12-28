// Accessibility (A11Y-1 to A11Y-8): axe on every page and the states that matter, and the
// focus visible on every control, in light and dark mode; the main tasks done with the keyboard
// alone, dialogs that keep the focus, and a word or an icon wherever a colour carries meaning. axe
// runs at a phone's and a tablet's size too, where the focus also never goes behind a bar.

import type { Page } from '@playwright/test'
import { getJson, type Contact, type Deal, type Organization, type Product } from './support/api'
import { expectNoAxeProblems } from './support/axe'
import { arrowDownTo, expect, openInDarkMode, openSearch, reseed, tabTo, test, toast } from './support/fixtures'
import { expectLoaded, refuseSettings } from './support/pages'
import { touchScreen } from './support/screens'

test.beforeAll(() => reseed())

async function records(request: Parameters<typeof getJson>[0]) {
  const organization = (await getJson<Organization[]>(request, '/api/organizations'))[0]!
  const contact = (await getJson<Contact[]>(request, '/api/contacts')).find((c) => c.organization_id)!
  const deal = (await getJson<Deal[]>(request, '/api/deals')).find((d) => d.main_contact_id && d.stage === 'proposal')!
  // An archived one, whose page has the pill too.
  const product = (await getJson<Product[]>(request, '/api/products')).find((p) => !p.is_active)!
  return { organization, contact, deal, product }
}

/** Every kind of page, with a heading that shows once its data has loaded. */
async function everyPage(request: Parameters<typeof getJson>[0]): Promise<[path: string, heading: string][]> {
  const { organization, contact, deal, product } = await records(request)
  return [
    ['/', 'Recent activity'],
    ['/pipeline', 'Pipeline'],
    ['/deals', 'Deals'],
    ['/contacts', 'Contacts'],
    ['/organizations', 'Organizations'],
    ['/products', 'Products'],
    [`/organizations/${organization.id}`, organization.name],
    [`/contacts/${contact.id}`, contact.name],
    [`/deals/${deal.id}`, deal.name],
    [`/products/${product.id}`, product.name],
    ['/settings', 'Document numbers'],
  ]
}

/** Each Tab stop shows a ring: an outline of 2 px or more on the control, or on the box that
 * draws it for the control, such as a pipeline card or a radio's label. */
async function focusRingShows(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const focused = document.activeElement as HTMLElement | null
    if (!focused || focused === document.body) return null
    const ringed = (el: Element | null | undefined) => {
      if (!el) return false
      const style = getComputedStyle(el)
      return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2
    }
    const candidates = [
      focused,
      focused.parentElement,
      focused.parentElement?.parentElement,
      focused.parentElement?.parentElement?.parentElement,
      focused.nextElementSibling,
    ]
    if (candidates.some(ringed)) return null
    const name = focused.getAttribute('aria-label') ?? focused.textContent?.trim().slice(0, 40) ?? ''
    return `${focused.tagName.toLowerCase()} "${name}" on ${location.pathname}`
  })
}

/** Says what has the focus when something else that stays in place, such as the tab bar, covers any
 * of it (WCAG 2.4.11 asks that it's not all covered; this is stricter). */
async function focusIsHidden(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const focused = document.activeElement as HTMLElement | null
    if (!focused || focused === document.body || focused.closest('nav')) return null
    const box = focused.getBoundingClientRect()
    if (box.height === 0) return null
    const bars = [...document.querySelectorAll<HTMLElement>('nav, [role="dialog"] form > :last-child')].filter(
      (element) => /fixed|sticky/.test(getComputedStyle(element).position) && !element.contains(focused),
    )
    // Something taller than the space that's left, such as a chart, can't be shown whole.
    const isCovered = bars.some((bar) => {
      const edge = bar.getBoundingClientRect()
      const covers = edge.width > window.innerWidth / 2 && box.bottom > edge.top + 1 && box.top < edge.bottom
      return covers && box.height < edge.top
    })
    const isOutside = box.bottom < 0 || box.top > window.innerHeight
    if (!isCovered && !isOutside) return null
    const name = focused.getAttribute('aria-label') ?? focused.textContent?.trim().slice(0, 40) ?? ''
    return `${focused.tagName.toLowerCase()} "${name}"`
  })
}

// The checks that depend on colour run in both modes (GEN-6, A11Y-2, A11Y-3).
for (const mode of ['light', 'dark'] as const) {
  test.describe(`in ${mode} mode`, () => {
    test.beforeEach(async ({ page }) => {
      if (mode === 'dark') await openInDarkMode(page)
    })

    test('axe finds no WCAG AA problems on any page', async ({ page, request }) => {
      for (const [path, heading] of await everyPage(request)) {
        await page.goto(path)
        await expect(page.getByRole('heading', { name: heading, exact: true }).first()).toBeVisible()
        await expectLoaded(page, path)
        await expectNoAxeProblems(page, path)
      }
    })

    test('axe finds no problems in the dialogs, the search, the user menu, the errors on Settings, the tables of the charts, or the board with a card menu open', async ({
      page,
      request,
    }) => {
      const { deal } = await records(request)

      await page.goto('/pipeline')
      await page.getByRole('button', { name: 'TU, signed in as Test User' }).click()
      await expect(page.getByRole('menu', { name: 'TU, signed in as Test User' })).toBeVisible()
      await expectNoAxeProblems(page, 'the user menu')
      await page.keyboard.press('Escape')

      const card = page.locator(`li:has(a[data-deal="${deal.id}"])`)
      await card.getByRole('button', { name: `Actions for ${deal.name}` }).click()
      await expect(page.getByRole('menu')).toBeVisible()
      await expectNoAxeProblems(page, 'the board with a card menu open')
      await page.keyboard.press('Escape')

      await page.getByRole('button', { name: 'Add deal', exact: true }).click()
      await expect(page.getByRole('dialog', { name: 'Add deal' })).toBeVisible()
      await expectNoAxeProblems(page, 'the Add deal form')
      await page.keyboard.press('Escape')

      await page.goto('/products')
      await page.getByRole('button', { name: 'Add product', exact: true }).click()
      await expect(page.getByRole('dialog', { name: 'Add product' })).toBeVisible()
      await expectNoAxeProblems(page, 'the Add product form')
      await page.keyboard.press('Escape')

      await page.goto(`/deals/${deal.id}`)
      await page.getByRole('button', { name: 'Delete', exact: true }).click()
      await expect(page.getByRole('alertdialog')).toBeVisible()
      await expectNoAxeProblems(page, 'the delete question')
      await page.keyboard.press('Escape')
      await expect(page.getByRole('alertdialog')).toBeHidden()

      await page.keyboard.press('Control+k')
      await page.getByRole('dialog', { name: 'Search' }).getByRole('combobox').fill('a')
      await expect(page.getByRole('dialog', { name: 'Search' }).getByRole('option').first()).toBeVisible()
      await expectNoAxeProblems(page, 'the search with results')
      await page.keyboard.press('Escape')

      await refuseSettings(page)
      await expectNoAxeProblems(page, 'Settings with its errors')

      await page.goto('/')
      // The four charts come with the dashboard's data, so wait for them: count() doesn't wait. Each
      // button becomes "Show as chart" once clicked.
      const showTable = page.getByRole('button', { name: 'Show as table' })
      await expect(showTable).toHaveCount(4)
      while ((await showTable.count()) > 0) await showTable.first().click()
      await expect(page.getByRole('table')).toHaveCount(4)
      await expectNoAxeProblems(page, 'the dashboard with its charts as tables')
    })

    test('the focus is visible on every control', async ({ page, request }) => {
      const { contact, deal, product } = await records(request)
      const missing: string[] = []
      for (const path of [
        '/',
        '/pipeline',
        '/organizations',
        '/products',
        `/contacts/${contact.id}`,
        `/deals/${deal.id}`,
        `/products/${product.id}`,
        '/settings',
      ]) {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expectLoaded(page, path)
        for (let i = 0; i < 45; i++) {
          await page.keyboard.press('Tab')
          const problem = await focusRingShows(page)
          if (problem) missing.push(problem)
        }
      }
      expect([...new Set(missing)], 'controls without a visible focus ring').toEqual([])
    })
  })
}

for (const screen of ['a phone', 'a tablet'] as const) {
  for (const mode of ['light', 'dark'] as const) {
    test.describe(`on ${screen}, in ${mode} mode`, () => {
      test.use(touchScreen(screen))
      test.beforeEach(async ({ page }) => {
        if (mode === 'dark') await openInDarkMode(page)
      })

      test('axe finds no WCAG AA problems on any page', async ({ page, request }) => {
        for (const [path, heading] of await everyPage(request)) {
          await page.goto(path)
          await expect(page.getByRole('heading', { name: heading, exact: true }).first()).toBeVisible()
          await expectLoaded(page, path)
          await expectNoAxeProblems(page, `${path} on ${screen}`)
        }
      })

      test('axe finds no problems in the menus, the forms, the errors on Settings, the delete question, the search, a full date or the tables of the charts', async ({
        page,
        request,
      }) => {
        const { deal } = await records(request)
        await page.goto('/pipeline?stage=proposal')
        await page.getByRole('button', { name: 'TU, signed in as Test User' }).tap()
        await expect(page.getByRole('menu', { name: 'TU, signed in as Test User' })).toBeVisible()
        await expectNoAxeProblems(page, `the user menu on ${screen}`)
        await page.keyboard.press('Escape')
        await page.locator(`li:has(a[data-deal="${deal.id}"])`).getByRole('button').tap()
        await expect(page.getByRole('menu', { name: `Actions for ${deal.name}` })).toBeVisible()
        await expectNoAxeProblems(page, `a card's menu on ${screen}`)
        await page.keyboard.press('Escape')

        for (const [path, open] of [
          ['/deals', 'Add deal'],
          ['/contacts', 'Add contact'],
          ['/organizations', 'Add organization'],
          ['/products', 'Add product'],
        ] as const) {
          await page.goto(path)
          await page.getByRole('button', { name: open, exact: true }).tap()
          const form = page.getByRole('dialog', { name: open })
          await form.getByRole('button', { name: open }).tap()
          // With its messages about what's missing
          await expect(form.locator('[aria-invalid="true"]').first()).toBeVisible()
          await expectNoAxeProblems(page, `the ${open} form on ${screen}`)
        }
        await refuseSettings(page)
        await expectNoAxeProblems(page, `Settings with its errors on ${screen}`)

        await page.goto(`/deals/${deal.id}`)
        await page.getByRole('button', { name: 'Delete', exact: true }).tap()
        await expect(page.getByRole('alertdialog')).toBeVisible()
        await expectNoAxeProblems(page, `the delete question on ${screen}`)
        await page.keyboard.press('Escape')
        await page
          .getByRole('button', { name: /[AP]M$/ })
          .first()
          .tap()
        await expect(page.getByRole('tooltip')).toBeVisible()
        await expectNoAxeProblems(page, `a full date on ${screen}`)

        await page.getByRole('button', { name: /^Search/ }).tap()
        const search = page.getByRole('dialog', { name: 'Search' })
        await search.getByRole('combobox').fill('a')
        await expect(search.getByRole('option').first()).toBeVisible()
        await expectNoAxeProblems(page, `the search on ${screen}`)
        await page.keyboard.press('Escape')

        await page.goto('/')
        const showTable = page.getByRole('button', { name: 'Show as table' })
        await expect(showTable).toHaveCount(4)
        while ((await showTable.count()) > 0) await showTable.first().tap()
        await expect(page.getByRole('table')).toHaveCount(4)
        await expectNoAxeProblems(page, `the charts' tables on ${screen}`)
      })
    })
  }

  test.describe(`with a keyboard on ${screen}`, () => {
    test.use(touchScreen(screen))

    test('the focus is always visible, and never behind the tab bar or the buttons of a form', async ({ page, request }) => {
      const { contact, deal, product } = await records(request)
      const problems: string[] = []
      const tabThrough = async (where: string, times: number) => {
        // Down the page, then back up part of the way.
        for (let i = 0; i < times; i++) {
          await page.keyboard.press(i < times * 0.75 ? 'Tab' : 'Shift+Tab')
          const ring = await focusRingShows(page)
          if (ring) problems.push(`no ring: ${ring}`)
          const hidden = await focusIsHidden(page)
          if (hidden) problems.push(`hidden: ${hidden} in ${where}`)
        }
      }
      for (const path of [
        '/',
        '/pipeline',
        '/organizations',
        '/products',
        `/contacts/${contact.id}`,
        `/deals/${deal.id}`,
        `/products/${product.id}`,
        '/settings',
      ]) {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expectLoaded(page, path)
        await tabThrough(path, 48)
      }
      await page.goto('/deals')
      await page.getByRole('button', { name: 'Add deal' }).tap()
      await expect(page.getByRole('dialog', { name: 'Add deal' })).toBeVisible()
      await tabThrough('the Add deal form', 14)
      expect([...new Set(problems)]).toEqual([])
    })
  })
}

test.describe('with the keyboard alone', () => {
  test.beforeEach(() => reseed())

  test('add an organization, find it with the search and log a call on it', async ({ page }) => {
    await page.goto('/organizations')
    await tabTo(page, page.getByRole('button', { name: 'Add organization' }))
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Add organization' })
    await expect(dialog.getByLabel(/^Name/)).toBeFocused()
    await page.keyboard.type('Keyboard Works Ltd')
    await page.keyboard.press('Enter')
    await expect(toast(page, 'Organization added')).toBeVisible()

    await openSearch(page)
    await page.keyboard.type('Keyboard Works')
    await expect(page.getByRole('dialog', { name: 'Search' }).getByRole('option', { name: /Keyboard Works Ltd/ })).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Keyboard Works Ltd')

    // An organization's activities are logged on its contacts and deals, so add a contact.
    await tabTo(page, page.getByRole('button', { name: 'Add contact' }))
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog', { name: 'Add contact' }).getByLabel(/^First name/)).toBeFocused()
    await page.keyboard.type('Robin')
    await page.keyboard.press('Enter')
    await expect(toast(page, 'Contact added')).toBeVisible()
    await tabTo(page, page.getByRole('link', { name: 'Robin', exact: true }))
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Robin')
    const form = page.getByRole('form', { name: 'Log activity' })
    await tabTo(page, form.getByRole('radio', { name: 'Note' }))
    await page.keyboard.press('ArrowRight')
    await expect(form.getByRole('radio', { name: 'Call' })).toBeChecked()
    await tabTo(page, form.getByLabel('Description'))
    await page.keyboard.type('Called Robin about the trial')
    await page.keyboard.press('Control+Enter')
    await expect(page.getByRole('list', { name: 'Timeline entries' }).locator(':scope > li').first()).toContainText(
      'Called Robin about the trial',
    )
  })

  test("move a deal with its card's menu, and mark a follow-up done on the dashboard", async ({ page, request }) => {
    const deal = (await getJson<Deal[]>(request, '/api/deals')).find((d) => d.stage === 'new')!
    await page.goto('/pipeline')
    const card = page.locator(`li:has(a[data-deal="${deal.id}"])`)
    await card.locator('a[data-deal]').focus()
    await page.keyboard.press('Tab')
    await expect(card.getByRole('button', { name: `Actions for ${deal.name}` })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('menuitem', { name: 'Open' })).toBeFocused()
    await arrowDownTo(page, page.getByRole('menuitem', { name: 'Qualified' }))
    await page.keyboard.press('Enter')
    await expect(toast(page, `Moved ${deal.name} to Qualified`)).toBeVisible()
    await expect(page.locator(`[data-stage="qualified"] a[data-deal="${deal.id}"]`)).toBeFocused()

    await page.goto('/')
    const first = page.getByRole('region', { name: 'Follow-ups' }).getByRole('listitem').first()
    await tabTo(page, first.getByRole('button', { name: 'Mark done' }))
    await page.keyboard.press('Enter')
    await expect(first.getByRole('button', { name: 'Undo' })).toBeFocused()
    await page.keyboard.press('Space')
    await expect(first.getByRole('button', { name: 'Mark done' })).toBeFocused()
  })
})

test('dialogs keep the focus, close with Escape and give the focus back', async ({ page, request }) => {
  const { deal } = await records(request)
  await page.goto('/organizations')
  const add = page.getByRole('button', { name: 'Add organization' })
  await add.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Add organization' })
  await expect(dialog).toBeVisible()
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate((el) => el.contains(document.activeElement)), 'the focus stays in the dialog').toBe(true)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(add).toBeFocused()

  await page.goto(`/deals/${deal.id}`)
  const remove = page.getByRole('button', { name: 'Delete', exact: true })
  await remove.focus()
  await page.keyboard.press('Enter')
  const question = page.getByRole('alertdialog')
  await expect(question.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(question).toBeHidden()
  await expect(remove).toBeFocused()

  const search = page.getByRole('button', { name: /^Search organizations, contacts, deals and products/ })
  await search.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(search).toBeFocused()
})

test('late, overdue, stage and status always have a word or an icon, never colour alone', async ({ page, request }) => {
  const deals = await getJson<Deal[]>(request, '/api/deals')
  const late = deals.find((d) => d.is_late)!

  await page.goto('/pipeline')
  const lateBadge = page.locator(`li:has(a[data-deal="${late.id}"])`).getByText('Late', { exact: true })
  await expect(lateBadge).toBeVisible()
  await expect(lateBadge.locator('svg')).toHaveCount(1)
  for (const name of ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']) {
    await expect(page.getByRole('region', { name, exact: true }).getByRole('heading', { name, exact: true })).toBeVisible()
  }

  await page.goto('/')
  const overdue = page.getByRole('region', { name: 'Follow-ups' }).getByText('Overdue', { exact: true }).first()
  await expect(overdue).toBeVisible()
  await expect(overdue.locator('svg')).toHaveCount(1)

  await page.goto('/deals')
  const stageCells = page.locator('tbody tr td:nth-child(4)')
  await expect(stageCells.first()).toHaveText(/^(New|Qualified|Proposal|Negotiation|Won|Lost)$/)

  await page.goto('/contacts')
  const statusCells = page
    .locator('tbody tr')
    .first()
    .getByText(/^(Lead|Qualified|Customer)$/)
  await expect(statusCells).toBeVisible()

  // A follow-up's date block is shown in colour, so its due date is also said in words.
  await page.goto('/')
  for (const item of await page.getByRole('region', { name: 'Follow-ups' }).getByRole('listitem').all()) {
    await expect(item.getByText(/^Due [A-Z][a-z]{2} \d{1,2}/)).toHaveCount(1)
  }
})
