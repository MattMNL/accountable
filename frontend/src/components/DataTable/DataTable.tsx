import { useTable, type RowData } from '@tanstack/react-table'
import { useVirtualizer, type VirtualItem } from '@tanstack/react-virtual'
import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Trash2 } from 'lucide-react'
import { memo, useMemo, useRef, type ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { useRouteLinks } from '../../lib/useRouteLinks'
import type { Noun } from '../../lib/format'
import { features, showingLine, tableOptions, toColumnDefs, type ColumnSpec, type SortState } from '../../lib/table'
import buttonStyles from '../Button.module.css'
import { EmptyState } from '../EmptyState'
import styles from './DataTable.module.css'
import { useRowTooltip, type RowTipHandlers } from './RowTooltip'

type Props<TRow extends RowData> = {
  /** The table's name for screen readers, such as "Contacts". */
  label: string
  noun: Noun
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

/** A real table, sorted and searched in the browser, that draws only the rows in view. Spacer
 * rows above and below stand in for the others, so the markup stays a table. */
export function DataTable<TRow extends RowData>(props: Props<TRow>) {
  const { label, noun, rows, total, columns, search, sort, onSortChange, getRowId, rowName, onEdit, onDelete, empty } = props
  const defs = useMemo(() => toColumnDefs(columns), [columns])
  const sorting = useMemo(() => [sort], [sort])

  const table = useTable({
    ...tableOptions,
    features,
    columns: defs,
    data: rows,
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
  const scrollRef = useRef<HTMLDivElement>(null)
  const tableRef = useRef<HTMLTableElement>(null)
  // Rows are keyed by their place in the view, so a search or a sort updates the rows already
  // drawn rather than taking them down and drawing new ones (PERF-1).
  const virtualizer = useVirtualizer({
    count: shown.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 4,
    useFlushSync: false,
  })

  // The latest handlers, so the rows can keep the same functions and skip drawing again.
  const latest = useRef({ onEdit, onDelete })
  latest.current = { onEdit, onDelete }
  const canEdit = Boolean(onEdit)
  const canDelete = Boolean(onDelete)
  const actions = useMemo(
    () => ({
      edit: canEdit ? (record: TRow) => latest.current.onEdit?.(record) : undefined,
      remove: canDelete ? (record: TRow) => latest.current.onDelete?.(record) : undefined,
    }),
    [canEdit, canDelete],
  )

  useRouteLinks(tableRef, 'a[data-table-link]', total > 0)
  const tips = useRowTooltip(scrollRef, total > 0)
  const items = virtualizer.getVirtualItems()
  const { before, after } = spacing(items, virtualizer.getTotalSize())
  const hasActions = Boolean(onEdit || onDelete)
  const columnCount = columns.length + (hasActions ? 1 : 0)

  if (total === 0) {
    return (
      <div className={styles.wrap}>
        <div className={styles.panel}>{empty ?? <EmptyState message={`No ${noun.many} yet.`} />}</div>
      </div>
    )
  }

  return (
    <div className={styles.wrap}>
      <div ref={scrollRef} className={styles.panel}>
        <table ref={tableRef} className={styles.table} aria-rowcount={shown.length + 1}>
          <caption className="sr-only">{label}</caption>
          <colgroup>
            {columns.map((column) => (
              <col key={column.id} style={column.width ? { width: column.width } : undefined} />
            ))}
            {hasActions ? <col className={styles.actionsHead} /> : null}
          </colgroup>
          <thead>
            <tr aria-rowindex={1}>
              {table.getHeaderGroups()[0]?.headers.map((header, index) => {
                const spec = columns[index]
                const direction = header.column.getIsSorted()
                const Icon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ArrowUpDown
                return (
                  <th
                    key={header.id}
                    scope="col"
                    className={cx(spec?.kind === 'number' && styles.num)}
                    aria-sort={direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : undefined}
                  >
                    <button type="button" className={styles.sort} onClick={header.column.getToggleSortingHandler()}>
                      {spec?.header}
                      <Icon size={14} aria-hidden="true" className={direction ? undefined : styles.unsorted} />
                    </button>
                  </th>
                )
              })}
              {hasActions ? (
                <th scope="col" className={styles.actionsHead}>
                  <span className="sr-only">Actions</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            <SpacerRow height={before} columnCount={columnCount} />
            {items.map((item) => {
              const row = shown[item.index]
              if (!row) return null
              return (
                <Row
                  key={item.key}
                  rowIndex={item.index + 2}
                  record={row.original}
                  name={rowName(row.original)}
                  columns={columns}
                  onEdit={actions.edit}
                  onDelete={actions.remove}
                  tipHandlers={tips.handlers}
                />
              )
            })}
            <SpacerRow height={after} columnCount={columnCount} />
          </tbody>
        </table>
        {shown.length === 0 ? <EmptyState message={noMatch(noun, search, total, rows.length)} /> : null}
      </div>
      {tips.tooltip}
      <p className={styles.count} aria-live="polite">
        {showingLine(shown.length, total, noun)}
      </p>
    </div>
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

/** One row. It draws again only when its record changes. */
const Row = memo(function Row<TRow extends RowData>({ rowIndex, record, name, columns, onEdit, onDelete, tipHandlers }: RowProps<TRow>) {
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
                aria-label={`Edit ${name}`}
                data-tip="Edit"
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
                aria-label={`Delete ${name}`}
                data-tip="Delete"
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

function cellContent<TRow extends RowData>(spec: ColumnSpec<TRow>, record: TRow): ReactNode {
  return spec.cell ? spec.cell(record) : (spec.value(record) ?? '')
}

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

function noMatch(noun: Noun, search: string, total: number, filtered: number): string {
  const text = search.trim()
  if (text) return `No ${noun.many} match "${text}".`
  return filtered < total ? `No ${noun.many} match this filter.` : `No ${noun.many} yet.`
}
