import { dateLabel, formatAgo, formatFullMoment, formatMoment } from '../lib/dates'

/** A date such as a close date: "Dec 15", or "Jan 28, 2027" in another year. */
export function DateText({ value, className }: { value: string; className?: string }) {
  return (
    <time dateTime={value} className={className ? `mono ${className}` : 'mono'}>
      {dateLabel(value)}
    </time>
  )
}

/** A time: "Dec 15, 3:30 PM", or "2 hours ago" with `ago`. The full date shows on hover. */
export function MomentText({ value, ago = false, className }: { value: string; ago?: boolean; className?: string }) {
  return (
    <time dateTime={value} title={formatFullMoment(value)} className={className}>
      {ago ? formatAgo(value) : formatMoment(value)}
    </time>
  )
}
