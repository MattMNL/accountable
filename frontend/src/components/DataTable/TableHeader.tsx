import type { ReactNode } from 'react'
import { useScreen } from '../../lib/screen'
import { cx } from '../../lib/cx'
import { PageHeader } from '../PageHeader'
import styles from './Toolbar.module.css'

type Props = {
  title: string
  /** How many records there are, once they've loaded. */
  facts?: string
  add: ReactNode
  search: ReactNode
  filter?: ReactNode
  sortBy: ReactNode
  /** A filter too wide to sit beside the search box, such as Deals' eight buttons. */
  isFilterWide?: boolean
}

/** The top of a table page: the title and the count, then the search, the filter, "Sort by" and the
 * Add button, which is beside the title on a phone. The search box keeps its place in every
 * layout, so turning the device never takes the focus from it (GEN-7). */
export function TableHeader({ title, facts, add, search, filter, sortBy, isFilterWide = false }: Props) {
  const layout = useScreen()
  const isPhone = layout === 'phone'
  const end = isPhone ? null : <div className={styles.end}>{add}</div>
  // A tablet's "Sort by" needs the filter's line, so the Add button goes up beside the search box.
  const isAddFirst = isFilterWide || layout === 'tablet'
  return (
    <>
      <PageHeader title={title} facts={facts} actions={isPhone ? add : undefined} />
      <div className={cx(styles.toolbar, isFilterWide && styles.wide)}>
        {search}
        {isAddFirst ? end : null}
        <div className={styles.choices}>
          {filter}
          {sortBy}
        </div>
        {isAddFirst ? null : end}
      </div>
    </>
  )
}
