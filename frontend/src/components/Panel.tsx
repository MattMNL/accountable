import { useId, type ReactNode } from 'react'
import { cx } from '../lib/cx'
import { formatNumber } from '../lib/format'
import { useText } from '../lib/language'
import styles from './Panel.module.css'

type Props = { title: string; count?: number; action?: ReactNode; children: ReactNode; className?: string }

/** A white panel with a title, as on the record pages. */
export function Panel({ title, count, action, children, className }: Props) {
  useText()
  const id = useId()
  return (
    <section className={cx(styles.panel, className)} aria-labelledby={id}>
      <div className={styles.head}>
        <h2 id={id} className={styles.title}>
          {title}
          {count !== undefined ? <span className={styles.count}>{formatNumber(count)}</span> : null}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
