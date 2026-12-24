import { memo, startTransition, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { Pipeline, PipelineColumn, StageId } from '../../api/types'
import { StageMarker } from '../../components/StageMarker'
import { cx } from '../../lib/cx'
import { formatCount, formatNumber } from '../../lib/format'
import { useText } from '../../lib/language'
import { STAGE_IDS, stageName } from '../../lib/meta'
import { useRouteLinks } from '../../lib/useRouteLinks'
import { FIRST_CARDS } from './Board'
import { ColumnHead } from './Column'
import { DealCard } from './DealCard'
import styles from './Pipeline.module.css'
import type { CardActions, PageActions } from './types'
import { cardSelector, useFocusOnceDrawn, useMenuMoves, type FocusAfterMove } from './useMenuMoves'

type Props = {
  pipeline: Pipeline
  actions: PageActions
  onAdd: (stage: StageId) => void
}

const FIRST_STAGE: StageId = 'new'

/** Where the focus goes after a move (PIPE-8). A card that leaves the stage gives it to the next
 * card, or the last one when it was the last, or to "Add deal" when none is left. */
const nextCard: FocusAfterMove = (board, deal, to) => {
  if (to.stage === deal.stage) return cardSelector(deal.id, deal.stage)
  const cards = board.columns.find((column) => column.stage === deal.stage)?.deals ?? []
  const index = cards.findIndex((card) => card.id === deal.id)
  const next = cards[index + 1] ?? cards[index - 1]
  return next ? cardSelector(next.id, deal.stage) : `[data-stage="${deal.stage}"] [data-add-deal]`
}

/** The stage in the address, or the first when it has none, or one that isn't a stage. */
function readStage(value: string | null): StageId {
  return STAGE_IDS.find((stage) => stage === value) ?? FIRST_STAGE
}

/** The pipeline on a phone (PIPE-8): a button for each stage with its count, and the chosen stage
 * with everything its column on the board has. The address keeps the stage. Cards move by their
 * menu, so nothing here can be dragged and dnd-kit isn't used (Decision 40). */
export function StageBoard({ pipeline, actions, onAdd }: Props) {
  const t = useText()
  const [address, setAddress] = useSearchParams()
  const chosen = readStage(address.get('stage'))
  const boardRef = useRef<HTMLDivElement>(null)
  useRouteLinks(boardRef, 'a[data-board-link]', true)
  const focusOn = useFocusOnceDrawn(boardRef)
  const menuMoves = useMenuMoves(focusOn, nextCard)
  const cardActions = useMemo<CardActions>(() => ({ ...actions, ...menuMoves }), [actions, menuMoves])
  const column = pipeline.columns.find(({ stage }) => stage === chosen)

  function choose(stage: StageId) {
    setAddress(
      (current) => {
        const next = new URLSearchParams(current)
        next.set('stage', stage)
        return next
      },
      { replace: true },
    )
  }

  return (
    <div ref={boardRef}>
      <div role="group" aria-label={t('fields.stage')} className={styles.stages}>
        {pipeline.columns.map(({ stage, count }) => (
          <button
            key={stage}
            type="button"
            className={styles.stageButton}
            aria-label={`${stageName(stage)}, ${formatCount(count, 'deal')}`}
            aria-pressed={stage === chosen}
            onClick={() => choose(stage)}
          >
            {/* In the order of the spoken name, "Proposal, 12 deals", with the count drawn above it. */}
            <span>{stageName(stage)}</span>{' '}
            <span className={styles.stageCount}>
              <StageMarker stage={stage} size={12} />
              {formatNumber(count)}
            </span>
          </button>
        ))}
      </div>
      {column ? <Stage key={chosen} column={column} actions={cardActions} onAdd={onAdd} /> : null}
    </div>
  )
}

/** One stage's cards, as its column on the board shows them. */
const Stage = memo(function Stage({ column, actions, onAdd }: { column: PipelineColumn; actions: CardActions; onAdd: Props['onAdd'] }) {
  const t = useText()
  const { stage } = column
  const headingId = `stage-${stage}`
  // The cards in view first, and the rest just after, as the board does (PERF-1).
  const [allCards, setAllCards] = useState(false)
  useEffect(() => {
    startTransition(() => setAllCards(true))
  }, [])
  const cards = allCards ? column.deals : column.deals.slice(0, FIRST_CARDS)

  return (
    <section className={cx(styles.column, styles[stage])} aria-labelledby={headingId} data-stage={stage}>
      <ColumnHead column={column} headingId={headingId} onAdd={onAdd} />
      {cards.length > 0 ? (
        <ol className={styles.cards} aria-label={t('board.dealsIn', { stage: stageName(stage) })}>
          {cards.map((deal) => (
            <li key={deal.id} className={styles.slot}>
              <DealCard deal={deal} actions={actions} />
            </li>
          ))}
        </ol>
      ) : (
        <p className={styles.empty}>{t('board.noDeals')}</p>
      )}
    </section>
  )
})
