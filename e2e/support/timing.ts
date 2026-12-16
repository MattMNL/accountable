// Times how long the page takes to answer the user, measured in the browser: from the user's
// own input event to the first frame that shows the result. Playwright's own polling and its
// messages to the browser don't count.

import type { Page } from '@playwright/test'

/** Done when an element matching `selector` (and `text`) is on screen, or `count` of them are. */
export type Done = { selector: string; text?: string; count?: number }

type Perf = { start: number; end: number }

export async function timeIt(page: Page, act: () => Promise<unknown>, done: Done): Promise<number> {
  await page.evaluate(({ selector, text, count }) => {
    const w = window as unknown as { __perf: Perf }
    w.__perf = { start: 0, end: 0 }
    const pattern = text ? new RegExp(text) : null
    // Each key or press starts the clock again, so it runs from the last one.
    const mark = () => {
      if (!w.__perf.end) w.__perf.start = performance.now()
    }
    for (const type of ['pointerdown', 'keydown', 'input']) window.addEventListener(type, mark, { capture: true })
    const shown = () => {
      const found = [...document.querySelectorAll(selector)].filter((el) => !pattern || pattern.test(el.textContent ?? ''))
      return count === undefined ? found.length > 0 : found.length >= count
    }
    const observer = new MutationObserver(() => {
      if (!w.__perf.start || w.__perf.end || !shown()) return
      observer.disconnect()
      requestAnimationFrame(() => {
        w.__perf.end = performance.now()
        for (const type of ['pointerdown', 'keydown', 'input']) window.removeEventListener(type, mark, { capture: true })
      })
    })
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true })
  }, done)
  await act()
  await page.waitForFunction(() => (window as unknown as { __perf: Perf }).__perf.end > 0, null, { timeout: 15_000 })
  return page.evaluate(() => {
    const perf = (window as unknown as { __perf: Perf }).__perf
    return Math.round(perf.end - perf.start)
  })
}
