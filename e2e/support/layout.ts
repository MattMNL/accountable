// What's measured on a page to see that everything fits (GEN-3): whatever scrolls sideways, is cut off or ends under
// the tab bar. layout.spec.ts uses it in English, and language.spec.ts in the other languages.

import type { Page } from '@playwright/test'

/** Whatever scrolls sideways: the page itself, or any box inside it. The board, the box that
 * holds the pipeline's columns, is meant to. */
export function sidewaysScrollers(page: Page) {
  return page.evaluate(() => {
    const found: string[] = []
    const root = document.scrollingElement!
    if (root.scrollWidth > root.clientWidth + 1) found.push(`the page (${root.scrollWidth} px in ${root.clientWidth} px)`)
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      const { overflowX } = getComputedStyle(el)
      if (overflowX !== 'auto' && overflowX !== 'scroll') continue
      if (el.scrollWidth <= el.clientWidth + 1) continue
      if (el.querySelector(':scope > section[data-stage]')) continue
      found.push(`${el.tagName.toLowerCase()}.${el.className} (${el.scrollWidth} px in ${el.clientWidth} px)`)
    }
    return found
  })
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
 * browser cuts them off without saying so. Whatever's in the board can be scrolled to. */
export function unreadableText(page: Page) {
  return page.evaluate(() => {
    const root: Element = document.querySelector('[role="dialog"], [role="alertdialog"]') ?? document.body
    const SKIPPED = '.sr-only, [hidden], [aria-hidden="true"], script, style, noscript, select, [data-stage]'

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
  })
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

/** The buttons and links whose words reach outside them, such as a long stage name on a small phone's button. */
export function spillingButtons(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, a, [role="radio"]')]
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
