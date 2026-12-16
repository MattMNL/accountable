import { Search } from 'lucide-react'
import { isMac } from '../../lib/platform'
import styles from './AppShell.module.css'

export function TopBar({ onSearch }: { onSearch?: () => void }) {
  return (
    <header className={styles.topbar}>
      <button
        type="button"
        className={styles.search}
        onClick={onSearch}
        aria-keyshortcuts={isMac() ? 'Meta+K' : 'Control+K'}
      >
        <Search size={16} aria-hidden="true" />
        <span>Search organizations, contacts and deals</span>
        <kbd aria-hidden="true">{isMac() ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
    </header>
  )
}
