import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './EmptyState.module.css'

/** "No deals yet." with the Add button, or "No contacts match "smith"." */
export function EmptyState({ message, children, compact = false }: { message: string; children?: ReactNode; compact?: boolean }) {
  return (
    <div className={cx(styles.empty, compact && styles.compact)}>
      <p className={styles.message}>{message}</p>
      {children}
    </div>
  )
}
