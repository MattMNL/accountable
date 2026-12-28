import { CalendarClock, Check, Clock } from 'lucide-react'
import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import { useText } from '../lib/language'
import styles from './Pill.module.css'

/** How a pill looks. Its words say what it means, so an area can use any of these for its own. */
export type Tone = 'alert' | 'neutral' | 'grey' | 'green' | 'marigold' | 'cerulean'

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
  return <Pill tone="green">{t('pills.today')}</Pill>
}

/** A follow-up marked done on the dashboard, until it's next opened (Decision 8). */
export function DonePill() {
  const t = useText()
  return (
    <Pill tone="green" icon={CHECK}>
      {t('pills.done')}
    </Pill>
  )
}

export function UpcomingPill() {
  const t = useText()
  return (
    <Pill tone="cerulean" icon={CALENDAR_CLOCK}>
      {t('pills.upcoming')}
    </Pill>
  )
}

/** A product that's off the price list (detail 30). Grey, because it needs no attention. */
export function ArchivedPill() {
  const t = useText()
  return <Pill tone="grey">{t('pills.archived')}</Pill>
}
