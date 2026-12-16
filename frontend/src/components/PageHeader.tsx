import type { ReactNode } from 'react'
import { usePageTitle } from '../lib/usePageTitle'
import styles from './PageHeader.module.css'

type Props = {
  title: string
  accent?: ReactNode
  facts?: ReactNode
  back?: ReactNode
  actions?: ReactNode
}

/** A page's header: an optional line above the title, the title, and actions on the right. */
export function PageHeader({ title, accent, facts, back, actions }: Props) {
  usePageTitle(title)
  return (
    <header className={styles.head}>
      <div className={styles.text}>
        {back ? <div className={styles.back}>{back}</div> : null}
        {accent ? <p className={styles.accent}>{accent}</p> : null}
        <h1 className={styles.title}>{title}</h1>
        {facts ? <div className={styles.facts}>{facts}</div> : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  )
}
