// The language (LANG-1 to LANG-4, Decisions 41 to 44): chosen in the user menu or on the sign-in screen, remembered in
// this browser, and otherwise the browser's own. A change keeps what's been typed, nothing stays in English, and every
// page fits in Dutch and Spanish, whose words are often longer.

import type { Page } from '@playwright/test'
import { getJson, type Contact, type Deal, type Product } from './support/api'
import { expectNoAxeProblems } from './support/axe'
import {
  cardIds,
  cardLink,
  dragAnnouncement,
  expect,
  openInLanguage,
  pickUpAndMove,
  reseed,
  SIGNED_OUT,
  test,
  toast,
} from './support/fixtures'
import {
  crampedHeadings,
  crampedStages,
  cutOffText,
  sidewaysScrollers,
  spillingButtons,
  splitPhoneNumbers,
  underTheTabBar,
  unreadableText,
  wideSpaces,
} from './support/layout'
import { everyPage, openPage, refuseSettings, TEXTS } from './support/pages'
import { touchScreen } from './support/screens'
import { SIGNED_IN, TEST_USER, WEB_URL } from './support/servers'
import { LANGUAGE_KEY } from '../frontend/src/lib/language'

test.beforeAll(() => reseed())

const { nl, es } = TEXTS

/** Chooses a language in the user menu, whose name is in the page's language. */
async function choose(page: Page, name: 'English' | 'Nederlands' | 'Español') {
  await page.getByRole('banner').getByRole('button', { name: /^TU, / }).click()
  await page.getByRole('menuitemradio', { name, exact: true }).click()
  await expect(page.getByRole('menu')).toBeHidden()
}

/** The page's heading, its language for a screen reader, and its title. */
async function expectPage(page: Page, language: 'en' | 'nl' | 'es', heading: string) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
  await expect(page.locator('html')).toHaveAttribute('lang', language)
  await expect(page).toHaveTitle(new RegExp(`^${heading} · Accountable`))
}

test('Nederlands in the user menu changes the page, and stays after a reload and after npm run seed', async ({ page }) => {
  await page.goto('/contacts')
  await expectPage(page, 'en', 'Contacts')
  await choose(page, 'Nederlands')
  await expectPage(page, 'nl', 'Contacten')
  await expect(page.getByRole('navigation', { name: 'Hoofdmenu' }).getByRole('link')).toHaveText([
    'Dashboard',
    'Pipeline',
    'Deals',
    'Contacten',
    'Organisaties',
    'Producten',
  ])
  expect(await page.evaluate((key) => localStorage.getItem(key), LANGUAGE_KEY)).toBe('nl')

  await page.reload()
  await expectPage(page, 'nl', 'Contacten')
  reseed()
  await page.reload()
  await expectPage(page, 'nl', 'Contacten')

  await choose(page, 'English')
  await expectPage(page, 'en', 'Contacts')
})

for (const [browserLanguage, language, heading] of [
  ['nl-BE', 'nl', 'Contacten'],
  ['es-MX', 'es', 'Contactos'],
  ['de-DE', 'en', 'Contacts'],
] as const) {
  test(`a browser in ${browserLanguage} starts in "${language}", with System ticked`, async ({ browser }) => {
    const context = await browser.newContext({ baseURL: WEB_URL, storageState: SIGNED_IN, locale: browserLanguage })
    const page = await context.newPage()
    await page.goto('/contacts')
    await expectPage(page, language, heading)
    await page.getByRole('banner').getByRole('button', { name: /^TU, / }).click()
    const languages = page.getByRole('group', { name: TEXTS[language].language.title }).getByRole('menuitemradio')
    await expect(languages.nth(0)).toHaveText(TEXTS[language].language.system)
    await expect(languages.nth(0)).toHaveAttribute('aria-checked', 'true')
    for (const other of [1, 2, 3]) await expect(languages.nth(other)).toHaveAttribute('aria-checked', 'false')
    await context.close()
  })
}

test.describe('signed out', () => {
  test.use({ storageState: SIGNED_OUT })

  test('Español on the sign-in screen keeps the email, and the app opens in Spanish', async ({ page }) => {
    await page.goto('/contacts')
    await expectPage(page, 'en', 'Sign in')
    await page.getByLabel(/^Email/).fill(TEST_USER.email)
    await page.getByLabel('Language').selectOption('Español')
    await expectPage(page, 'es', es.signIn.title)
    const email = page.getByLabel(new RegExp(`^${es.signIn.email}`))
    await expect(email).toHaveValue(TEST_USER.email)
    await expectNoAxeProblems(page, 'the sign-in screen in Spanish')
    await page.getByLabel(new RegExp(`^${es.signIn.password}`)).fill(TEST_USER.password)
    await page.getByRole('button', { name: es.signIn.title }).click()
    await expectPage(page, 'es', 'Contactos')
  })
})

