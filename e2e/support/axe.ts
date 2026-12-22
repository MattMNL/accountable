// axe on a page, with WCAG 2.2 AA's rules (A11Y-1).

import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/**
 * Waits for the animations that end, such as a dialog fading in, so that axe measures the page
 * as people read it: partway through the fade the text is still see-through, and its contrast
 * lower. Endless ones, such as a skeleton's pulse, are left running.
 */
export async function animationsDone(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  )
}

export async function expectNoAxeProblems(page: Page, where: string) {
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
