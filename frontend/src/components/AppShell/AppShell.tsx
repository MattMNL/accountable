import { useCallback, useState, type ComponentType } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useText } from '../../lib/language'
import { useStartAtTop } from '../../lib/useStartAtTop'
import { PageErrorBoundary } from '../PageErrorBoundary'
import { ServerDownBanner } from '../ServerDownBanner'
import styles from './AppShell.module.css'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

type Props = {
  /** The search that the bar at the top opens (SRCH-1). It knows the areas' records, so App.tsx gives it. */
  Search: ComponentType<{ open: boolean; onOpenChange: (open: boolean) => void }>
}

export function AppShell({ Search }: Props) {
  const t = useText()
  const [searching, setSearching] = useState(false)
  const openSearch = useCallback(() => setSearching(true), [])
  return (
    <>
      <a className="skip-link" href="#main">
        {t('pages.skipToContent')}
      </a>
      <div className={styles.app}>
        <Sidebar />
        <div className={styles.content}>
          <ServerDownBanner />
          <TopBar onSearch={openSearch} />
          <main id="main" tabIndex={-1} className={styles.main}>
            <CurrentPage />
          </main>
        </div>
      </div>
      <Search open={searching} onOpenChange={setSearching} />
    </>
  )
}

/** The open page. Going to another page clears a page that failed (Decision 22). It reads the
 * address here, so a change of address doesn't draw the whole shell again. */
function CurrentPage() {
  const { pathname } = useLocation()
  useStartAtTop()
  return (
    <PageErrorBoundary resetKey={pathname}>
      <Outlet />
    </PageErrorBoundary>
  )
}