test("a table's search and filter, and a half-written activity, survive a change of language", async ({ page, request }) => {
  await page.goto('/deals?filter=won')
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('platform')
  const names = page.locator('tbody tr:not([aria-hidden="true"]) td:first-child')
  await expect(names.first()).toContainText(/platform/i)
  const found = await names.allInnerTexts()
  await choose(page, 'Nederlands')
  await expectPage(page, 'nl', 'Deals')
  await expect(page.getByRole('searchbox', { name: nl.tables.search.deal })).toHaveValue('platform')
  await expect(page.getByRole('button', { name: /^Gewonnen/ })).toHaveAttribute('aria-pressed', 'true')
  expect((await names.allInnerTexts()).sort()).toEqual(found.sort())

  const contact = (await getJson<Contact[]>(request, '/api/contacts'))[0]!
  await page.goto(`/contacts/${contact.id}`)
  const form = page.getByRole('form', { name: nl.actions.logActivity })
  await form.getByRole('radio', { name: 'Gesprek' }).check()
  await form.getByLabel(nl.fields.description).fill('Half a thou')
  await choose(page, 'Español')
  const spanish = page.getByRole('form', { name: es.actions.logActivity })
  await expect(spanish.getByRole('radio', { name: es.activityTypes.call })).toBeChecked()
  await expect(spanish.getByLabel(es.fields.description)).toHaveValue('Half a thou')
})

test.describe('in Dutch', () => {
  // The browser reports the refused email.
  test.use({ allowedConsoleErrors: /status of 409/ })

  test('a used email says whose it is, an amount takes a dot, a price a comma, and a card moved by keyboard is announced', async ({
    page,
    request,
  }) => {
    await openInLanguage(page, 'nl')
    const [first, second] = (await getJson<Contact[]>(request, '/api/contacts')).filter((contact) => contact.email)

    await test.step('a used email says whose it is, under the field', async () => {
      await page.goto(`/contacts/${first!.id}`)
      await page.getByRole('button', { name: nl.actions.edit, exact: true }).click()
      const form = page.getByRole('dialog')
      const email = form.getByLabel(new RegExp(`^${nl.fields.email}`))
      await email.fill(second!.email!)
      await form.getByRole('button', { name: nl.actions.save }).click()
      await expect(email).toHaveAccessibleDescription(`Een ander contact gebruikt dit e-mailadres al: ${second!.name}.`)
      await page.keyboard.press('Escape')
    })

    await test.step('"48.500" is 48,500 dollars', async () => {
      const deal = (await getJson<Deal[]>(request, '/api/deals')).find(({ stage }) => stage === 'qualified')!
      await page.goto(`/deals/${deal.id}`)
      await page.getByRole('button', { name: nl.actions.edit, exact: true }).click()
      const form = page.getByRole('dialog')
      await form.getByLabel(new RegExp(`^${nl.fields.value}`)).fill('48.500')
      await form.getByRole('button', { name: nl.actions.save }).click()
      await expect(toast(page, nl.done.dealSaved)).toBeVisible()
      expect((await getJson<Deal>(request, `/api/deals/${deal.id}`)).value).toBe(48_500)
      await expect(page.getByRole('main')).toContainText('$\u00a048.500')
    })

    await test.step('"49,50" is a price of 49 dollars and 50 cents, and "49.50" is refused', async () => {
      await openPage(page, '/products', nl.pages.products)
      await page.getByRole('button', { name: nl.actions.addProduct }).click()
      const form = page.getByRole('dialog', { name: nl.actions.addProduct })
      const price = form.getByLabel(new RegExp(`^${nl.fields.unit_price}`))
      await form.getByLabel(new RegExp(`^${nl.fields.name}`)).fill('Handleiding')
      await price.fill('49.50')
      await form.getByRole('button', { name: nl.actions.addProduct }).click()
      await expect(price).toHaveAccessibleDescription(/\$\s49,50\.$/)
      await price.fill('49,50')
      await form.getByRole('button', { name: nl.actions.addProduct }).click()
      await expect(toast(page, nl.done.productAdded)).toBeVisible()
      const saved = (await getJson<Product[]>(request, '/api/products')).find(({ name }) => name === 'Handleiding')!
      expect(saved.unit_price_cents).toBe(4950)
      await expect(page.getByRole('row').filter({ hasText: 'Handleiding' })).toContainText('$\u00a049,50')
      // The form starts with the price as Dutch writes it, so saving it again changes nothing.
      await page.getByRole('row').filter({ hasText: 'Handleiding' }).getByRole('button', { name: 'Handleiding bewerken' }).click()
      const edit = page.getByRole('dialog')
      await expect(edit.getByLabel(new RegExp(`^${nl.fields.unit_price}`))).toHaveValue('49,50')
      await edit.getByRole('button', { name: nl.actions.save }).click()
      await expect(toast(page, nl.done.productSaved)).toBeVisible()
      expect((await getJson<Product>(request, `/api/products/${saved.id}`)).unit_price_cents).toBe(4950)
    })

    await test.step('a screen reader hears the move in Dutch', async () => {
      await openPage(page, '/pipeline', 'Pipeline')
      const [id] = await cardIds(page, 'Nieuw')
      const name = (await getJson<Deal>(request, `/api/deals/${id}`)).name
      const said = dragAnnouncement(page)
      await pickUpAndMove(page, id!, ['ArrowRight'], new RegExp(`^${name} opgepakt\\. Nieuw, plaats 1 van \\d+\\.$`))
      await expect(said).toHaveText(/^Gekwalificeerd, plaats \d+ van \d+\.$/)
      await page.keyboard.press('Space')
      await expect(said).toHaveText(new RegExp(`^${name} neergezet\\. Gekwalificeerd, plaats \\d+ van \\d+\\.$`))
      await expect.poll(async () => (await getJson<Deal>(request, `/api/deals/${id}`)).stage).toBe('qualified')
      await expect(cardLink(page, id!)).toBeFocused()
    })
  })
})

