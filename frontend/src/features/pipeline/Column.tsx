import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Plus } from 'lucide-react'
import { memo, useMemo, type KeyboardEventHandler, type MouseEventHandler, type TouchEventHandler } from 'react'
import { Trans } from 'react-i18next'
import type { Deal, PipelineColumn, StageId } from '../../api/types'
import { Money } from '../../components/Money'
import { StageMarker } from '../../components/StageMarker'
import { cx } from '../../lib/cx'
import { useText } from '../../lib/language'
import { stageName } from '../../lib/meta'
import { DealCard } from './DealCard'
import { isClosed } from './moves'
import styles from './Pipeline.module.css'
import type { CardActions } from './types'

export function columnId(stage: StageId): string {
  return `column:${stage}`
}

const ADD_ICON = <Plus size={14} aria-hidden="true" />

type Props = {
  column: PipelineColumn
  /** The cards to show, which differ from the column's own while a card is dragged. */
  cards: readonly Deal[]
  /** The column a dragged card is over. */
  highlighted: boolean
  /** Draws only the first cards, while the board is drawing the rest. */
  limit?: number
  actions: CardActions
  onAdd: (stage: StageId) => void
}

/** One stage's column (PIPE-1): its marker, name, count and totals, an Add deal button, and its
 * cards in order. The whole column takes a dropped card. */
export const Column = memo(function Column({ column, cards: all, highlighted, limit, actions, onAdd }: Props) {
  const t = useText()
  const { stage } = column
  const cards = useMemo(() => (limit !== undefined && limit < all.length ? all.slice(0, limit) : all), [all, limit])
  const ids = useMemo(() => cards.map((card) => card.id), [cards])
  // dnd-kit draws every column and card again at each step of a drag. Keeping the same card
  // elements lets React pass over the ones that haven't changed (PERF-3).
  const items = useMemo(() => cards.map((deal) => <SortableCard key={deal.id} deal={deal} actions={actions} />), [cards, actions])
  const { setNodeRef } = useDroppable({ id: columnId(stage), data: { stage } })
  const headingId = `column-${stage}`

  return (
    <section
      ref={setNodeRef}
      className={cx(styles.column, styles[stage], highlighted && styles.highlighted)}
      aria-labelledby={headingId}
      data-stage={stage}
    >
      <ColumnHead column={column} headingId={headingId} onAdd={onAdd} />
      {cards.length > 0 ? (
        <SortableContext id={stage} items={ids} strategy={verticalListSortingStrategy}>
          <ol className={styles.cards} aria-label={t('board.dealsIn', { stage: stageName(stage) })}>
            {items}
          </ol>
        </SortableContext>
      ) : (
        <p className={styles.empty}>{t('board.noDeals')}</p>
      )}
    </section>
  )
})

type HeadProps = { column: PipelineColumn; headingId: string; onAdd: (stage: StageId) => void }

/** The top of a stage: its marker, name, count and totals, and its Add deal button. A column on the
 * board has it, and so does the one stage a phone shows (PIPE-8). */
export function ColumnHead({ column, headingId, onAdd }: HeadProps) {
  const t = useText()
  const { stage } = column
  const name = stageName(stage)
  return (
    <header className={styles.head}>
      <div className={styles.title}>
        <StageMarker stage={stage} />
        <h2 id={headingId}>{name}</h2>
        <span className={styles.count}>
          <Trans i18nKey="board.count" count={column.count} components={{ unit: <span className="sr-only" /> }} />
        </span>
        <button
          type="button"
          className={styles.add}
          onClick={() => onAdd(stage)}
          aria-label={t('board.addTo', { stage: name })}
          data-add-deal=""
        >
          {ADD_ICON}
          {t('board.add')}
        </button>
      </div>
      <p className={styles.totals}>
        <Money value={column.value} />
        {' · '}
        {isClosed(stage) ? (
          t('board.closedLately')
        ) : (
          <Trans i18nKey="board.expected" components={{ value: <Money value={column.expected} /> }} />
        )}
      </p>
    </header>
  )
}

// A board has hundreds of cards, so none of them watches its own size or animates into a new
// place after a drop: both would measure and draw every card that moved up or down (PERF-3).
const NO_RESIZE_OBSERVER = { disabled: true }
const noLayoutAnimation = () => false

/** A card the board can drag. A mouse or a finger can start anywhere on the card (Decision 40), and
 * the keyboard only on the deal's link (Decision 18). */
const SortableCard = memo(function SortableCard({ deal, actions }: { deal: Deal; actions: CardActions }) {
  const { setNodeRef, setActivatorNodeRef, listeners, attributes, transform, transition, isDragging } = useSortable({
    id: deal.id,
    resizeObserverConfig: NO_RESIZE_OBSERVER,
    animateLayoutChanges: noLayoutAnimation,
  })
  const onKeyDown = listeners?.onKeyDown as KeyboardEventHandler | undefined
  const onMouseDown = listeners?.onMouseDown as MouseEventHandler | undefined
  const onTouchStart = listeners?.onTouchStart as TouchEventHandler | undefined
  const describedBy = attributes['aria-describedby']
  const moved = CSS.Translate.toString(transform)
  // dnd-kit draws every card again at each step of a drag and twice after a drop. A card whose
  // place hasn't changed gives React the same element, which it passes over (PERF-3).
  const card = useMemo(
    () => <DealCard deal={deal} actions={actions} handleRef={setActivatorNodeRef} onHandleKeyDown={onKeyDown} describedBy={describedBy} />,
    [deal, actions, setActivatorNodeRef, onKeyDown, describedBy],
  )
  return useMemo(
    () => (
      <li
        ref={setNodeRef}
        className={cx(styles.slot, isDragging && styles.gap)}
        style={{ transform: moved, transition }}
        {...{ onMouseDown, onTouchStart }}
      >
        {card}
      </li>
    ),
    [setNodeRef, isDragging, moved, transition, onMouseDown, onTouchStart, card],
  )
})
