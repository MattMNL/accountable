import { dateLabel, formatAgo, formatMoment } from '../lib/dates'
import { useText } from '../lib/language'
import { FullDateTip } from './FullDateTip'

type DateProps = {
  value: string
  /** In a sentence a date has the text's own font. In the numbers' font its spaces look doubled. */
  isInSentence?: boolean
}

/** A date such as a close date: "Dec 15", or "Jan 28, 2027" in another year. */
export function DateText({ value, isInSentence = false }: DateProps) {
  useText()
  return (
    <time dateTime={value} className={isInSentence ? undefined : 'mono'}>
      {dateLabel(value)}
    </time>
  )
}

/** A time: "Dec 15, 3:30 PM", or "2 hours ago" with `ago`. It opens the full date. */
export function MomentText({ value, ago = false, className }: { value: string; ago?: boolean; className?: string }) {
  useText()
  return (
    <FullDateTip value={value} className={className}>
      {ago ? formatAgo(value) : formatMoment(value)}
    </FullDateTip>
  )
}