for (const [language, price] of [
  ['nl', '$\u00a07.800,00'],
  ['es', '7800,00\u00a0$'],
] as const) {
  test(`a price is written the way of "${language}", in the table, on the product's page and in the search`, async ({ page, request }) => {
    await openInLanguage(page, language)
    const texts = TEXTS[language]
    const product = (await getJson<Product[]>(request, '/api/products')).find(({ unit_price_cents }) => unit_price_cents === 780_000)!
    await openPage(page, '/products', texts.pages.products)
    await expect(page.getByRole('row').filter({ hasText: product.name }).getByRole('cell', { name: price, exact: true })).toBeVisible()
    await openPage(page, `/products/${product.id}`, product.name)
    // Under the name, and in the details
    await expect(page.getByRole('main').getByText(price, { exact: true })).toHaveCount(2)
    await page.keyboard.press('Control+k')
    const search = page.getByRole('dialog', { name: texts.search.title })
    await search.getByRole('combobox').fill(product.name)
    await expect(search.getByRole('option').filter({ hasText: product.name })).toContainText(price)
  })
}

// --- Nothing stays in English ---------------------------------------------------------------

/** Every text in a catalogue, by its key. */
function textsIn(section: object, path = ''): [key: string, text: string][] {
  return Object.entries(section).flatMap(([key, value]) =>
    typeof value === 'string' ? [[`${path}${key}`, value] as [string, string]] : textsIn(value as object, `${path}${key}.`),
  )
}

/** A place for a name or a number, such as {{name}}, or {hotkey}, which Radix fills in. */
const PLACE = /\{\{?.*?\}\}?/

/** What a text looks like on the page: a sentence with elements in it is in several parts, and a name or a number
 * may be anything. Parts with no words of their own are left out. */
