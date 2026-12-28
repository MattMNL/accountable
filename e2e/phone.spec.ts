// The phone's layout (GEN-3, GEN-7, TBL-7, PIPE-8), by tapping only: the main tasks of every
// page, each done once at 390 × 844, and a form that's kept when the phone is turned.

import type { Page } from '@playwright/test'
import { getJson, type Contact, type Deal, type Pipeline, type Product } from './support/api'
import { card, cardIds, cardLink, expect, openInLanguage, reseed, SIGNED_OUT, test, toast } from './support/fixtures'
import { sidewaysScrollers, tabsOutOfView } from './support/layout'
import { openPage, TEXTS } from './support/pages'
import { SCREENS, touchScreen } from './support/screens'
import { TEST_USER } from './support/servers'
import { countLine } from './support/tables'

test.use(touchScreen('a phone'))
test.beforeEach(() => reseed())

function tab(page: Page, name: string) {
  return page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true })
}

/** The names on the cards of a list page, top to bottom. */
function cardNames(page: Page, list: string) {
  return page.getByRole('list', { name: list, exact: true }).getByRole('heading', { level: 2 })
}

test.describe('signed out', () => {
  test.use({ storageState: SIGNED_OUT })

  test('sign in, visit every page, search, change the theme, open the settings and sign out', async ({ page, request }) => {
    const contact = (await getJson<Contact[]>(request, '/api/contacts'))[0]!
    await page.goto('/')
    await page.getByLabel(/^Email/).tap()
    await page.keyboard.type(TEST_USER.email)
    await page.getByLabel(/^Password/).tap()
    await page.keyboard.type(TEST_USER.password)
    await page.getByRole('button', { name: 'Sign in' }).tap()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard')

    for (const name of ['Pipeline', 'Deals', 'Contacts', 'Organizations', 'Products', 'Dashboard']) {
      await tab(page, name).tap()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
      await expect(tab(page, name)).toHaveAttribute('aria-current', 'page')
    }

    await page.getByRole('button', { name: /^Search/ }).tap()
    const search = page.getByRole('dialog', { name: 'Search' })
    await expect(search.getByRole('combobox')).toBeFocused()
    await search.getByRole('button', { name: 'Close' }).tap()
    await expect(search).toBeHidden()
    await page.getByRole('button', { name: /^Search/ }).tap()
    await page.keyboard.type(contact.name)
    await search
      .getByRole('option', { name: new RegExp(contact.name) })
      .first()
      .tap()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(contact.name)

    const user = page.getByRole('button', { name: 'TU, signed in as Test User' })
    await user.tap()
    await page.getByRole('menuitemradio', { name: 'Dark' }).tap()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.getByRole('menu')).toBeHidden()
    await user.tap()
    await page.getByRole('menuitem', { name: 'Settings' }).tap()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings')
    await expect(page.getByLabel(/^Company name/)).toBeVisible()
    await expect(page.getByRole('menu')).toBeHidden()
    // It's none of the six pages in the tab bar.
    await expect(page.getByRole('navigation', { name: 'Main' }).locator('[aria-current]')).toHaveCount(0)
    await user.tap()
    await page.getByRole('menuitem', { name: 'Sign out' }).tap()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in')
  })
})

