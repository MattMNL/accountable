import { useEffect, type RefObject } from 'react'
import { useNavigate } from 'react-router'

/** Long lists link with plain <a href> elements, and one listener on the list sends their clicks
 * to the router, rather than router hooks in every row or card (PERF-1). A click with a modifier
 * key, or a middle click, is left to the browser, to open a new tab. `shown` attaches the
 * listener again once the list is drawn. */
export function useRouteLinks(ref: RefObject<HTMLElement | null>, selector: string, shown: boolean) {
  const navigate = useNavigate()
  useEffect(() => {
    const element = ref.current
    if (!element) return
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = (event.target as Element | null)?.closest?.(selector)
      const href = link?.getAttribute('href')
      if (!href) return
      event.preventDefault()
      navigate(href)
    }
    element.addEventListener('click', onClick)
    return () => element.removeEventListener('click', onClick)
  }, [ref, selector, navigate, shown])
}
