// Accessibility (SC8, A11Y-1 to A11Y-6): axe on every page and the states that matter, and the
// focus visible on every control, in light and dark mode; the main tasks done with the keyboard
// alone, dialogs that keep the focus, and a word or an icon wherever a colour carries meaning.

import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { getJson, type Contact, type Deal, type Organization } from './support/api'
import { expect, openInDarkMode, reseed, test, toast } from './support/fixtures'

test.beforeAll(() => reseed())

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/**
 * Waits for the animations that end, such as a dialog fading in, so that axe measures the page
 * as people read it: partway through the fade the text is still see-through, and its contrast
 * lower. Endless ones, such as a skeleton's pulse, are left running.
 */
async function animationsDone(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  )
}

async function expectNoAxeProblems(page: Page, where: string) {
  await animationsDone(page)
  const results = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze()
  const problems = results.violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(' '))
        .join('\n    ')}`,
  )
  expect(problems, `axe found problems on ${where}`).toEqual([])
}

async function records(request: Parameters<typeof getJson>[0]) {
  const organization = (await getJson<Organization[]>(request, '/api/organizations'))[0]!
  const contact = (await getJson<Contact[]>(request, '/api/contacts')).find((c) => c.organization_id)!
  const deal = (await getJson<Deal[]>(request, '/api/deals')).find((d) => d.main_contact_id && d.stage === 'proposal')!
  return { organization, contact, deal }
}

/** Presses Tab until `target` has the focus, as someone with only a keyboard would. */
async function tabTo(page: Page, target: Locator, most = 80) {
  for (let i = 0; i < most; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return
    await page.keyboard.press('Tab')
  }
  throw new Error(`Tab never reached ${target}`)
}

/** Each Tab stop shows a ring: an outline of 2 px or more on the control, or on the box that
 * draws it for the control, such as a pipeline card or a radio's label. */
async function focusRingShows(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const focused = document.activeElement as HTMLElement | null
    if (!focused || focused === document.body) return null
    const ringed = (el: Element | null) => {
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

// The checks that depend on colour run in both modes (GEN-6, A11Y-2, A11Y-3).
for (const mode of ['light', 'dark'] as const) {
  test.describe(`in ${mode} mode`, () => {
    test.beforeEach(async ({ page }) => {
      if (mode === 'dark') await openInDarkMode(page)
    })

    test('axe finds no WCAG AA problems on any page', async ({ page, request }) => {
      const { organization, contact, deal } = await records(request)
      const pages: [string, string][] = [
        ['/', 'Recent activity'],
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
        await expect(page.getByRole('heading', { name: heading, exact: true }).first()).toBeVisible()
        await expect(page.getByRole('status', { name: /^Loading/ })).toHaveCount(0)
        await expectNoAxeProblems(page, path)
      }
    })

    test('axe finds no problems in the dialogs, the search, the tables of the charts, or the board with a card menu open', async ({
      page,
      request,
    }) => {
      const { deal } = await records(request)

      await page.goto('/pipeline')
      const card = page.locator(`li:has(a[data-deal="${deal.id}"])`)
      await card.getByRole('button', { name: `Actions for ${deal.name}` }).click()
      await expect(page.getByRole('menu')).toBeVisible()
      await expectNoAxeProblems(page, 'the board with a card menu open')
      await page.keyboard.press('Escape')

      await page.getByRole('button', { name: 'Add deal', exact: true }).click()
      await expect(page.getByRole('dialog', { name: 'Add deal' })).toBeVisible()
      await expectNoAxeProblems(page, 'the Add deal form')
      await page.keyboard.press('Escape')

      await page.goto(`/deals/${deal.id}`)
      await page.getByRole('button', { name: 'Delete', exact: true }).click()
      await expect(page.getByRole('alertdialog')).toBeVisible()
      await expectNoAxeProblems(page, 'the delete question')
      await page.keyboard.press('Escape')

      await page.keyboard.press('Control+k')
      await page.getByRole('dialog', { name: 'Search' }).getByRole('combobox').fill('a')
      await expect(page.getByRole('dialog', { name: 'Search' }).getByRole('option').first()).toBeVisible()
      await expectNoAxeProblems(page, 'the search with results')
      await page.keyboard.press('Escape')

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
      const { contact, deal } = await records(request)
      const missing: string[] = []
      for (const path of ['/', '/pipeline', '/organizations', `/contacts/${contact.id}`, `/deals/${deal.id}`]) {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expect(page.getByRole('status', { name: /^Loading/ })).toHaveCount(0)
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

    await page.keyboard.press('Control+k')
    await page.keyboard.type('Keyboard Works')
    await expect(page.getByRole('dialog', { name: 'Search' }).getByRole('option', { name: /Keyboard Works Ltd/ })).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Keyboard Works Ltd')

    // An organization's activities are logged on its contacts and deals, so add a contact.
    await tabTo(page, page.getByRole('button', { name: 'Add contact' }))
    await page.keyboard.press('Enter')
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
    while (!(await page.getByRole('menuitem', { name: 'Qualified' }).evaluate((el) => el === document.activeElement)))
      await page.keyboard.press('ArrowDown')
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

  const search = page.getByRole('button', { name: /^Search organizations, contacts and deals/ })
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
