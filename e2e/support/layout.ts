// What's measured on a page to see that everything fits (GEN-3): whatever scrolls sideways, is cut off or ends under
// the tab bar. layout.spec.ts uses it in English, and language.spec.ts in the other languages.

import type { Page } from '@playwright/test'

/** Whatever scrolls sideways: the page itself, or any box inside it. The board, the box that
 * holds the pipeline's columns, is meant to. So is the tab bar, on a phone too narrow for all six names:
 * `tabBarMay` allows it (NAV-1). */
export function sidewaysScrollers(page: Page, { tabBarMay = false } = {}) {
  return page.evaluate((tabBarMay) => {
    const found: string[] = []
    const root = document.scrollingElement!
    if (root.scrollWidth > root.clientWidth + 1) found.push(`the page (${root.scrollWidth} px in ${root.clientWidth} px)`)
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      const { overflowX } = getComputedStyle(el)
      if (overflowX !== 'auto' && overflowX !== 'scroll') continue
      if (el.scrollWidth <= el.clientWidth + 1) continue
      if (el.querySelector(':scope > section[data-stage]')) continue
      if (tabBarMay && el.matches('aside')) continue
      found.push(`${el.tagName.toLowerCase()}.${el.className} (${el.scrollWidth} px in ${el.clientWidth} px)`)
    }
    return found
  }, tabBarMay)
}

/** The names of the tabs that aren't in view whole, in the phone's tab bar (NAV-1). */
export function tabsOutOfView(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('nav a')]
      .filter((tab) => {
        const { left, right } = tab.getBoundingClientRect()
        return left < -0.5 || right > window.innerWidth + 0.5
      })
      .map((tab) => tab.innerText),
  )
}

/** The table headings whose words or sort icon reach outside their cell's padding, on either side. */
export function crampedHeadings(page: Page) {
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

/** The phone numbers in the page's table that are split over two lines, which makes them hard to read. */
export function splitPhoneNumbers(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('main td')]
      .filter((cell) => /^\+[\d -]+$/.test(cell.innerText.trim()))
      .filter((cell) => {
        const range = document.createRange()
        range.selectNodeContents(cell)
        return new Set([...range.getClientRects()].map((line) => Math.round(line.bottom))).size > 1
      })
      .map((cell) => cell.innerText),
  )
}

/** The amounts and percentages whose sign stands too far from the number: "$ 48.500" with a space as wide as a digit,
 * where a space in ordinary text is about a third of that. */
export function wideSpaces(page: Page) {
  return page.evaluate(async () => {
    await document.fonts.ready
    const wide: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const node = walker.currentNode
      const text = node.textContent ?? ''
      const at = text.search(/(?<=\$)\u00a0(?=\d)|(?<=\d)\u00a0(?=[$%])/)
      if (at < 0 || !node.parentElement) continue
      const space = document.createRange()
      space.setStart(node, at)
      space.setEnd(node, at + 1)
      const size = parseFloat(getComputedStyle(node.parentElement).fontSize)
      if (space.getBoundingClientRect().width > size * 0.3) wide.push(text)
    }
    return wide
  })
}

/** The text in the page's tables, follow-ups and recent activity that's cut off, sideways or
 * after its last line. */
export function cutOffText(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('main :is(td, td > div, li p)')]
      .filter((el) => !el.closest('[aria-hidden="true"]') && getComputedStyle(el).display !== 'inline')
      .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
      .map((el) => el.innerText),
  )
}

/** The words on the page, or in an open dialog, that can't be read in full: they reach outside the
 * window or outside a box that hides what doesn't fit. A dropdown's words are measured, because the
 * browser cuts them off without saying so. The search's own label is one that cmdk
 * keeps hidden. Whatever's in the board can be scrolled to, but a phone's one stage can't. So can a tab, in a tab bar
 * that scrolls: `sidewaysScrollers` says where it does. `part` leaves out the rest of the page. */
