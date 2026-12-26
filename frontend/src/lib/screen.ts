// Which of the three layouts the window gets: the phone's, the tablet's or the desktop's
// (Decision 38). CSS does nearly all of it, with these same queries written out, because a media
// query can't read a variable; styles/breakpoints.test.ts checks that they match. This module is
// for the few places that draw something different, such as cards in place of a table.

import { useSyncExternalStore } from 'react'

/** The layout a window gets. */
export type Layout = 'phone' | 'tablet' | 'desktop'

/** Every media query about the window's size, in this module and in the CSS. A phone keeps its
 * layout when it's turned, because it's then under 500 px tall. */
export const SCREEN_QUERIES = {
  phone: '(width < 768px), (width < 1280px) and (height < 500px)',
  /** A phone held upright, too narrow for two figures or twelve months side by side. */
  uprightPhone: '(width < 500px)',
  /** Narrower than any phone, as a phone with its text at 200% makes the page. */
  largeText: '(width < 320px)',
  tablet: '(768px <= width < 1280px) and (height >= 500px)',
  phoneAndTablet: '(width < 1280px)',
} as const

type ScreenQuery = keyof typeof SCREEN_QUERIES

/** Whether the window fits a query now. A browser that can't tell gets the desktop's layout. */
function fits(query: ScreenQuery): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(SCREEN_QUERIES[query]).matches
}

function subscribe(listener: () => void) {
  if (typeof window.matchMedia !== 'function') return () => {}
  const queries = Object.values(SCREEN_QUERIES).map((query) => window.matchMedia(query))
  for (const query of queries) query.addEventListener('change', listener)
  return () => {
    for (const query of queries) query.removeEventListener('change', listener)
  }
}

function currentLayout(): Layout {
  if (fits('phone')) return 'phone'
  return fits('tablet') ? 'tablet' : 'desktop'
}

/** The window's layout, kept up to date as the window changes or the device is turned. */
export function useScreen(): Layout {
  return useSyncExternalStore(subscribe, currentLayout)
}

/** Whether this is a phone held upright, where the charts name fewer months (DASH-2, DASH-3). */
export function useIsUprightPhone(): boolean {
  return useSyncExternalStore(subscribe, () => fits('uprightPhone'))
}

/** Whether this is a phone with its text enlarged, where the charts name fewer months still. */
export function useIsLargeText(): boolean {
  return useSyncExternalStore(subscribe, () => fits('largeText'))
}
