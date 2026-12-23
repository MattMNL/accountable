import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/** Starts each page that a link opens at its top. The browser changes the address without leaving
 * the page, so it would otherwise stay as far down as the last page was. Back and Forward are left
 * to the browser, which goes to where you were (NAV-3). */
export function useStartAtTop() {
  const { pathname } = useLocation()
  const isBackOrForward = useNavigationType() === 'POP'
  const shownPath = useRef(pathname)
  useLayoutEffect(() => {
    if (shownPath.current === pathname) return
    shownPath.current = pathname
    if (!isBackOrForward) window.scrollTo(0, 0)
  }, [pathname, isBackOrForward])
}
