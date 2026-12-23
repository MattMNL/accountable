// A window of a chosen size for component tests. jsdom has no layout, so this answers the app's
// own media queries, as written in lib/screen.ts, by working them out for a width and a height.

import { act } from '@testing-library/react'
import { vi } from 'vitest'

type Size = { width: number; height: number }

const COMPARE: Record<string, (left: number, right: number) => boolean> = {
  '<': (left, right) => left < right,
  '<=': (left, right) => left <= right,
  '>': (left, right) => left > right,
  '>=': (left, right) => left >= right,
}

/** One part of a query, such as "width < 768px" or "768px <= width < 1280px". */
function partMatches(part: string, size: Size): boolean {
  const words = part.split(/\s+/)
  const values = words.map((word) => (word === 'width' || word === 'height' ? size[word] : Number.parseFloat(word)))
  const comparisons = words.flatMap((word, index) => (word in COMPARE ? [COMPARE[word]!(values[index - 1]!, values[index + 1]!)] : []))
  if (comparisons.length === 0) throw new Error(`The tests can't work out the media query "${part}".`)
  return comparisons.every(Boolean)
}

/** Whether a media query about the window's size fits a size. */
export function queryMatches(query: string, size: Size): boolean {
  return query.split(',').some((option) => [...option.matchAll(/\(([^)]+)\)/g)].every(([, part]) => partMatches(part!, size)))
}

/** Gives the window a size for the rest of the test, and returns a function that changes it while
 * the page is open. Queries about anything else, such as the device's theme, don't match. */
export function setWindowSize(width: number, height: number): (width: number, height: number) => void {
  let size: Size = { width, height }
  const listeners = new Set<() => void>()
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        get matches() {
          return /width|height/.test(query) && queryMatches(query, size)
        },
        media: query,
        addEventListener: (_event: string, listener: () => void) => listeners.add(listener),
        removeEventListener: (_event: string, listener: () => void) => listeners.delete(listener),
      }) as unknown as MediaQueryList,
  )
  return (newWidth, newHeight) => {
    size = { width: newWidth, height: newHeight }
    act(() => {
      for (const listener of [...listeners]) listener()
    })
  }
}

/** The sizes the tests use for a phone, a tablet and a computer. */
export const PHONE_SIZE = [390, 844] as const
export const TABLET_SIZE = [820, 1180] as const
export const DESKTOP_SIZE = [1280, 800] as const