test('add, edit, sort, filter, search and delete a contact', async ({ page, request }) => {
  const contacts = await getJson<Contact[]>(request, '/api/contacts')
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Add contact' }).tap()
  let form = page.getByRole('dialog', { name: 'Add contact' })
  await form.getByLabel(/^First name/).tap()
  await page.keyboard.type('Aaliyah')
  await form.getByLabel(/^Last name/).tap()
  await page.keyboard.type('Zimmer')
  await form.getByRole('button', { name: 'Add contact' }).tap()
  await expect(toast(page, 'Contact added')).toBeVisible()
  await expect(countLine(page)).toHaveText(`Showing ${contacts.length + 1} of ${contacts.length + 1} contacts`)

  // Search, with the address keeping it.
  await page.getByRole('searchbox', { name: 'Search contacts' }).tap()
  await page.keyboard.type('Zimmer')
  await expect(cardNames(page, 'Contacts')).toHaveText(['Aaliyah Zimmer'])
  await expect(page).toHaveURL(/q=Zimmer/)

  await page.getByRole('button', { name: 'Edit Aaliyah Zimmer' }).tap()
  form = page.getByRole('dialog', { name: 'Edit Aaliyah Zimmer' })
  await form.getByLabel(/^Job title/).tap()
  await page.keyboard.type('Head of Buying')
  await form.getByRole('button', { name: 'Save' }).tap()
  await expect(toast(page, 'Contact saved')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Contacts', exact: true })).toContainText('Head of Buying')

  await page.getByRole('button', { name: 'Delete Aaliyah Zimmer' }).tap()
  const question = page.getByRole('alertdialog', { name: 'Delete Aaliyah Zimmer?' })
  await question.getByRole('button', { name: 'Delete contact' }).tap()
  await expect(toast(page, 'Contact deleted')).toBeVisible()
  await expect(cardNames(page, 'Contacts')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('')

  // The filter is a dropdown with the counts, beside Sort by and its direction.
  const customers = contacts.filter((contact) => contact.status === 'customer')
  await page.getByLabel('Status', { exact: true }).selectOption({ label: `Customer (${customers.length})` })
  await expect(countLine(page)).toHaveText(`Showing ${customers.length} of ${contacts.length} contacts`)
  await page.getByLabel('Sort by').selectOption({ label: 'Name' })
  const byName = customers.map((contact) => contact.name).sort(new Intl.Collator('en', { sensitivity: 'base' }).compare)
  await expect(cardNames(page, 'Contacts').first()).toHaveText(byName[0]!)
  await page.getByRole('button', { name: 'Sort direction: Ascending' }).tap()
  await expect(cardNames(page, 'Contacts').first()).toHaveText(byName.at(-1)!)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sort direction: Descending' })).toBeVisible()
  await expect(cardNames(page, 'Contacts').first()).toHaveText(byName.at(-1)!)
})

test('add, archive and restore a product', async ({ page, request }) => {
  const sample = await getJson<Product[]>(request, '/api/products')
  const active = sample.filter((product) => product.is_active).length
  const archived = sample.length - active
  await page.goto('/products')
  await page.getByRole('button', { name: 'Add product' }).tap()
  const form = page.getByRole('dialog', { name: 'Add product' })
  await form.getByLabel(/^Name/).tap()
  await page.keyboard.type('Field visit')
  await form.getByLabel(/^Unit price/).tap()
  await page.keyboard.type('312.50')
  await form.getByRole('button', { name: 'Add product' }).tap()
  await expect(toast(page, 'Product added')).toBeVisible()
  await expect(countLine(page)).toHaveText(`Showing ${active + 1} of ${sample.length + 1} products`)
  const card = page.getByRole('list', { name: 'Products', exact: true }).getByRole('listitem').filter({ hasText: 'Field visit' })
  await expect(card).toContainText('$312.50')

  await page.getByRole('button', { name: 'Archive Field visit' }).tap()
  await expect(toast(page, 'Product archived')).toBeVisible()
  await expect(card).toHaveCount(0)
  await expect(countLine(page)).toHaveText(`Showing ${active} of ${sample.length + 1} products`)

  const status = page.getByLabel('Status', { exact: true })
  await status.selectOption({ label: `Archived (${archived + 1})` })
  await expect(cardNames(page, 'Products')).toHaveCount(archived + 1)
  await page.getByRole('button', { name: 'Restore Field visit' }).tap()
  await expect(toast(page, 'Product restored')).toBeVisible()
  await expect(cardNames(page, 'Products')).toHaveCount(archived)
  await status.selectOption({ label: `Active (${active + 1})` })
  await expect(card).toBeVisible()
})

for (const [width, what] of [
  [SCREENS['a small phone'].width, 'on a small phone'],
  [195, 'with text at 200%'],
] as const) {
  test(`Tab and Shift+Tab bring each tab of the bar whole into view, with its ring, ${what} (A11Y-2)`, async ({ page }) => {
    await page.setViewportSize({ width, height: SCREENS['a small phone'].height })
    await page.goto('/pipeline')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pipeline')
    const tabs = page.locator('nav').getByRole('link')
    await expect(tabs).toHaveCount(6)
    // Not all six fit here, or the test would show nothing.
    expect(await tabsOutOfView(page)).not.toEqual([])

    /** How far the tab with the focus reaches past the screen's edges, with the ring around it. */
    const cutOff = () =>
      page.evaluate(() => {
        const tab = document.activeElement!
        const { left, right } = tab.getBoundingClientRect()
        const { outlineWidth, outlineOffset } = getComputedStyle(tab)
        const ring = parseFloat(outlineWidth) + parseFloat(outlineOffset)
        return Math.max(0, Math.round(ring - left), Math.round(right + ring - window.innerWidth))
      })
    await tabs.first().focus()
    for (const [key, order] of [
      ['Tab', [1, 2, 3, 4, 5]],
      ['Shift+Tab', [4, 3, 2, 1, 0]],
    ] as const) {
      for (const place of order) {
        await page.keyboard.press(key)
        await expect(tabs.nth(place)).toBeFocused()
        expect(await cutOff(), `px cut off of ${await tabs.nth(place).innerText()}, after ${key}`).toBe(0)
      }
    }
  })
}

for (const language of ['en', 'nl', 'es'] as const) {
  test(`all six tabs are in view at 390 px, and the open page's tab at 320 px, in "${language}" (NAV-1)`, async ({ page }) => {
    await openInLanguage(page, language)
    const { pages } = TEXTS[language]
    const six = ['dashboard', 'pipeline', 'deals', 'contacts', 'organizations', 'products'] as const
    const link = (name: string) => page.locator('nav').getByRole('link', { name, exact: true })
    await openPage(page, '/', pages.dashboard)
    await expect(page.locator('nav').getByRole('link')).toHaveText(six.map((name) => pages[name]))
    // The open page's name is in semibold, which is wider, so each page is tried.
    for (const name of six) {
      await link(pages[name]).tap()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(pages[name])
      expect(await tabsOutOfView(page), `tabs out of view on ${name}`).toEqual([])
      expect(await sidewaysScrollers(page), `sideways scrolling on ${name}`).toEqual([])
    }

    await page.setViewportSize(SCREENS['a small phone'])
    await expect.poll(() => tabsOutOfView(page), { message: 'the tabs out of view after the window narrows' }).not.toContain(pages.products)
    // There and back, and opened from its address.
    for (const name of [...six, ...[...six].reverse()]) {
      await link(pages[name]).tap()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(pages[name])
      expect(await tabsOutOfView(page), `tabs out of view on ${name}`).not.toContain(pages[name])
    }
    await openPage(page, '/products', pages.products)
    expect(await tabsOutOfView(page), 'tabs out of view on an address that was typed').not.toContain(pages.products)
    // Not all six fit here, or the test would show nothing.
    expect(await tabsOutOfView(page)).not.toEqual([])
  })
}

test("change a card's stage and its place, and find both after a refresh", async ({ page, request }) => {
  const pipeline = await getJson<Pipeline>(request, '/api/pipeline')
  const cards = (stage: string) => pipeline.columns.find((column) => column.stage === stage)!.deals
  const [first, second, third] = cards('proposal') as [Deal, Deal, Deal]
  const choose = async (deal: Deal, item: string) => {
    await page
      .getByRole('button', { name: `Actions for ${deal.name}` })
      .and(page.locator(`li:has(a[data-deal="${deal.id}"]) button`))
      .tap()
    // Every item shows at once: a menu cut short would look as if it were all there.
    const menu = page.getByRole('menu')
    await expect.poll(() => menu.evaluate((element) => element.scrollHeight - element.clientHeight)).toBe(0)
    const saved = page.waitForResponse((response) => /\/api\/deals\/\d+\/move$/.test(response.url()))
    await page.getByRole('menuitem', { name: item, exact: true }).tap()
    expect((await saved).status()).toBe(200)
  }

  await page.goto('/pipeline')
  await expect(page.getByRole('region', { name: 'New', exact: true })).toBeVisible()
  await page.getByRole('button', { name: `Proposal, ${cards('proposal').length} deals` }).tap()
  await expect(page).toHaveURL(/stage=proposal/)
  await expect(page.locator('section[data-stage]')).toHaveCount(1)

  await choose(first, 'Move down')
  await expect(toast(page, `Moved ${first.name} to 2 of ${cards('proposal').length} in Proposal`)).toBeVisible()
  await expect(cardLink(page, first.id)).toBeFocused()
  await choose(third, 'Won')
  await expect(toast(page, `Moved ${third.name} to Won`)).toBeVisible()
  await expect(cardLink(page, third.id)).toHaveCount(0)
  await expect(page.getByRole('button', { name: `Won, ${cards('won').length + 1} deals` })).toBeVisible()

  await page.reload()
  const rest = cards('proposal')
    .slice(3)
    .map((deal) => deal.id)
  await expect.poll(() => cardIds(page, 'Proposal')).toEqual([second.id, first.id, ...rest])
  await page.getByRole('button', { name: /^Won, / }).tap()
  await expect.poll(async () => (await cardIds(page, 'Won'))[0]).toBe(third.id)

  // Back from the deal's page returns to the stage.
  await cardLink(page, third.id).tap()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(third.name)
  await page.goBack()
  await expect(page.getByRole('region', { name: 'Won', exact: true })).toBeVisible()
})

test('log a call from the link at the top of the page, open its full date, and mark a follow-up done', async ({ page, request }) => {
  const contact = (await getJson<Contact[]>(request, '/api/contacts')).find((c) => c.organization_id)!
  await page.goto('/contacts')
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill(contact.name)
  await page.getByRole('link', { name: contact.name, exact: true }).tap()
  await page.getByRole('link', { name: 'Log activity' }).tap()
  const form = page.getByRole('form', { name: 'Log activity' })
  await expect(form.getByLabel(/^Description/)).toBeInViewport()
  await form.getByText('Call', { exact: true }).tap()
  await form.getByLabel(/^Description/).tap()
  await page.keyboard.type('Called about the renewal')
  await form.getByRole('button', { name: 'Log activity' }).tap()
  await expect(toast(page, 'Activity logged')).toBeVisible()
  const entry = page.getByRole('list', { name: 'Timeline entries' }).locator(':scope > li').first()
  await expect(entry).toContainText('Called about the renewal')

  const when = entry.getByRole('button', { name: /[AP]M$/ })
  await when.tap()
  await expect(page.getByRole('tooltip')).toHaveText(/^[A-Z][a-z]+day, [A-Z][a-z]+ \d{1,2}, \d{4} at \d{1,2}:\d{2} [AP]M$/)
  await entry.getByText('Called about the renewal').tap()
  await expect(page.getByRole('tooltip')).toHaveCount(0)

  // The link to the form adds nothing to the history, so one press on Back leaves the contact (NAV-3).
  await expect(page).toHaveURL(/#log-activity$/)
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contacts')

  await tab(page, 'Dashboard').tap()
  const followUp = page.getByRole('region', { name: 'Follow-ups' }).getByRole('listitem').first()
  await followUp.getByRole('button', { name: 'Mark done' }).tap()
  await expect(followUp.getByRole('button', { name: 'Undo' })).toBeVisible()
  await expect(followUp).toContainText('Done')
})

test('a tap on a row of a dashboard chart shows its figures, and a tap elsewhere closes them', async ({ page }) => {
  await page.goto('/')
  const funnel = page.getByRole('group', { name: /^Funnel of value reaching each stage/ })
  const figures = funnel.getByText(/^(New|Qualified|Proposal): \$[\d,]+ from \d+ deals?$/)
  await funnel.getByText('Qualified', { exact: true }).tap()
  await expect(figures).toHaveText(/^Qualified: /)
  await funnel.getByText('Proposal', { exact: true }).tap()
  await expect(figures).toHaveText(/^Proposal: /)
  await page.getByRole('heading', { name: /^Funnel, / }).tap()
  await expect(figures).toHaveCount(0)
})

for (const size of ['a phone', 'a turned phone'] as const) {
  test.describe(`with errors showing on ${size}`, () => {
    test.use({ ...touchScreen(size), allowedConsoleErrors: /status of 500/ })

    test('no control with the keyboard’s focus is under them, and the newest is whole', async ({ page, request }) => {
      const deals = (await getJson<Pipeline>(request, '/api/pipeline')).columns.find((column) => column.stage === 'proposal')!.deals
      await page.route('**/api/deals/*/move', (route) =>
        route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ detail: 'Something went wrong.' }) }),
      )
      await page.goto('/pipeline?stage=proposal')
      const messages = page.locator('[data-tone]')
      // A card's menu opens over the errors that are already there, so each item can be tapped.
      for (const [index, deal] of deals.slice(0, 4).entries()) {
        await card(page, deal.id)
          .getByRole('button', { name: `Actions for ${deal.name}` })
          .tap()
        await page.getByRole('menuitem', { name: 'Won', exact: true }).tap()
        await expect(messages).toHaveCount(index + 1)
      }
      await expect(messages.last()).toBeInViewport({ ratio: 1 })
      const list = (await page.locator('[data-side]').boundingBox())!
      expect(list.height).toBeLessThan(SCREENS[size].height / 3)

      const seen = new Set<string>()
      for (let press = 0; press < 40; press++) {
        await page.keyboard.press(press < 30 ? 'Tab' : 'Shift+Tab')
        // The messages' side is settled a frame after the focus moves.
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
        const { name, covered } = await page.evaluate(() => {
          const control = document.activeElement!
          const box = control.getBoundingClientRect()
          const bar = document.querySelector('[data-side]')!
          const all = bar.getBoundingClientRect()
          const inPage = document.querySelector('main')!.contains(control)
          const covered =
            inPage &&
            [...bar.children].some((message) => {
              const m = message.getBoundingClientRect()
              const top = Math.max(m.top, all.top)
              const bottom = Math.min(m.bottom, all.bottom)
              return top < bottom && box.left < m.right && m.left < box.right && box.top < bottom && top < box.bottom
            })
          return { name: control.getAttribute('aria-label') ?? control.textContent ?? '', covered }
        })
        expect(covered, `"${name}" has the focus under a message`).toBe(false)
        seen.add(name)
      }
      expect(seen.size).toBeGreaterThan(15)
    })
  })
}

