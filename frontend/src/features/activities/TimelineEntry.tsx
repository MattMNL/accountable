import { ArrowRight, Calendar, Check, FileText, Mail, Pencil, Phone, Trash2, UserCheck, type LucideIcon } from 'lucide-react'
import { Checkbox } from 'radix-ui'
import { useId } from 'react'
import { Link } from 'react-router'
import type { ActivityType, StageId, StatusId, TimelineEntry as Entry } from '../../api/types'
import { IconButton } from '../../components/Button'
import { DateText, MomentText } from '../../components/DateText'
import { OverduePill, TodayPill, UpcomingPill } from '../../components/Pill'
import { StageLabel } from '../../components/StageMarker'
import { cx } from '../../lib/cx'
import { todayISO } from '../../lib/dates'
import { activityTypeName, statusName } from '../../lib/meta'
import { recordPath } from '../../lib/paths'
import styles from './Activity.module.css'

// The icons Mockup C uses.
export const TYPE_ICONS: Record<ActivityType, LucideIcon> = {
  note: FileText,
  call: Phone,
  email: Mail,
  meeting: Calendar,
}

/** The icon for what an entry is: a stage change, a status change, or the type of activity. */
export function EntryIcon({ entry }: { entry: Pick<Entry, 'kind' | 'type'> }) {
  if (entry.kind === 'stage_changed') return <ArrowRight size={16} />
  if (entry.kind === 'status_changed') return <UserCheck size={16} />
  const Icon = TYPE_ICONS[entry.type ?? 'note']
  return <Icon size={16} />
}

/** What an entry says: the description, or "Moved from Proposal to Negotiation". */
export function EntryText({ entry }: { entry: Entry }) {
  if (entry.kind === 'stage_changed') {
    return (
      <>
        Moved from <StageLabel stage={entry.from_value as StageId} /> to <StageLabel stage={entry.to_value as StageId} />
      </>
    )
  }
  if (entry.kind === 'status_changed') {
    const to = statusName(entry.to_value as StatusId)
    return entry.from_value ? (
      <>
        Status changed from {statusName(entry.from_value as StatusId)} to {to}
      </>
    ) : (
      <>Status changed to {to}</>
    )
  }
  return <>{entry.description}</>
}

function entryKindName(entry: Entry): string {
  if (entry.kind === 'stage_changed') return 'Stage change'
  if (entry.kind === 'status_changed') return 'Status change'
  return activityTypeName(entry.type ?? 'note')
}

type Props = {
  entry: Entry
  /** On contact and organization timelines, which record the entry is about (TL-3). */
  showRecord: boolean
  onEdit: (entry: Entry) => void
  onDelete: (entry: Entry) => void
  onDone: (entry: Entry, done: boolean) => void
}

export function TimelineEntry({ entry, showRecord, onEdit, onDelete, onDone }: Props) {
  const name = entryKindName(entry)
  return (
    <li className={styles.entry} data-entry={entry.key}>
      <span className={styles.icon} aria-hidden="true">
        <EntryIcon entry={entry} />
      </span>
      <div className={styles.body}>
        <p className={cx(styles.text, !entry.editable && styles.automatic)}>
          <EntryText entry={entry} />
        </p>
        <p className={styles.meta}>
          <span>{name}</span>
          <MomentText value={entry.occurred_at} />
          <span>by {entry.by_name}</span>
          {entry.is_upcoming ? <UpcomingPill /> : null}
          {showRecord ? (
            <span>
              on {entry.record.kind} <Link to={recordPath(entry.record)}>{entry.record.name}</Link>
            </span>
          ) : null}
        </p>
        {entry.follow_up_on ? <FollowUp entry={entry} onDone={onDone} /> : null}
      </div>
      {entry.editable ? (
        <div className={styles.actions}>
          <IconButton
            label={`Edit this ${name.toLowerCase()}`}
            tooltip="Edit"
            icon={<Pencil size={16} aria-hidden="true" />}
            onClick={() => onEdit(entry)}
          />
          <IconButton
            label={`Delete this ${name.toLowerCase()}`}
            tooltip="Delete"
            tone="danger"
            icon={<Trash2 size={16} aria-hidden="true" />}
            onClick={() => onDelete(entry)}
          />
        </div>
      ) : null}
    </li>
  )
}

function FollowUp({ entry, onDone }: { entry: Entry; onDone: Props['onDone'] }) {
  const id = useId()
  const due = entry.follow_up_on ?? ''
  const today = !entry.done && due === todayISO()
  return (
    <div className={cx(styles.followUp, entry.done && styles.done)}>
      <Checkbox.Root id={id} className={styles.box} checked={entry.done} onCheckedChange={(checked) => onDone(entry, checked === true)}>
        <Checkbox.Indicator className={styles.tick}>
          <Check size={14} strokeWidth={3} aria-hidden="true" />
        </Checkbox.Indicator>
      </Checkbox.Root>
      <div className={styles.followUpText}>
        <label htmlFor={id}>Done</label>
        <span className={styles.due}>
          Follow up <DateText value={due} isInSentence />
        </span>
        {entry.is_overdue ? <OverduePill /> : today ? <TodayPill /> : null}
      </div>
    </div>
  )
}
