import { Tooltip } from 'radix-ui'
import { useId } from 'react'
import { Link } from 'react-router'
import type { TimelineEntry } from '../../api/types'
import buttonStyles from '../../components/Button.module.css'
import { EmptyState } from '../../components/EmptyState'
import panelStyles from '../../components/Panel.module.css'
import { cx } from '../../lib/cx'
import { formatAgo, formatFullMoment } from '../../lib/dates'
import { recordPath } from '../../lib/paths'
import { EntryText, entryIcon } from '../activities/TimelineEntry'
import styles from './Dashboard.module.css'

const KIND_NAMES = { deal: 'Deal', contact: 'Contact', organization: 'Organization' } as const

/** The 10 newest logged activities, stage changes and status changes, by when they were
 * recorded, each with a link to its record (DASH-6). */
export function RecentActivity({ entries, className }: { entries: TimelineEntry[]; className?: string }) {
  const titleId = useId()
  return (
    <section className={cx(panelStyles.panel, className)} aria-labelledby={titleId}>
      <div className={styles.panelHead}>
        <h2 id={titleId}>Recent activity</h2>
        <p className={styles.sub}>The 10 newest entries</p>
      </div>
      {entries.length === 0 ? (
        <EmptyState compact message="Nothing logged yet." />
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
  const Icon = entryIcon(entry)
  return (
    <li>
      <span className={styles.activityIcon} aria-hidden="true">
        <Icon size={16} />
      </span>
      <div className={styles.activityBody}>
        <p className={styles.activityText}>
          <EntryText entry={entry} />
        </p>
        <p className={styles.meta}>
          <span>{KIND_NAMES[entry.record.kind]}</span>
          <Link to={recordPath(entry.record)} className={styles.clip}>
            {entry.record.name}
          </Link>
          {entry.organization ? <span className={styles.clip}>· {entry.organization.name}</span> : null}
        </p>
      </div>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <time className={styles.when} dateTime={entry.recorded_at} tabIndex={0}>
            {formatAgo(entry.recorded_at)}
          </time>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content className={buttonStyles.tooltip} sideOffset={4}>
            {formatFullMoment(entry.recorded_at)}
            <Tooltip.Arrow className={buttonStyles.arrow} />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </li>
  )
}
