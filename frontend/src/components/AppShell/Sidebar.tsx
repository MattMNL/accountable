import { Building2, CircleDollarSign, LayoutDashboard, SquareKanban, Users } from 'lucide-react'
import { Link, NavLink } from 'react-router'
import styles from './AppShell.module.css'
import { ThemeSwitch } from './ThemeSwitch'

const LINKS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/pipeline', label: 'Pipeline', icon: SquareKanban, end: false },
  { to: '/deals', label: 'Deals', icon: CircleDollarSign, end: false },
  { to: '/contacts', label: 'Contacts', icon: Users, end: false },
  { to: '/organizations', label: 'Organizations', icon: Building2, end: false },
]

/** The wordmark and the main links (NAV-1), with the dark mode switch at the foot (NAV-4). */
export function Sidebar() {
  return (
    <aside className={styles.sidebar}>
      <Link to="/" className={styles.wordmark}>
        Accountable
      </Link>
      <nav className={styles.nav} aria-label="Main">
        {LINKS.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={styles.navLink}>
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <ThemeSwitch />
    </aside>
  )
}