function patternsOf(text: string): string[] {
  return text
    .split(/<[^>]+>/)
    .map((part) => part.trim())
    .filter((part) => /\p{L}{2}/u.test(part.split(PLACE).join('')))
    .map((part) =>
      part
        .split(PLACE)
        .map((words) => words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('.+'),
    )
}

/** The English texts that would be wrong in `language`: those that it doesn't write the same way, as it does "Pipeline". */
function onlyInEnglish(language: 'nl' | 'es') {
  const same = new Set(textsIn(TEXTS[language]).flatMap(([, text]) => patternsOf(text)))
  const patterns = new Set(textsIn(TEXTS.en).flatMap(([, text]) => patternsOf(text)))
  return [...patterns].filter((pattern) => !same.has(pattern)).map((pattern) => new RegExp(`^${pattern}$`))
}

/** All that the page says: its title, its words, and the names and hints that only a screen reader or a tooltip gives. */
function everythingSaid(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const said = [document.title]
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      // Recharts measures its labels in an element of its own, which keeps the last one.
      if (!walker.currentNode.parentElement?.closest('script, style, #recharts_measurement_span'))
        said.push(walker.currentNode.textContent ?? '')
    }
    for (const element of document.body.querySelectorAll('[aria-label], [aria-roledescription], [title], [placeholder], [alt]')) {
      for (const name of ['aria-label', 'aria-roledescription', 'title', 'placeholder', 'alt']) said.push(element.getAttribute(name) ?? '')
    }
    return said.map((text) => text.trim()).filter((text) => text !== '')
  })
}

/** The names that only a screen reader hears. A library may give one of its own, in English, that no code of ours shows. */
function hiddenNames(page: Page): Promise<string[]> {
  return page
    .locator('[aria-label], [aria-roledescription]')
    .evaluateAll((elements) =>
      elements.flatMap((element) => ['aria-label', 'aria-roledescription'].flatMap((name) => element.getAttribute(name)?.trim() || [])),
    )
}

for (const [language, name] of [
  ['nl', 'Nederlands'],
  ['es', 'Español'],
] as const) {
  test(`no page keeps a text in English when it changes to ${name}, with its charts as tables, and its forms and the search open`, async ({
    page,
    request,
  }) => {
    const english = onlyInEnglish(language)
    const texts = TEXTS[language]
    const ours = textsIn(texts).flatMap(([, text]) => patternsOf(text).map((pattern) => new RegExp(`^${pattern}$`)))
    const stillEnglish: string[] = []
    const notOurs: string[] = []
    const look = async (where: string) => {
      for (const text of new Set(await everythingSaid(page)))
        if (english.some((pattern) => pattern.test(text))) stillEnglish.push(`${where}: ${text}`)
      for (const hidden of new Set(await hiddenNames(page)))
        if (!ours.some((pattern) => pattern.test(hidden))) notOurs.push(`${where}: ${hidden}`)
    }
    const pages = await everyPage(request, language)
    for (const [index, [path, heading]] of (await everyPage(request)).entries()) {
      await page.goto('/')
      await page.evaluate((key) => localStorage.setItem(key, 'en'), LANGUAGE_KEY)
      await openPage(page, path, heading)
      await choose(page, name)
      await expectPage(page, language, pages[index]![1])
      await look(path)
      // A part of the page that missed the change would say something else after a reload.
      const changed = (await everythingSaid(page)).sort()
      await openPage(page, path, pages[index]![1])
      await expect.poll(async () => (await everythingSaid(page)).sort(), { message: `${path} after a reload` }).toEqual(changed)
    }

    await openPage(page, '/', texts.pages.dashboard)
    const showTable = page.getByRole('button', { name: texts.charts.showAsTable })
    await expect(showTable).toHaveCount(4)
    while ((await showTable.count()) > 0) await showTable.first().click()
    await look("the charts' tables")
    await page.keyboard.press('Control+k')
    const search = page.getByRole('dialog', { name: texts.search.title })
    await look('the search')
    await search.getByRole('combobox').fill('a')
    await expect(search.getByRole('option').first()).toBeVisible()
    await look("the search's results")
    for (const [path, open] of [
      ['/deals', texts.actions.addDeal],
      ['/contacts', texts.actions.addContact],
      ['/organizations', texts.actions.addOrganization],
      ['/products', texts.actions.addProduct],
    ] as const) {
      await page.goto(path)
      await page.getByRole('button', { name: open, exact: true }).click()
      const form = page.getByRole('dialog', { name: open })
      await form.getByRole('button', { name: open }).click()
      // With its messages about what's missing
      await expect(form.locator('[aria-invalid="true"]').first()).toBeVisible()
      await look(`the form "${open}"`)
    }
    await refuseSettings(page, language)
    await look('Settings with its messages')
    await page.goto('/no-such-page')
    await expect(page.getByRole('heading', { name: texts.notFound.page })).toBeVisible()
    await look('a page that is not there')
    expect.soft(stillEnglish, 'texts still in English').toEqual([])
    expect.soft(notOurs, 'names for a screen reader that are in no catalogue').toEqual([])
  })
}

// --- Longer words ---------------------------------------------------------------------------

