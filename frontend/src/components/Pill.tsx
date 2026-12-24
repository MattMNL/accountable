import { CalendarClock, Check, Clock } from 'lucide-react'
import type { ReactNode } from 'react'
import type { StatusId } from '../api/types'
import { cx } from '../lib/cx'
import { formatPercent } from '../lib/format'
import { useText } from '../lib/language'
import { statusName } from '../lib/meta'
import styles from './Pill.module.css'

type Tone = 'alert' | 'today' | 'neutral' | 'upcoming' | StatusId

// Made once, so a table that redraws its rows skips the icons it has already drawn.
const CLOCK = <Clock size={12} aria-hidden="true" />
const CALENDAR_CLOCK = <CalendarClock size={12} aria-hidden="true" />
const CHECK = <Check size={12} strokeWidth={2.5} aria-hidden="true" />

export function Pill({ tone, icon, children }: { tone: Tone; icon?: ReactNode; children: ReactNode }) {
  return (
    <span className={cx(styles.pill, styles[tone])}>
      {icon}
      {children}
    </span>
  )
}

/** Late and Overdue always have a word and an icon, never colour alone (A11Y-4). */
export function LatePill() {
  const t = useText()
  return (
    <Pill tone="alert" icon={CLOCK}>
      {t('pills.late')}
    </Pill>
  )
}

export function OverduePill() {
  const t = useText()
  return (
    <Pill tone="alert" icon={CLOCK}>
      {t('pills.overdue')}
    </Pill>
  )
}

export function TodayPill() {
  const t = useText()
  return <Pill tone="today">{t('pills.today')}</Pill>
}

/** A follow-up marked done on the dashboard, until it's next opened (Decision 8). */
export function DonePill() {
  const t = useText()
  return (
    <Pill tone="today" icon={CHECK}>
      {t('pills.done')}
    </Pill>
  )
}

export function UpcomingPill() {
  const t = useText()
  return (
    <Pill tone="upcoming" icon={CALENDAR_CLOCK}>
      {t('pills.upcoming')}
    </Pill>
  )
}

export function StatusPill({ status }: { status: StatusId }) {
  useText()
  return <Pill tone={status}>{statusName(status)}</Pill>
}

/** "35% probability", shown when a probability was set by hand. */
export function ProbabilityPill({ value }: { value: number }) {
  const t = useText()
  return <Pill tone="neutral">{t('pills.probability', { percent: formatPercent(value) })}</Pill>
}
