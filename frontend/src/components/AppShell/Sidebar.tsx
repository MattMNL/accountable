import { Building2, CircleDollarSign, LayoutDashboard, Package, SquareKanban, Users } from 'lucide-react'
import { useLayoutEffect, useRef, type FocusEvent } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { useText } from '../../lib/language'
import { useScreen } from '../../lib/screen'
import { useIsKeyboardOpen } from '../visibleArea'
import styles from './AppShell.module.css'

const LINKS = [
  { to: '/', page: 'dashboard', icon: LayoutDashboard, end: true },
  { to: '/pipeline', page: 'pipeline', icon: SquareKanban, end: false },
  { to: '/deals', page: 'deals', icon: CircleDollarSign, end: false },
  { to: '/contacts', page: 'contacts', icon: Users, end: false },
  { to: '/organizations', page: 'organizations', icon: Building2, end: false },
  { to: '/products', page: 'products', icon: Package, end: false },
] as const

/** The wordmark and the main links (NAV-1): a sidebar on a computer, a rail on a tablet and a tab bar
 * at the bottom on a phone. It's one set of links, first on the page, and the CSS moves it. The tab bar goes away while
 * the on-screen keyboard is open. */
export function Sidebar() {
  const t = useText()
  const barRef = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const layout = useScreen()
  const isKeyboardOpen = useIsKeyboardOpen()
  useLayoutEffect(() => {
    const bar = barRef.current
    if (layout !== 'phone' || !bar) return
    showOpenTab(bar)
    // Again when the bar or a name changes width, as when the phone is turned, the language changes or the font arrives.
    const observer = new ResizeObserver(() => showOpenTab(bar))
    for (const element of [bar, ...bar.querySelectorAll('a')]) observer.observe(element)
    return () => observer.disconnect()
  }, [pathname, layout])

  /** The browser leaves a tab that's partly in view where it is, so the bar brings it in itself (A11Y-2). */
  function handleFocus({ currentTarget, target }: FocusEvent<HTMLElement>) {
    if (layout === 'phone') showTab(currentTarget, target)
  }

  return (
    <aside ref={barRef} className={styles.sidebar} data-keyboard={isKeyboardOpen || undefined} onFocus={handleFocus}>
      <Link to="/" className={styles.wordmark}>
        Accountable
      </Link>
      <nav className={styles.nav} aria-label={t('pages.main')}>
        {LINKS.map(({ to, page, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={styles.navLink}>
            <Icon size={18} aria-hidden="true" />
            <span>{t(`pages.${page}`)}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}

/** How far the ring of the focus reaches outside a tab, in px: `:focus-visible` in `global.css`. */
const FOCUS_RING = 4

function showOpenTab(bar: HTMLElement) {
  const tab = bar.querySelector('[aria-current="page"]')
  if (tab) showTab(bar, tab)
}

/** Scrolls the tab bar sideways, on a phone too narrow for all six names, until a tab is whole, with room for its
 * ring (NAV-1). It moves the bar itself, because `scrollIntoView` could move the page too. */
function showTab(bar: HTMLElement, tab: Element) {
  const { left, right } = tab.getBoundingClientRect()
  const view = bar.getBoundingClientRect()
  if (left - FOCUS_RING < view.left) bar.scrollLeft += left - FOCUS_RING - view.left
  else if (right + FOCUS_RING > view.right) bar.scrollLeft += right + FOCUS_RING - view.right
}
