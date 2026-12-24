import type { RowData } from '@tanstack/react-table'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useText } from '../../lib/language'
import { useScreen } from '../../lib/screen'
import type { ColumnSpec, SortState } from '../../lib/table'
import { Button } from '../Button'
import { SelectBox } from '../SelectBox'
import styles from './Toolbar.module.css'

type Props<TRow extends RowData> = {
  columns: readonly ColumnSpec<TRow>[]
  sort: SortState
  onSortChange: (sort: SortState) => void
}

/** What sorts the cards on a phone and a tablet, in place of the table's headings: a list of the
 * columns and a button for the direction (TBL-7). A computer has the headings, so it shows nothing. */
export function SortBy<TRow extends RowData>({ columns, sort, onSortChange }: Props<TRow>) {
  const t = useText()
  if (useScreen() === 'desktop') return null
  const Arrow = sort.desc ? ArrowDown : ArrowUp
  return (
    <div className={styles.sortBy}>
      <SelectBox
        label={t('tables.sortBy')}
        value={sort.id}
        options={columns.map((column) => ({ id: column.id, label: t(`fields.${column.header}`) }))}
        onChange={(id) => onSortChange({ id, desc: sort.desc })}
      />
      <Button
        className={styles.direction}
        icon={<Arrow size={16} aria-hidden="true" />}
        onClick={() => onSortChange({ id: sort.id, desc: !sort.desc })}
      >
        <span>
          <span className="sr-only">{t('tables.sortDirection')}</span> {sort.desc ? t('tables.descending') : t('tables.ascending')}
        </span>
      </Button>
    </div>
  )
}
