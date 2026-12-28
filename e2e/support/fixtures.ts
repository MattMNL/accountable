// Every test fails if the browser logs a console error. A test that makes requests fail on
// purpose names the errors it expects with `test.use({ allowedConsoleErrors: /status of 409/ })`.
// It's one pattern rather than a list: Playwright reads a list given to test.use as a value
// followed by the fixture's options.
//
// Every test waits for its turn on this computer, which tests in another worktree may be using too
// (Decision 48). The speed tests have it to themselves, with `test.use({ alone: true })`.
//
// Every test also fails if its page sends a request that would leave this computer (AUTH-6),
// and the API's `request` is signed in as the test user.

import { test as base, expect, type Locator, type Page } from '@playwright/test'
import { LANGUAGE_KEY, type Language } from '../../frontend/src/lib/language'
import { LONGEST_WAIT_MS, takeTurn, type Turn } from '../../scripts/turns.mjs'
import { seed, TEST_USER } from './servers'

type Fixtures = {
  allowedConsoleErrors: RegExp | null
  consoleErrors: string[]
  outsideRequests: string[]
  waitForTurn: void
}

type WorkerFixtures = { alone: boolean; turn: Turn }

/** Waiting for a turn has a time limit of its own, so it never counts towards a test's. */
const WAIT = { auto: true, timeout: LONGEST_WAIT_MS + 60_000 } as const

/** For `test.use({ storageState: SIGNED_OUT })`: a browser where no one has signed in. */
export const SIGNED_OUT = { cookies: [], origins: [] }

const THIS_COMPUTER = new Set(['127.0.0.1', 'localhost', '[::1]'])

export const test = base.extend<Fixtures, WorkerFixtures>({
  alone: [false, { option: true, scope: 'worker' }],
  // The worker has its turn from before the first test's beforeAll until it ends, so that seeding is part of it.
  turn: [
    async ({ alone }, use) => {
      const turn = await takeTurn(alone ? 'alone' : 'shared')
      await use(turn)
      await turn.release()
    },
    { ...WAIT, scope: 'worker' },
  ],
  // Between two tests, another worktree's turn to have the computer to itself can come.
  waitForTurn: [
    async ({ turn }, use) => {
      await turn.giveWay()
      await use()
    },
    WAIT,
  ],
  request: async ({ playwright, baseURL }, use) => {
    const signIn = await playwright.request.newContext({ baseURL })
    const reply = await signIn.post('/auth/v1/token?grant_type=password', { data: TEST_USER })
    expect(reply.ok(), `The test user's sign-in answered ${reply.status()}`).toBe(true)
    const { access_token: token } = (await reply.json()) as { access_token: string }
    await signIn.dispose()
    const request = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Authorization: `Bearer ${token}` } })
    await use(request)
    await request.dispose()
  },
  outsideRequests: [
    async ({ page }, use) => {
      const outside: string[] = []
      page.on('request', (request) => {
        const url = new URL(request.url())
        if (/^(https?|wss?):$/.test(url.protocol) && !THIS_COMPUTER.has(url.hostname)) outside.push(request.url())
      })
      await use(outside)
      expect(outside, 'The page sent requests that would leave this computer').toEqual([])
    },
    { auto: true },
  ],
  allowedConsoleErrors: [null, { option: true }],
  consoleErrors: [
    async ({ page, allowedConsoleErrors }, use) => {
      const errors: string[] = []
      page.on('console', (message) => {
        if (message.type() !== 'error') return
        const text = message.text()
        if (!allowedConsoleErrors?.test(text)) errors.push(text)
      })
      page.on('pageerror', (error) => errors.push(`Uncaught: ${error.message}`))
      await use(errors)
      expect(errors, 'The browser logged console errors').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** Puts the sample data back. Files that change data call it first. */
export function reseed() {
  seed('normal')
}

/** The key the app keeps the colour mode under, in the browser's storage (GEN-6). */
export const THEME_KEY = 'accountable-theme'

/** Opens every page of this test in dark mode, as if it had been chosen on an earlier visit. A
 * choice made during the test still counts: this only fills in a missing one. */
export function openInDarkMode(page: Page) {
  return page.addInitScript((key) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, 'dark')
  }, THEME_KEY)
}

/** Opens every page of this test in a language, as if it had been chosen on an earlier visit. A choice made during the
 * test still counts: this only fills in a missing one. */
export function openInLanguage(page: Page, language: Language) {
  return page.addInitScript(
    ([key, value]) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value)
    },
    [LANGUAGE_KEY, language] as const,
  )
}

/** A message in the corner of the page, such as "Contact added". */
export function toast(page: Page, text: string) {
  return page.getByRole('region', { name: /^(Notifications|Meldingen|Notificaciones)/ }).getByText(text, { exact: true })
}

