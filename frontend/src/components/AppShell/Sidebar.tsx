import { Building2, CircleDollarSign, LayoutDashboard, SquareKanban, Users } from 'lucide-react'
import { Link, NavLink } from 'react-router'
import { useText } from '../../lib/language'
import { useIsKeyboardOpen } from '../visibleArea'
import styles from './AppShell.module.css'

const LINKS = [
  { to: '/', page: 'dashboard', icon: LayoutDashboard, end: true },
  { to: '/pipeline', page: 'pipeline', icon: SquareKanban, end: false },
  { to: '/deals', page: 'deals', icon: CircleDollarSign, end: false },
  { to: '/contacts', page: 'contacts', icon: Users, end: false },
  { to: '/organizations', page: 'organizations', icon: Building2, end: false },
] as const

/** The wordmark and the main links (NAV-1): a sidebar on a computer, a rail on a tablet and a tab bar
 * at the bottom on a phone. It's one set of links, first on the page, and the CSS moves it. The tab bar goes away while
 * the on-screen keyboard is open. */
export function Sidebar() {
  const t = useText()
  const isKeyboardOpen = useIsKeyboardOpen()
  return (
    <aside className={styles.sidebar} data-keyboard={isKeyboardOpen || undefined}>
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
