import { Check, Undo2 } from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router'
import type { FollowUp } from '../../api/types'
import { Button } from '../../components/Button'
import { EmptyState } from '../../components/EmptyState'
import panelStyles from '../../components/Panel.module.css'
import { DonePill, OverduePill, TodayPill } from '../../components/Pill'
import { cx } from '../../lib/cx'
import { dateLabel, dateParts } from '../../lib/dates'
import { formatNumber } from '../../lib/format'
import { activityTypeName } from '../../lib/meta'
import { recordPath } from '../../lib/paths'
import { TYPE_ICONS } from '../activities/TimelineEntry'
import type { FollowUpsState } from './api'
import styles from './Dashboard.module.css'

type Props = FollowUpsState & {
  /** Today as "2026-12-15". */
  today: string
  className?: string
}

/** Follow-ups that aren't done and are overdue or due in the next 7 days, soonest first, each
 * with Mark done (DASH-7). One marked done stays, struck through, with Undo (Decision 8). */
export function FollowUps({ items, counts, setDone, today, className }: Props) {
  const titleId = useId()
  return (
    <section className={cx(panelStyles.panel, className)} aria-labelledby={titleId}>
      <div className={styles.panelHead}>
        <h2 id={titleId}>Follow-ups</h2>
        <p className={styles.sub}>
          {formatNumber(counts.overdue)} overdue · {formatNumber(counts.due)} due in the next 7 days, soonest first
        </p>
      </div>
      {items.length === 0 ? (
        <EmptyState compact message="Nothing to follow up in the next 7 days." />
      ) : (
        <ul className={styles.followUps}>
          {items.map((item) => (
            <FollowUpItem key={item.id} item={item} today={today} setDone={setDone} />
          ))}
        </ul>
      )}
    </section>
  )
}

function FollowUpItem({ item, today, setDone }: { item: FollowUp; today: string; setDone: Props['setDone'] }) {
  const textId = useId()
  const { month, day } = dateParts(item.follow_up_on)
  const isToday = item.follow_up_on === today
  const Icon = TYPE_ICONS[item.type]
  return (
    <li className={cx(item.done && styles.done)} data-follow-up={item.id}>
      <div className={cx(styles.dateBlock, item.is_overdue && styles.overdue, isToday && styles.today)} aria-hidden="true">
        <span className={styles.dateMonth}>{month}</span>
        <span className={styles.dateDay}>{day}</span>
      </div>
      <div className={styles.followUpBody}>
        <p id={textId} className={styles.followUpText}>
          {item.description}
        </p>
        <p className={styles.meta}>
          <Icon size={13} aria-hidden="true" />
          <span>{activityTypeName(item.type)} ·</span>
          <Link to={recordPath(item.record)} className={styles.clip}>
            {item.record.name}
          </Link>
          {item.organization ? <span className={styles.clip}>· {item.organization.name}</span> : null}
        </p>
      </div>
      <div className={styles.followUpSide}>
        {item.done ? <DonePill /> : item.is_overdue ? <OverduePill /> : isToday ? <TodayPill /> : null}
        <span className="sr-only">Due {dateLabel(item.follow_up_on)}</span>
        <Button
          variant="subtle"
          size="small"
          className={styles.markDone}
          aria-describedby={textId}
          icon={item.done ? <Undo2 size={14} aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
          onClick={() => setDone(item, !item.done)}
        >
          {item.done ? 'Undo' : 'Mark done'}
        </Button>
      </div>
    </li>
  )
}