export function unreadableText(page: Page, part: 'body' | 'main' = 'body') {
  return page.evaluate((part) => {
    const root: Element = document.querySelector('[role="dialog"], [role="alertdialog"]') ?? document.querySelector(part)!
    const isBoard = document.querySelectorAll('section[data-stage]').length > 1
    const tabBar = document.querySelector('aside')
    const barScrolls = tabBar !== null && tabBar.scrollWidth > tabBar.clientWidth + 1
    const SKIPPED = `.sr-only, [cmdk-label], [hidden], [aria-hidden="true"], script, style, noscript, select${isBoard ? ', [data-stage]' : ''}${barScrolls ? ', aside' : ''}`

    /** The boxes around some words, up to the root. */
    const boxesAround = (element: Element): Element[] =>
      element === root || !element.parentElement ? [] : [element, ...boxesAround(element.parentElement)]

    const cutsOff = (box: Element, words: DOMRect) => {
      const { overflowX, overflowY } = getComputedStyle(box)
      const edge = box.getBoundingClientRect()
      const sideways = /hidden|clip/.test(overflowX) && (words.left < edge.left - 1 || words.right > edge.right + 1)
      const upright = /hidden|clip/.test(overflowY) && (words.top < edge.top - 1 || words.bottom > edge.bottom + 1)
      return sideways || upright
    }

    const problemWith = (node: Node): string[] => {
      const parent = node.parentElement
      const text = node.textContent?.trim()
      if (!parent || !text || parent.closest(SKIPPED)) return []
      const range = document.createRange()
      range.selectNodeContents(node)
      const words = range.getBoundingClientRect()
      if (words.width === 0) return []
      if (words.left < -1 || words.right > window.innerWidth + 1) return [`"${text}" reaches outside the window`]
      return boxesAround(parent).some((box) => cutsOff(box, words)) ? [`"${text}" is cut off`] : []
    }

    const pen = document.createElement('canvas').getContext('2d')!
    const isDropdownCut = (select: HTMLSelectElement) => {
      const style = getComputedStyle(select)
      pen.font = style.font
      const room = select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      return pen.measureText(select.selectedOptions[0]?.text ?? '').width > room + 1
    }

    const nodes: Node[] = []
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) nodes.push(walker.currentNode)
    const dropdowns = [...root.querySelectorAll('select')].filter(isDropdownCut)
    return [...nodes.flatMap(problemWith), ...dropdowns.map((select) => `"${select.selectedOptions[0]?.text}" is cut off in its dropdown`)]
  }, part)
}

/** What the tab bar covers once the page is scrolled to its end. */
export function underTheTabBar(page: Page) {
  return page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight)
    const bar = document.querySelector('nav')!.getBoundingClientRect()
    return [...document.querySelectorAll<HTMLElement>('main *')]
      .filter((element) => !element.closest('.sr-only, [aria-hidden="true"]') && element.getBoundingClientRect().height > 0)
      .filter((element) => element.getBoundingClientRect().bottom > bar.top + 1)
      .map((element) => `${element.tagName.toLowerCase()} "${element.textContent?.trim().slice(0, 40)}"`)
  })
}

/** The pipeline's stages whose name, count and button don't fit between the edges of their column. */
export function crampedStages(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('section[data-stage] header')]
      .filter((head) => {
        const { paddingLeft, paddingRight } = getComputedStyle(head)
        const box = head.getBoundingClientRect()
        return [...head.querySelectorAll('*')].some((element) => {
          const { left, right, width } = element.getBoundingClientRect()
          return width > 1 && (left < box.left + parseFloat(paddingLeft) - 1 || right > box.right - parseFloat(paddingRight) + 1)
        })
      })
      .map((head) => head.innerText),
  )
}

/** The buttons, links and choices whose words reach outside them, such as a long stage name on a small phone's button. */
export function spillingButtons(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, a, [role="radio"], fieldset label > span')]
      .filter((element) => getComputedStyle(element).display !== 'inline' && element.getBoundingClientRect().width > 1)
      .filter((element) => {
        const box = element.getBoundingClientRect()
        const { paddingLeft, paddingRight } = getComputedStyle(element)
        const range = document.createRange()
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
        while (walker.nextNode()) {
          if (walker.currentNode.parentElement?.closest('.sr-only')) continue
          range.selectNodeContents(walker.currentNode)
          const words = range.getBoundingClientRect()
          // Nothing drawn, such as the space between an icon and a word
          if (words.width === 0) continue
          if (words.left < box.left + parseFloat(paddingLeft) - 1 || words.right > box.right - parseFloat(paddingRight) + 1) return true
        }
        return false
      })
      .map((element) => element.innerText),
  )
}

