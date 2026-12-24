import { useTable, type RowData } from '@tanstack/react-table'
import { useVirtualizer, type VirtualItem } from '@tanstack/react-virtual'
import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Trash2 } from 'lucide-react'
import { memo, useCallback, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import type { RecordKind } from '../../api/types'
import { cx } from '../../lib/cx'
import { useRouteLinks } from '../../lib/useRouteLinks'
import { t, useLanguage, useText } from '../../lib/language'
import { useScreen } from '../../lib/screen'
import { cellContent, features, showingLine, tableOptions, toColumnDefs, type ColumnSpec, type SortState } from '../../lib/table'
import buttonStyles from '../Button.module.css'
import { EmptyState } from '../EmptyState'
import styles from './DataTable.module.css'
import { RecordCards } from './RecordCards'
import { useRowTooltip, type RowTipHandlers } from './RowTooltip'

type Props<TRow extends RowData> = {
  /** The table's name for screen readers, such as "Contacts". */
  label: string
  /** What the rows are. */
  kind: RecordKind
  /** The rows the filter buttons leave. The search runs on these. */
  rows: TRow[]
  /** How many rows there are before any filter or search. */
  total: number
  /** Keep this stable: defined once outside the component. */
  columns: readonly ColumnSpec<TRow>[]
  search: string
  sort: SortState
  onSortChange: (sort: SortState) => void
  getRowId: (row: TRow) => string
  /** The row's name, for "Edit Halcyon Bank" and "Delete Halcyon Bank". */
  rowName: (row: TRow) => string
  onEdit?: (row: TRow) => void
  onDelete?: (row: TRow) => void
  /** Shown when there are no rows at all, such as "No deals yet." with the Add button. */
  empty?: ReactNode
}

const ROW_HEIGHT = 44

// Made once. React skips an element it has already drawn, and each icon is several elements,
// so the rows' icons are drawn when a row first appears and never again (PERF-1).
const EDIT_ICON = <Pencil size={16} aria-hidden="true" />
const DELETE_ICON = <Trash2 size={16} aria-hidden="true" />

/** A list of records, sorted and searched in the browser: a table on a computer, and cards on a
 * phone and a tablet (TBL-7). Both show the same rows, from the same columns. */
export function DataTable<TRow extends RowData>(props: Props<TRow>) {
  const { label, kind, rows, total, columns, search, sort, onSortChange, getRowId, rowName, onEdit, onDelete, empty } = props
  const t = useText()
  const { language } = useLanguage()
  const layout = useScreen()
  const defs = useMemo(() => toColumnDefs(columns), [columns])
  const sorting = useMemo(() => [sort], [sort])
  // TanStack keeps each row's values, such as its stage's name, to sort and search by. New rows for each language make
  // it read them again.
  const { data } = useMemo(() => ({ language, data: [...rows] }), [rows, language])

  const table = useTable({
    ...tableOptions,
    features,
    columns: defs,
    data,
    getRowId: (row: TRow) => getRowId(row),
    state: { sorting, globalFilter: search },
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater
      const first = next[0]
      if (first) onSortChange({ id: first.id, desc: first.desc })
    },
    onGlobalFilterChange: () => {},
  })

  const shown = table.getRowModel().rows
  // The table and the cards look their rows up one at a time. As a prop, the whole array would cost
  // a third of a sort's time: React's development build, the one people run, compares what changed
  // in every prop, three levels deep (PERF-1).
  const recordAt = useCallback((index: number) => shown[index]?.original, [shown])

  // The latest handlers, so the rows can keep the same functions and skip drawing again.
  const latest = useRef({ onEdit, onDelete })
  useLayoutEffect(() => {
    latest.current = { onEdit, onDelete }
  }, [onEdit, onDelete])
  const canEdit = Boolean(onEdit)
  const canDelete = Boolean(onDelete)
  const actions = useMemo(
    () => ({
      edit: canEdit ? (record: TRow) => latest.current.onEdit?.(record) : undefined,
      remove: canDelete ? (record: TRow) => latest.current.onDelete?.(record) : undefined,
    }),
    [canEdit, canDelete],
  )

  if (total === 0) {
    return (
      <div className={styles.wrap}>
        <div className={styles.panel}>{empty ?? <EmptyState message={t(`tables.none.${kind}`)} />}</div>
      </div>
    )
  }

  const count = (
    <p className={styles.count} aria-live="polite">
      {showingLine(shown.length, total, kind)}
    </p>
  )
  const nothing = shown.length === 0 ? <EmptyState message={noMatch(kind, search, total, rows.length)} /> : null

  // The count comes before the cards: under a list as long as the page, no one would see it.
  if (layout !== 'desktop') {
    return (
      <div className={styles.wrap}>
        {count}
        <RecordCards
          label={label}
          recordCount={shown.length}
          recordAt={recordAt}
          columns={columns}
          across={layout === 'tablet' ? 2 : 1}
          rowName={rowName}
          onEdit={actions.edit}
          onDelete={actions.remove}
          nothing={nothing}
        />
      </div>
    )
  }

  return (
    <div className={styles.wrap}>
      <RowsTable
        label={label}
        recordCount={shown.length}
        recordAt={recordAt}
        columns={columns}
        sort={sort}
        onSort={(id) => table.getColumn(id)?.toggleSorting()}
        rowName={rowName}
        onEdit={actions.edit}
        onDelete={actions.remove}
        nothing={nothing}
      />
      {count}
    </div>
  )
}

