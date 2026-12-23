import { Search } from 'lucide-react'
import { isMac } from '../../lib/platform'
import styles from './AppShell.module.css'
import { UserMenu } from './UserMenu'

/** The global search field (SRCH-1), which just says "Search" on a phone, and the user menu at the
 * right (NAV-4). */
export function TopBar({ onSearch }: { onSearch?: () => void }) {
  return (
    <header className={styles.topbar}>
      <button type="button" className={styles.search} onClick={onSearch} aria-keyshortcuts={isMac() ? 'Meta+K' : 'Control+K'}>
        <Search size={16} aria-hidden="true" />
        <span>
          Search <span className={styles.searchKinds}>organizations, contacts and deals</span>
        </span>
        <kbd aria-hidden="true">{isMac() ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <UserMenu />
    </header>
  )
}
