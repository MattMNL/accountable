import { Building2, CircleDollarSign, LayoutDashboard, Package, SquareKanban, Users } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { useText } from '../../lib/language'
import { useScreen } from '../../lib/screen'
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
 * at the bottom on a phone. It's one set of links, first on the page, and the CSS moves it. */
export function Sidebar() {
  const t = useText()
  const barRef = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const layout = useScreen()
  useLayoutEffect(() => {
    const bar = barRef.current
    if (layout !== 'phone' || !bar) return
    showOpenTab(bar)
    // Again when the bar or a name changes width, as when the phone is turned, the language changes or the font arrives.
    const observer = new ResizeObserver(() => showOpenTab(bar))
    for (const element of [bar, ...bar.querySelectorAll('a')]) observer.observe(element)
    return () => observer.disconnect()
  }, [pathname, layout])

  return (
    <aside ref={barRef} className={styles.sidebar}>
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

/** Scrolls the tab bar sideways, on a phone too narrow for all six names, until the open page's tab is whole (NAV-1).
 * It moves the bar itself, because `scrollIntoView` could move the page too. */
function showOpenTab(bar: HTMLElement) {
  const tab = bar.querySelector('[aria-current="page"]')?.getBoundingClientRect()
  if (!tab) return
  const view = bar.getBoundingClientRect()
  if (tab.left < view.left) bar.scrollLeft += tab.left - view.left
  else if (tab.right > view.right) bar.scrollLeft += tab.right - view.right
}
