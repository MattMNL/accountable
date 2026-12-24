import { Search } from 'lucide-react'
import { Trans } from 'react-i18next'
import { useText } from '../../lib/language'
import { isMac } from '../../lib/platform'
import styles from './AppShell.module.css'
import { UserMenu } from './UserMenu'

/** The global search field (SRCH-1), which just says "Search" on a phone, and the user menu at the
 * right (NAV-4). */
export function TopBar({ onSearch }: { onSearch?: () => void }) {
  useText()
  return (
    <header className={styles.topbar}>
      <button type="button" className={styles.search} onClick={onSearch} aria-keyshortcuts={isMac() ? 'Meta+K' : 'Control+K'}>
        <Search size={16} aria-hidden="true" />
        <span>
          <Trans i18nKey="search.field" components={{ kinds: <span className={styles.searchKinds} /> }} />
        </span>
        <kbd aria-hidden="true">{isMac() ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <UserMenu />
    </header>
  )
}
