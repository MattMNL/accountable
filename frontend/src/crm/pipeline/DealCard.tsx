import { memo, type KeyboardEventHandler } from 'react'
import { LatePill } from '../../components/Pill'
import { cx } from '../../lib/cx'
import { dateLabel } from '../../lib/dates'
import { formatMoney, initials } from '../../lib/format'
import { useText } from '../../lib/language'
import type { Deal } from '../api/types'
import { ProbabilityPill } from '../components/RecordPills'
import { CardMenu } from './CardMenu'
import { isClosed } from './moves'
import styles from './Pipeline.module.css'
import type { CardActions } from './types'

type Props = {
  deal: Deal
  /** Left out for the copy that follows the pointer while a card is dragged. */
  actions?: CardActions
  /** The drag handle is the deal's link: Space picks the card up, Enter opens the deal. */
  handleRef?: (element: HTMLElement | null) => void
  onHandleKeyDown?: KeyboardEventHandler
  describedBy?: string
}

/** A pipeline card (PIPE-7), built as Decision 18 says: a plain container whose link to the deal
 * is also its drag handle, with the ⋯ button beside the link rather than inside it. A board draws
 * hundreds of these, so the value and date are written here rather than by their components. */
export const DealCard = memo(function DealCard({ deal, actions, handleRef, onHandleKeyDown, describedBy }: Props) {
  const t = useText()
  const lifted = !actions
  return (
    <div className={cx(styles.card, lifted && styles.lifted)}>
      <p className={styles.value}>{formatMoney(deal.value)}</p>
      <h3 className={styles.name}>
        {lifted ? (
          deal.name
        ) : (
          <a
            ref={handleRef}
            href={`/deals/${deal.id}`}
            className={styles.link}
            data-board-link=""
            data-deal={deal.id}
            draggable={false}
            onKeyDown={onHandleKeyDown}
            aria-describedby={describedBy}
          >
            {deal.name}
          </a>
        )}
      </h3>
      <p className={styles.org}>{deal.organization_name}</p>
      {deal.is_late || deal.probability_by_hand ? (
        <p className={styles.badges}>
          {deal.is_late ? <LatePill /> : null}
          {deal.probability_by_hand ? <ProbabilityPill value={deal.probability} /> : null}
        </p>
      ) : null}
      <div className={styles.foot}>
        {deal.main_contact_name ? (
          <span className={styles.who}>
            <span className={styles.initials} aria-hidden="true">
              {initials(deal.main_contact_name)}
            </span>
            {deal.main_contact_name}
          </span>
        ) : (
          <span className={cx(styles.who, styles.nobody)}>{t('deals.noMainContact')}</span>
        )}
        <time className={styles.date} dateTime={deal.close_date}>
          <span className="sr-only">{isClosed(deal.stage) ? t('board.closed') : t('board.closes')} </span>
          {dateLabel(deal.close_date)}
        </time>
      </div>
      {actions ? <CardMenu deal={deal} actions={actions} /> : null}
    </div>
  )
})