for (const language of ['nl', 'es'] as const) {
  const texts = TEXTS[language]
  // The narrowest screen of each kind, where a long word has the least room.
  for (const screen of ['a small phone', 'a small tablet', 'a computer'] as const) {
    test.describe(`in "${language}" on ${screen}`, () => {
      const isComputer = screen === 'a computer'
      // The computer's window is tall enough for the tables to draw every row.
      test.use(isComputer ? { viewport: { width: 1280, height: 4200 } } : touchScreen(screen))
      test.beforeEach(({ page }) => openInLanguage(page, language))

      const expectItFits = async (page: Page, where: string) => {
        // Six names don't fit at 320 px (NAV-1).
        const scrollers = await sidewaysScrollers(page, { tabBarMay: screen === 'a small phone' })
        expect.soft(scrollers, `sideways scrolling in ${where}`).toEqual([])
        expect.soft(await unreadableText(page), `text that can't be read in ${where}`).toEqual([])
        expect.soft(await spillingButtons(page), `words outside their button in ${where}`).toEqual([])
        expect.soft(await crampedStages(page), `stages wider than their column in ${where}`).toEqual([])
        expect.soft(await wideSpaces(page), `signs far from their number in ${where}`).toEqual([])
      }

      test('every page fits, and axe finds no problems', async ({ page, request }) => {
        for (const [path, heading] of await everyPage(request, language)) {
          await openPage(page, path, heading)
          await expectItFits(page, path)
          if (screen === 'a small phone')
            await expect.poll(() => underTheTabBar(page), { message: `under the tab bar on ${path}` }).toEqual([])
          if (isComputer && (await page.locator('main table tbody a').count()) > 0) {
            expect.soft(await cutOffText(page), `text cut off on ${path}`).toEqual([])
            expect.soft(await crampedHeadings(page), `headings without room on ${path}`).toEqual([])
            expect.soft(await splitPhoneNumbers(page), `phone numbers on two lines on ${path}`).toEqual([])
            const heights = await page
              .locator('main tr:not([aria-hidden="true"])')
              .evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height))
            expect.soft(new Set(heights), `the heights of the headings and the rows on ${path}`).toEqual(new Set([44]))
          }
          await expectNoAxeProblems(page, `${path} in "${language}" on ${screen}`)
        }
      })

      test('the user menu, the forms with their messages, and the delete question fit', async ({ page, request }) => {
        await openPage(page, '/', texts.pages.dashboard)
        await page.getByRole('banner').getByRole('button', { name: /^TU, / }).click()
        await expect(page.getByRole('menu')).toBeVisible()
        await expectItFits(page, 'the user menu')
        await page.keyboard.press('Escape')

        for (const [path, open] of [
          ['/deals', texts.actions.addDeal],
          ['/contacts', texts.actions.addContact],
          ['/organizations', texts.actions.addOrganization],
          ['/products', texts.actions.addProduct],
        ] as const) {
          await page.goto(path)
          await page.getByRole('button', { name: open, exact: true }).click()
          const form = page.getByRole('dialog', { name: open })
          await form.getByRole('button', { name: open }).click()
          await expect(form.locator('[aria-invalid="true"]').first()).toBeVisible()
          await expectItFits(page, `the form "${open}"`)
        }
        await refuseSettings(page, language)
        await expectItFits(page, 'Settings with its messages')
        const deal = (await getJson<Deal[]>(request, '/api/deals'))[0]!
        await page.goto(`/deals/${deal.id}`)
        await page.getByRole('button', { name: texts.actions.delete, exact: true }).click()
        await expect(page.getByRole('alertdialog').getByRole('button', { name: texts.delete.deal.confirm })).toBeVisible()
        await expectItFits(page, 'the delete question')
      })
    })
  }
}

for (const language of ['nl', 'es'] as const) {
  test(`screenshots of the dashboard and the pipeline in "${language}"`, async ({ page }) => {
    await openInLanguage(page, language)
    const { pages } = TEXTS[language]
    for (const [path, heading, drawn] of [
      ['/', pages.dashboard, '[role="application"] .recharts-bar-rectangle'],
      ['/pipeline', pages.pipeline, '[data-stage] a[data-deal]'],
    ] as const) {
      await openPage(page, path, heading)
      await expect(page.locator(drawn).first()).toBeVisible()
      await test
        .info()
        .attach(`${heading.toLowerCase()}, ${language}`, { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' })
    }
  })
}