test('turning the phone keeps an open form and what is typed in it, and the page behind it', async ({ page }) => {
  await page.goto('/deals?filter=open&sort=-value')
  const address = page.url()
  const list = async () => [await countLine(page).textContent(), ...(await cardNames(page, 'Deals').allTextContents()).slice(0, 3)]
  await expect(page.getByLabel('Stage')).toHaveValue('open')
  await expect(countLine(page)).toBeVisible()
  const before = await list()
  expect(before[0]).not.toMatch(/^Showing (\d+) of \1 /)
  await page.getByRole('button', { name: 'Add deal' }).tap()
  const form = page.getByRole('dialog', { name: 'Add deal' })
  await form.getByLabel(/^Name/).fill('Harbour expansion')
  await form.getByLabel(/^Value/).fill('45000')
  for (const size of [SCREENS['a turned phone'], SCREENS['a tablet'], SCREENS['a phone']]) {
    await page.setViewportSize(size)
    await expect(form.getByLabel(/^Name/)).toHaveValue('Harbour expansion')
    await expect(form.getByLabel(/^Value/)).toHaveValue('45000')
    // The buttons stay in view.
    await expect(form.getByRole('button', { name: 'Add deal' })).toBeInViewport({ ratio: 1 })
  }
  await form.getByRole('button', { name: 'Cancel' }).tap()
  expect(page.url()).toBe(address)
  await expect(page.getByLabel('Stage')).toHaveValue('open')
  await expect.poll(list).toEqual(before)
})