type TableProps<TRow extends RowData> = {
  label: string
  /** How many rows there are to show, filtered and searched. */
  recordCount: number
  /** The row at a place, counted from 0, in the order they're sorted. */
  recordAt: (index: number) => TRow | undefined
  columns: readonly ColumnSpec<TRow>[]
  sort: SortState
  /** Sorts by a column, or turns its order round when it's the one sorted by. */
  onSort: (columnId: string) => void
  rowName: (row: TRow) => string
  onEdit?: (row: TRow) => void
  onDelete?: (row: TRow) => void
  /** What to say under the headings when there are no rows to show. */
  nothing: ReactNode
}

/** A real table that draws only the rows in view. Spacer rows above and below stand in for the
 * others, so the markup stays a table. */
function RowsTable<TRow extends RowData>(props: TableProps<TRow>) {
  const { label, recordCount, recordAt, columns, sort, onSort, rowName, onEdit, onDelete, nothing } = props
  const t = useText()
  const { language } = useLanguage()
  const scrollRef = useRef<HTMLDivElement>(null)
  const tableRef = useRef<HTMLTableElement>(null)
  // Rows are keyed by their place in the view, so a search or a sort updates the rows already
  // drawn rather than taking them down and drawing new ones (PERF-1).
  const virtualizer = useVirtualizer({
    count: recordCount,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 4,
    useFlushSync: false,
  })
  useRouteLinks(tableRef, 'a[data-table-link]', true)
  const tips = useRowTooltip(scrollRef, true)
  const items = virtualizer.getVirtualItems()
  const { before, after } = spacing(items, virtualizer.getTotalSize())
  const hasActions = Boolean(onEdit || onDelete)
  const columnCount = columns.length + (hasActions ? 1 : 0)

  return (
    <>
      <div ref={scrollRef} className={styles.panel}>
        <table ref={tableRef} className={styles.table} aria-rowcount={recordCount + 1}>
          <caption className="sr-only">{label}</caption>
          <colgroup>
            {columns.map((column) => (
              <col key={column.id} style={{ width: column.widthIn?.[language] ?? column.width }} />
            ))}
            {hasActions ? <col className={styles.actionsHead} /> : null}
          </colgroup>
          <thead>
            <tr aria-rowindex={1}>
              {columns.map((column) => {
                const isSorted = column.id === sort.id
                const Icon = !isSorted ? ArrowUpDown : sort.desc ? ArrowDown : ArrowUp
                return (
                  <th
                    key={column.id}
                    scope="col"
                    className={cx(column.kind === 'number' && styles.num)}
                    aria-sort={!isSorted ? undefined : sort.desc ? 'descending' : 'ascending'}
                  >
                    <button type="button" className={styles.sort} onClick={() => onSort(column.id)}>
                      {t(`fields.${column.header}`)}
                      <Icon size={14} aria-hidden="true" className={isSorted ? undefined : styles.unsorted} />
                    </button>
                  </th>
                )
              })}
              {hasActions ? (
                <th scope="col" className={styles.actionsHead}>
                  <span className="sr-only">{t('tables.actions')}</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            <SpacerRow height={before} columnCount={columnCount} />
            {items.map((item) => {
              const record = recordAt(item.index)
              if (!record) return null
              return (
                <Row
                  key={item.key}
                  rowIndex={item.index + 2}
                  record={record}
                  name={rowName(record)}
                  columns={columns}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  tipHandlers={tips.handlers}
                />
              )
            })}
            <SpacerRow height={after} columnCount={columnCount} />
          </tbody>
        </table>
        {nothing}
      </div>
      {tips.tooltip}
    </>
  )
}

type RowProps<TRow extends RowData> = {
  rowIndex: number
  record: TRow
  name: string
  columns: readonly ColumnSpec<TRow>[]
  onEdit?: (row: TRow) => void
  onDelete?: (row: TRow) => void
  tipHandlers: RowTipHandlers
}

/** One row. It draws again only when its record or the language changes. */
const Row = memo(function Row<TRow extends RowData>({ rowIndex, record, name, columns, onEdit, onDelete, tipHandlers }: RowProps<TRow>) {
  const t = useText()
  return (
    <tr aria-rowindex={rowIndex}>
      {columns.map((spec) => (
        <td key={spec.id} className={cx(spec.kind === 'number' && styles.num)}>
          {spec.wraps ? (
            <div className={styles.text} {...tipHandlers}>
              {cellContent(spec, record)}
            </div>
          ) : (
            cellContent(spec, record)
          )}
        </td>
      ))}
      {onEdit || onDelete ? (
        <td className={styles.actions}>
          <div>
            {onEdit ? (
              <button
                type="button"
                aria-label={t('actions.editRecord', { name })}
                data-tip={t('actions.edit')}
                className={buttonStyles.icon}
                onClick={() => onEdit(record)}
                {...tipHandlers}
              >
                {EDIT_ICON}
              </button>
            ) : null}
            {onDelete ? (
              <button
                type="button"
                aria-label={t('actions.deleteRecord', { name })}
                data-tip={t('actions.delete')}
                className={cx(buttonStyles.icon, buttonStyles.dangerIcon)}
                onClick={() => onDelete(record)}
                {...tipHandlers}
              >
                {DELETE_ICON}
              </button>
            ) : null}
          </div>
        </td>
      ) : null}
    </tr>
  )
}) as <TRow extends RowData>(props: RowProps<TRow>) => ReactNode

/** The height of the rows above and below those in view, which aren't drawn. */
function spacing(items: VirtualItem[], totalSize: number): { before: number; after: number } {
  const first = items[0]
  const last = items[items.length - 1]
  return { before: first?.start ?? 0, after: last ? totalSize - last.end : 0 }
}

/** A row that stands in for the rows not drawn, so the markup stays a table. */
function SpacerRow({ height, columnCount }: { height: number; columnCount: number }) {
  if (height <= 0) return null
  return (
    <tr className={styles.spacer} aria-hidden="true">
      <td colSpan={columnCount} style={{ height }} />
    </tr>
  )
}

function noMatch(kind: RecordKind, search: string, total: number, filtered: number): string {
  const text = search.trim()
  if (text) return t(`tables.noMatch.${kind}`, { search: text })
  return filtered < total ? t(`tables.noneInFilter.${kind}`) : t(`tables.none.${kind}`)
}
