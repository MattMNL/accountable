import { ArrowRight, Calendar, Check, FileText, Mail, Pencil, Phone, Trash2, UserCheck, type LucideIcon } from 'lucide-react'
import { Checkbox } from 'radix-ui'
import { useId } from 'react'
import { Trans } from 'react-i18next'
import { Link } from 'react-router'
import type { ActivityType, StageId, StatusId, TimelineEntry as Entry } from '../../api/types'
import { IconButton } from '../../components/Button'
import { DateText, MomentText } from '../../components/DateText'
import { OverduePill, TodayPill, UpcomingPill } from '../../components/Pill'
import { StageLabel } from '../../components/StageMarker'
import { cx } from '../../lib/cx'
import { todayISO } from '../../lib/dates'
import { t, useText } from '../../lib/language'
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
  const t = useText()
  if (entry.kind === 'stage_changed') {
    return (
      <Trans
        i18nKey="timeline.moved"
        components={{ from: <StageLabel stage={entry.from_value as StageId} />, to: <StageLabel stage={entry.to_value as StageId} /> }}
      />
    )
  }
  if (entry.kind === 'status_changed') {
    const to = statusName(entry.to_value as StatusId)
    return (
      <>
        {entry.from_value
          ? t('timeline.statusChanged', { from: statusName(entry.from_value as StatusId), to })
          : t('timeline.statusSet', { to })}
      </>
    )
  }
  return <>{entry.description}</>
}

function entryKindName(entry: Entry): string {
  if (entry.kind === 'stage_changed') return t('timeline.stageChange')
  if (entry.kind === 'status_changed') return t('timeline.statusChange')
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
  const t = useText()
  const type = entry.type ?? 'note'
  const textId = useId()
  return (
    <li className={styles.entry} data-entry={entry.key}>
      <span className={styles.icon} aria-hidden="true">
        <EntryIcon entry={entry} />
      </span>
      <div className={styles.body}>
        <p id={textId} className={cx(styles.text, !entry.editable && styles.automatic)}>
          <EntryText entry={entry} />
        </p>
        <p className={styles.meta}>
          <span>{entryKindName(entry)}</span>
          <MomentText value={entry.occurred_at} />
          <span>{t('timeline.by', { name: entry.by_name })}</span>
          {entry.is_upcoming ? <UpcomingPill /> : null}
          {showRecord ? (
            <span>
              <Trans
                i18nKey={`timeline.on.${entry.record.kind}`}
                components={{ record: <Link to={recordPath(entry.record)}>{entry.record.name}</Link> }}
              />
            </span>
          ) : null}
        </p>
        {entry.follow_up_on ? <FollowUp entry={entry} textId={textId} onDone={onDone} /> : null}
      </div>
      {entry.editable ? (
        <div className={styles.actions}>
          <IconButton
            label={t(`timeline.editThis.${type}`)}
            aria-describedby={textId}
            tooltip={t('actions.edit')}
            icon={<Pencil size={16} aria-hidden="true" />}
            onClick={() => onEdit(entry)}
          />
          <IconButton
            label={t(`timeline.deleteThis.${type}`)}
            aria-describedby={textId}
            tooltip={t('actions.delete')}
            tone="danger"
            icon={<Trash2 size={16} aria-hidden="true" />}
            onClick={() => onDelete(entry)}
          />
        </div>
      ) : null}
    </li>
  )
}

function FollowUp({ entry, textId, onDone }: { entry: Entry; textId: string; onDone: Props['onDone'] }) {
  const t = useText()
  const id = useId()
  const due = entry.follow_up_on ?? ''
  const today = !entry.done && due === todayISO()
  return (
    <div className={cx(styles.followUp, entry.done && styles.done)}>
      <Checkbox.Root
        id={id}
        aria-describedby={textId}
        className={styles.box}
        checked={entry.done}
        onCheckedChange={(checked) => onDone(entry, checked === true)}
      >
        <Checkbox.Indicator className={styles.tick}>
          <Check size={14} strokeWidth={3} aria-hidden="true" />
        </Checkbox.Indicator>
      </Checkbox.Root>
      <div className={styles.followUpText}>
        <label htmlFor={id}>{t('timeline.done')}</label>
        <span className={styles.due}>
          <Trans i18nKey="timeline.followUp" components={{ date: <DateText value={due} isInSentence /> }} />
        </span>
        {entry.is_overdue ? <OverduePill /> : today ? <TodayPill /> : null}
      </div>
    </div>
  )
}
