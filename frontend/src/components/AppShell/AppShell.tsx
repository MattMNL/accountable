import { useCallback, useState } from 'react'
import { Outlet } from 'react-router'
import { GlobalSearch } from '../../features/search/GlobalSearch'
import { ServerDownBanner } from '../ServerDownBanner'
import styles from './AppShell.module.css'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

export function AppShell() {
  const [searching, setSearching] = useState(false)
  const openSearch = useCallback(() => setSearching(true), [])
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className={styles.app}>
        <Sidebar />
        <div className={styles.content}>
          <ServerDownBanner />
          <TopBar onSearch={openSearch} />
          <main id="main" tabIndex={-1} className={styles.main}>
            <Outlet />
          </main>
        </div>
      </div>
      <GlobalSearch open={searching} onOpenChange={setSearching} />
    </>
  )
}
