import type { RowData } from '@tanstack/react-table'
import { useWindowVirtualizer } from '@tanstack/react-virtual'
import { memo, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type Ref, type RefObject } from 'react'
import { useNavigationType } from 'react-router'
import { cx } from '../../lib/cx'
import { useText } from '../../lib/language'
import { cellContent, hasValue, type ColumnSpec } from '../../lib/table'
import { useRouteLinks } from '../../lib/useRouteLinks'
import buttonStyles from '../Button.module.css'
import styles from './RecordCards.module.css'

type Props<TRow extends RowData> = {
  /** The list's name for screen readers, such as "Contacts". */
  label: string
  /** How many rows there are to show, filtered and searched. */
  recordCount: number
  /** The row at a place, counted from 0, in the order they're sorted. */
  recordAt: (index: number) => TRow | undefined
  /** The table's own columns. The first is the card's heading. */
  columns: readonly ColumnSpec<TRow>[]
  /** How many cards sit side by side. */
  across: 1 | 2
  rowName: (row: TRow) => string
  /** Keep these stable, so the cards can skip drawing again. */
  onEdit?: (row: TRow) => void
  onDelete?: (row: TRow) => void
  onArchive?: (row: TRow, event: MouseEvent) => void
  isArchived?: (row: TRow) => boolean
  /** What to say in place of the cards when there are none to show. */
  nothing: ReactNode
}

/** A card's height before it's measured. Most hold four lines of fields. */
const ESTIMATED_HEIGHT = 300
/** The space between cards, the same as in the CSS. */
const GAP = 16

/** A table's rows as a list of cards, on a phone and a tablet (TBL-7). They scroll with the page,
 * and only those in view are drawn, each measured, because long text makes some taller. The list's
 * padding stands in for the others, and each card says its place among them all (Decision 39). */
export function RecordCards<TRow extends RowData>(props: Props<TRow>) {
  const { label, recordCount, recordAt, columns, across, rowName, onEdit, onDelete, onArchive, isArchived, nothing } = props
  const listRef = useRef<HTMLUListElement>(null)
  const isShown = recordCount > 0
  const listTop = useTopOnPage(listRef, isShown)
  const isBackOrForward = useNavigationType() === 'POP'
  // Cards are keyed by their place, so a search or a sort updates those already drawn (PERF-1).
  const virtualizer = useWindowVirtualizer({
    count: Math.ceil(recordCount / across),
    estimateSize: () => ESTIMATED_HEIGHT,
    gap: GAP,
    overscan: 3,
    scrollMargin: listTop,
    // The list puts the page where it takes it to be. A page that a link opens starts at its top
    // (useStartAtTop), and only Back goes to where you were.
    initialOffset: () => (isBackOrForward ? window.scrollY : 0),
    useFlushSync: false,
  })
  useRouteLinks(listRef, 'a[data-table-link]', isShown)

  const lines = virtualizer.getVirtualItems()
  const first = lines[0]
  const last = lines[lines.length - 1]
  const before = first ? first.start - listTop : 0
  const after = last ? virtualizer.getTotalSize() - (last.end - listTop) : 0
  const places = lines.flatMap((line) => Array.from({ length: across }, (_, column) => ({ line: line.index, column })))

  if (!isShown) return <div className={styles.nothing}>{nothing}</div>
  return (
    <ul ref={listRef} aria-label={label} className={styles.cards} style={{ paddingTop: before, paddingBottom: after }}>
      {places.map(({ line, column }) => {
        const place = line * across + column
        const record = recordAt(place)
        if (!record) return null
        return (
          <RecordCard
            key={place}
            // The cards on a line are as tall as each other, so the first one's height is the line's.
            ref={column === 0 ? virtualizer.measureElement : undefined}
            line={line}
            place={place}
            count={recordCount}
            record={record}
            name={rowName(record)}
            columns={columns}
            onEdit={onEdit}
            onDelete={onDelete}
            onArchive={onArchive}
            archived={isArchived?.(record) ?? false}
          />
        )
      })}
    </ul>
  )
}

/** How far down the page an element starts. What's above it, such as the toolbar, can change its
 * height at any time, and the page's height with it, so this looks again when that happens. */
function useTopOnPage(ref: RefObject<HTMLElement | null>, isShown: boolean): number {
  const [top, setTop] = useState(0)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => setTop(Math.round(element.getBoundingClientRect().top + window.scrollY))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(document.body)
    return () => observer.disconnect()
  }, [ref, isShown])
  return top
}

type CardProps<TRow extends RowData> = {
  ref?: Ref<HTMLLIElement>
  /** The card's line in the list, which the virtual list reads when it measures the card. */
  line: number
  /** Its place among them all, counted from 0. */
  place: number
  count: number
  record: TRow
  name: string
  columns: readonly ColumnSpec<TRow>[]
  onEdit?: (row: TRow) => void
  onDelete?: (row: TRow) => void
  onArchive?: (row: TRow, event: MouseEvent) => void
  archived: boolean
}

/** One card: the name as a heading and a link, each column that has a value under its own label,
 * and Edit and Delete, or Archive or Restore, in words. It draws again only when its record, its place or the language changes. */
const RecordCard = memo(function RecordCard<TRow extends RowData>(props: CardProps<TRow>) {
  const { ref, line, place, count, record, name, columns, onEdit, onDelete, onArchive, archived } = props
  const t = useText()
  const [heading, ...fields] = columns
  return (
    <li ref={ref} data-index={line} data-place={place} aria-posinset={place + 1} aria-setsize={count} className={styles.card}>
      <h2 className={styles.name}>{heading ? cellContent(heading, record) : name}</h2>
      <dl className={styles.fields}>
        {fields
          .filter((field) => hasValue(field, record))
          .map((field) => (
            <div key={field.id}>
              <dt>{t(`fields.${field.header}`)}</dt>
              <dd className={cx(field.kind !== 'text' && styles.figure)}>{cellContent(field, record)}</dd>
            </div>
          ))}
      </dl>
      <div className={styles.actions}>
        {onEdit ? (
          <button
            type="button"
            aria-label={t('actions.editRecord', { name })}
            className={cx(buttonStyles.button, buttonStyles.subtle)}
            onClick={() => onEdit(record)}
          >
            {t('actions.edit')}
          </button>
        ) : null}
        {onDelete ? (
          <button
            type="button"
            aria-label={t('actions.deleteRecord', { name })}
            className={cx(buttonStyles.button, buttonStyles.subtle, styles.delete)}
            onClick={() => onDelete(record)}
          >
            {t('actions.delete')}
          </button>
        ) : null}
        {onArchive ? (
          <button
            type="button"
            aria-label={t(archived ? 'actions.restoreRecord' : 'actions.archiveRecord', { name })}
            className={cx(buttonStyles.button, buttonStyles.subtle)}
            onClick={(event) => onArchive(record, event)}
          >
            {t(archived ? 'actions.restore' : 'actions.archive')}
          </button>
        ) : null}
      </div>
    </li>
  )
}) as <TRow extends RowData>(props: CardProps<TRow>) => ReactNode
