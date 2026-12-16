import { CalendarClock, Check, Clock } from 'lucide-react'
import type { ReactNode } from 'react'
import type { StatusId } from '../api/types'
import { cx } from '../lib/cx'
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
  return (
    <Pill tone="alert" icon={CLOCK}>
      Late
    </Pill>
  )
}

export function OverduePill() {
  return (
    <Pill tone="alert" icon={CLOCK}>
      Overdue
    </Pill>
  )
}

export function TodayPill() {
  return <Pill tone="today">Today</Pill>
}

/** A follow-up marked done on the dashboard, until it's next opened (Decision 8). */
export function DonePill() {
  return (
    <Pill tone="today" icon={CHECK}>
      Done
    </Pill>
  )
}

export function UpcomingPill() {
  return (
    <Pill tone="upcoming" icon={CALENDAR_CLOCK}>
      Upcoming
    </Pill>
  )
}

export function StatusPill({ status }: { status: StatusId }) {
  return <Pill tone={status}>{statusName(status)}</Pill>
}

/** "35% probability", shown when a probability was set by hand. */
export function ProbabilityPill({ value }: { value: number }) {
  return <Pill tone="neutral">{value}% probability</Pill>
}