/** "1 deal", "3 deals": the counts in the delete questions. */
export function count(n: number, one: string, many = `${one}s`) {
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`
}

/** Presses the down arrow until `item` of the open menu has the focus. Radix moves the focus in a
 * timer, so each press waits for the last one to have moved it. */
export async function arrowDownTo(page: Page, item: Locator) {
  const focused = page.locator(':focus')
  while (!(await item.evaluate((element) => element === document.activeElement))) {
    const before = await focused.textContent()
    await page.keyboard.press('ArrowDown')
    await expect(focused).not.toHaveText(before ?? '')
  }
}

/** Presses Tab until `target` has the focus, as someone with only a keyboard would. */
export async function tabTo(page: Page, target: Locator, most = 80) {
  for (let i = 0; i < most; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return
    await page.keyboard.press('Tab')
  }
  throw new Error(`Tab never reached ${target}`)
}

// --- The pipeline board -------------------------------------------------------------------

/** A board column, found by its stage's name, such as "Qualified". */
export function boardColumn(page: Page, stage: string) {
  return page.getByRole('region', { name: stage, exact: true })
}

/** The ids of a column's cards, top to bottom. */
export function cardIds(page: Page, stage: string): Promise<number[]> {
  return boardColumn(page, stage)
    .locator('a[data-deal]')
    .evaluateAll((links) => links.map((link) => Number((link as HTMLElement).dataset.deal)))
}

/** A card, by its deal's id. */
export function card(page: Page, dealId: number) {
  return page.locator(`li:has(> div a[data-deal="${dealId}"])`)
}

/** The deal's link on its card: the card's drag handle. */
export function cardLink(page: Page, dealId: number) {
  return page.locator(`a[data-deal="${dealId}"]`)
}

/** What a screen reader last heard about a drag. */
export function dragAnnouncement(page: Page) {
  return page.locator('[id^="DndLiveRegion"]')
}

/** Drags a card with the mouse onto `target`: its upper half drops the card before it, its
 * lower half after it. dnd-kit needs several small moves, as a hand makes, to follow. */
export async function dragCard(page: Page, from: Locator, target: Locator, half: 'upper' | 'lower' = 'upper') {
  await from.scrollIntoViewIfNeeded()
  await target.scrollIntoViewIfNeeded()
  const start = (await from.boundingBox())!
  const end = (await target.boundingBox())!
  const grab = { x: start.x + 40, y: start.y + 12 }
  // The lifted card's top edge, 12 px above the pointer, lands a little inside the target.
  const drop = { x: end.x + 40, y: end.y + 12 + (half === 'upper' ? 4 : end.height / 2 + 12) }
  await page.mouse.move(grab.x, grab.y)
  await page.mouse.down()
  await page.mouse.move(grab.x, grab.y + 8, { steps: 2 })
  await page.mouse.move(drop.x, drop.y, { steps: 16 })
  await page.mouse.move(drop.x, drop.y + 1, { steps: 2 })
  await page.mouse.up()
}

/** Opens the search with its keys, ready to type in. */
export async function openSearch(page: Page) {
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('dialog', { name: 'Search' }).getByRole('combobox')).toBeFocused()
  // In development React puts the dialog on the page twice. Radix ends the first one in a timer, which gives its field the
  // focus again and selects what's in it, so a letter typed before that, sooner than a person could, is replaced by the
  // next one. This timer runs after that one.
  await page.evaluate(() => new Promise((done) => setTimeout(done)))
}

/** Picks a card up with Space and presses the arrow keys, each of which must move it. `pickedUp` is what a screen
 * reader hears once it's picked up, in the page's language. */
export async function pickUpAndMove(page: Page, dealId: number, keys: string[], pickedUp = /^Picked up /) {
  const said = dragAnnouncement(page)
  await cardLink(page, dealId).focus()
  await page.keyboard.press('Space')
  await expect(said).toHaveText(pickedUp)
  // dnd-kit starts listening for the arrow keys in a timer it sets as it picks the card up, so a
  // key pressed at once, sooner than a person could, does nothing. This timer runs after that one.
  await page.evaluate(() => new Promise((done) => setTimeout(done)))
  for (const key of keys) {
    const before = await said.textContent()
    await page.keyboard.press(key)
    // Each step waits until the board has made room, as a person would.
    await expect(said).not.toHaveText(before ?? '')
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  }
}

/** Picks a card up with Space, moves it with the arrow keys and drops it with Space. */
export async function moveByKeyboard(page: Page, dealId: number, keys: string[]) {
  await pickUpAndMove(page, dealId, keys)
  await page.keyboard.press('Space')
}
