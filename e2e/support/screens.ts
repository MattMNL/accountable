// The screens the phone's and the tablet's layouts are tested at (GEN-3), and what a finger does
// that Playwright has no call for: a swipe, and a press and hold.

import type { Locator, Page } from '@playwright/test'

export const SCREENS = {
  /** An iPhone with Safari's text at 200%, which only the tests in large-text.spec.ts use. */
  'a phone with large text': { width: 195, height: 357 },
  'a small phone': { width: 320, height: 568 },
  'a phone': { width: 390, height: 844 },
  'a turned phone': { width: 844, height: 390 },
  'a small tablet': { width: 768, height: 1024 },
  'a tablet': { width: 820, height: 1180 },
  'a turned tablet': { width: 1180, height: 820 },
  /** An iPad Pro turned sideways, which gets the desktop's layout by touch (Decision 40). */
  'a large tablet, turned': { width: 1366, height: 1024 },
} as const

export type ScreenName = keyof typeof SCREENS

export const PHONES = ['a small phone', 'a phone', 'a turned phone'] as const satisfies readonly ScreenName[]
export const TABLETS = ['a small tablet', 'a tablet', 'a turned tablet'] as const satisfies readonly ScreenName[]

/** For `test.use(touchScreen('a phone'))`: a window of that size that's used by touch. */
export function touchScreen(name: ScreenName) {
  return { viewport: SCREENS[name], hasTouch: true }
}

type Point = { x: number; y: number }

/** How long a finger holds a card before it picks it up is 250 ms, so this is safely longer. */
const HOLD_MS = 400
const STEPS = 14

async function moveFinger(page: Page, from: Point, to: Point, { hold }: { hold: boolean }) {
  const browser = await page.context().newCDPSession(page)
  await browser.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
  if (hold) await page.waitForTimeout(HOLD_MS)
  for (let step = 1; step <= STEPS; step++) {
    const at = { x: from.x + ((to.x - from.x) * step) / STEPS, y: from.y + ((to.y - from.y) * step) / STEPS }
    await browser.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at] })
    await page.waitForTimeout(16)
  }
  await browser.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await browser.detach()
}

async function middleOf(target: Locator): Promise<Point> {
  await target.scrollIntoViewIfNeeded()
  const box = (await target.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Swipes from the middle of something, as to scroll. */
export async function swipe(page: Page, from: Locator, by: Point) {
  const start = await middleOf(from)
  await moveFinger(page, start, { x: start.x + by.x, y: start.y + by.y }, { hold: false })
}

/** Presses and holds something, then drags it so that it covers `target`. */
export async function holdAndDrag(page: Page, from: Locator, target: Locator) {
  const start = await middleOf(from)
  const end = await middleOf(target)
  await moveFinger(page, start, end, { hold: true })
}