test("a tapped button takes its own colour again, and a card's date is as large as its amount", async ({ page }) => {
  await page.goto('/deals')
  // What a finger does: it can't hover, so the browser says so, and the hover colours are left out.
  expect(await page.evaluate(() => matchMedia('(hover: hover)').matches)).toBe(false)
  const button = page.getByRole('button', { name: 'Add deal' })
  const colour = () => button.evaluate((element) => getComputedStyle(element).backgroundColor)
  const before = await colour()
  await button.tap()
  await page.getByRole('dialog', { name: 'Add deal' }).getByRole('button', { name: 'Cancel' }).tap()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Chrome puts the pointer where the last tap was, which is over a card by now.
  await button.hover()
  expect(await colour()).toBe(before)

  const card = page.getByRole('list', { name: 'Deals', exact: true }).getByRole('listitem').first()
  const size = (label: string) =>
    card
      .locator('div', { has: page.getByText(label, { exact: true }) })
      .locator('dd > *, dd')
      .last()
      .evaluate((element) => getComputedStyle(element).fontSize)
  expect(await size('Close date')).toBe(await size('Value'))
})

test('the "Log activity" link gives the form the focus without a ring, and the next press on Tab shows one', async ({ page, request }) => {
  const contact = (await getJson<Contact[]>(request, '/api/contacts'))[0]!
  await page.goto(`/contacts/${contact.id}`)
  const outline = (name: 'form' | 'radio') =>
    name === 'form'
      ? page.getByRole('form', { name: 'Log activity' }).evaluate((form) => getComputedStyle(form).outlineStyle)
      : page.getByRole('radio', { name: 'Note' }).evaluate((radio) => getComputedStyle(radio.nextElementSibling!).outlineStyle)
  // By keyboard, as Safari does by touch too, the form itself is :focus-visible.
  await page.getByRole('link', { name: 'Log activity' }).focus()
  await page.keyboard.press('Enter')
  const form = page.getByRole('form', { name: 'Log activity' })
  await expect(form).toBeFocused()
  expect(await form.evaluate((element) => element.matches(':focus-visible'))).toBe(true)
  expect(await outline('form')).toBe('none')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('radio', { name: 'Note' })).toBeFocused()
  expect(await outline('radio')).toBe('solid')
})
