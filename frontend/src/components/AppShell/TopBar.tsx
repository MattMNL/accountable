import { Search } from 'lucide-react'
import { isMac } from '../../lib/platform'
import styles from './AppShell.module.css'
import { UserMenu } from './UserMenu'

/** The global search field (SRCH-1), and the user menu at the right (NAV-4). */
export function TopBar({ onSearch }: { onSearch?: () => void }) {
  return (
    <header className={styles.topbar}>
      <button type="button" className={styles.search} onClick={onSearch} aria-keyshortcuts={isMac() ? 'Meta+K' : 'Control+K'}>
        <Search size={16} aria-hidden="true" />
        <span>Search organizations, contacts and deals</span>
        <kbd aria-hidden="true">{isMac() ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <UserMenu />
    </header>
  )
}
