import { useId } from 'react'
import { Link } from 'react-router'
import type { TimelineEntry } from '../../api/types'
import { MomentText } from '../../components/DateText'
import { EmptyState } from '../../components/EmptyState'
import panelStyles from '../../components/Panel.module.css'
import { cx } from '../../lib/cx'
import { useText } from '../../lib/language'
import { recordPath } from '../../lib/paths'
import { EntryIcon, EntryText } from '../activities/TimelineEntry'
import styles from './Dashboard.module.css'

/** The 10 newest logged activities, stage changes and status changes, by when they were
 * recorded, each with a link to its record (DASH-6). */
export function RecentActivity({ entries, className }: { entries: TimelineEntry[]; className?: string }) {
  const t = useText()
  const titleId = useId()
  return (
    <section className={cx(panelStyles.panel, className)} aria-labelledby={titleId}>
      <div className={styles.panelHead}>
        <h2 id={titleId}>{t('recent.title')}</h2>
        <p className={styles.sub}>{t('recent.about')}</p>
      </div>
      {entries.length === 0 ? (
        <EmptyState compact message={t('timeline.nothing')} />
      ) : (
        <ul className={styles.recent}>
          {entries.map((entry) => (
            <Entry key={entry.key} entry={entry} />
          ))}
        </ul>
      )}
    </section>
  )
}

function Entry({ entry }: { entry: TimelineEntry }) {
  const t = useText()
  return (
    <li>
      <span className={styles.activityIcon} aria-hidden="true">
        <EntryIcon entry={entry} />
      </span>
      <div className={styles.activityBody}>
        <p className={styles.activityText}>
          <EntryText entry={entry} />
        </p>
        <p className={styles.meta}>
          {`${t(`pages.${entry.record.kind}`)} `}
          <Link to={recordPath(entry.record)}>{entry.record.name}</Link>
          {entry.organization ? ` · ${entry.organization.name}` : null}
        </p>
      </div>
      <span className={styles.activityWhen}>
        <MomentText value={entry.recorded_at} ago />
      </span>
    </li>
  )
}
