import { Unplug } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { serverStatus } from '../api/client'
import styles from './ServerDownBanner.module.css'

/** Shown while the server can't be reached (Decision 19). The next request that works hides it. */
export function ServerDownBanner() {
  const down = useSyncExternalStore(serverStatus.subscribe, serverStatus.isDown)
  if (!down) return null
  return (
    <div role="alert" className={styles.banner}>
      <Unplug size={20} aria-hidden="true" />
      <p>
        Accountable has stopped running. Start it again with <code>npm run dev</code>, then refresh this page.
      </p>
    </div>
  )
}