/** The words in the page's main part, the charts' included, or in an open dialog, that lie over other words.
 * A form scrolls behind its buttons, which stay in view, so those two aren't compared. */
export function overlappingText(page: Page) {
  return page.evaluate(() => {
    type Line = { text: string; node: Node; stuck: Element | null; left: number; right: number; top: number; bottom: number }
    const lines: Line[] = []
    const stuckTo = (element: Element | null): Element | null =>
      !element || getComputedStyle(element).position === 'sticky' ? element : stuckTo(element.parentElement)
    const walker = document.createTreeWalker(
      document.querySelector('[role="dialog"], [role="alertdialog"]') ?? document.querySelector('main')!,
      NodeFilter.SHOW_TEXT,
    )
    while (walker.nextNode()) {
      const node = walker.currentNode
      const text = node.textContent?.trim()
      if (!text || node.parentElement?.closest('.sr-only, title, desc')) continue
      const stuck = stuckTo(node.parentElement)
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const { left, right, top, bottom, width } of range.getClientRects()) {
        if (width > 1) lines.push({ text, node, stuck, left, right, top, bottom })
      }
    }
    // A line's box is a little taller than its letters, so two lines close together share a few pixels.
    const isOver = (a: Line, b: Line) => {
      const across = Math.min(a.right, b.right) - Math.max(a.left, b.left)
      const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      return across > 1 && down > 0.35 * Math.min(a.bottom - a.top, b.bottom - b.top)
    }
    return lines.flatMap((a, index) =>
      lines
        .slice(index + 1)
        .filter((b) => a.node !== b.node && a.stuck === b.stuck && isOver(a, b))
        .map((b) => `"${a.text}" and "${b.text}"`),
    )
  })
}

/** The amounts that are split over two lines, in any language: "$48,500", "$ 48.500" and "48.500 $". */
export function splitAmounts(page: Page) {
  return page.evaluate(() => {
    const split: string[] = []
    const walker = document.createTreeWalker(
      document.querySelector('[role="dialog"], [role="alertdialog"]') ?? document.querySelector('main')!,
      NodeFilter.SHOW_TEXT,
    )
    while (walker.nextNode()) {
      const node = walker.currentNode
      if (node.parentElement?.closest('.sr-only, title, desc')) continue
      for (const amount of (node.textContent ?? '').matchAll(/\$\s?\d[\d.,]*|\d[\d.,]*\s\$/g)) {
        const range = document.createRange()
        range.setStart(node, amount.index)
        range.setEnd(node, amount.index + amount[0].length)
        const lines = new Set([...range.getClientRects()].filter(({ width }) => width > 0).map(({ bottom }) => Math.round(bottom)))
        if (lines.size > 1) split.push(amount[0])
      }
    }
    return split
  })
}

/** The words of up to 14 letters that are broken over two lines without a hyphen, such as a name with room for one
 * letter on a line. An email or a web address may break anywhere. */
export function brokenWords(page: Page) {
  return page.evaluate(() => {
    const broken: string[] = []
    const walker = document.createTreeWalker(
      document.querySelector('[role="dialog"], [role="alertdialog"]') ?? document.querySelector('main')!,
      NodeFilter.SHOW_TEXT,
    )
    while (walker.nextNode()) {
      const node = walker.currentNode
      const parent = node.parentElement
      if (!parent || parent.closest('.sr-only, title, desc') || getComputedStyle(parent).hyphens === 'auto') continue
      for (const word of (node.textContent ?? '').matchAll(/(?<!\S)\p{L}{2,14}(?!\S)/gu)) {
        const range = document.createRange()
        range.setStart(node, word.index)
        range.setEnd(node, word.index + word[0].length)
        const lines = new Set([...range.getClientRects()].filter(({ width }) => width > 0).map(({ bottom }) => Math.round(bottom)))
        if (lines.size > 1) broken.push(word[0])
      }
    }
    return broken
  })
}
