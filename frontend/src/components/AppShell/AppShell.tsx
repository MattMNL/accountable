import { useCallback, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { GlobalSearch } from '../../features/search/GlobalSearch'
import { useText } from '../../lib/language'
import { useStartAtTop } from '../../lib/useStartAtTop'
import { PageErrorBoundary } from '../PageErrorBoundary'
import { ServerDownBanner } from '../ServerDownBanner'
import styles from './AppShell.module.css'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

export function AppShell() {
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
      <GlobalSearch open={searching} onOpenChange={setSearching} />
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
