// Dates and times in the spec's formats. Dates such as close dates are "2026-12-15" strings,
// read as local dates so they never move a day. Times come from the API in UTC with a "Z".
import { addDays, differenceInMinutes, format, isSameYear, isValid, parseISO } from 'date-fns'

/** A "2026-12-15" date as local midnight. `new Date('2026-12-15')` would be UTC midnight,
 * which is the day before anywhere west of London. */
export function parseDate(value: string): Date {
  return parseISO(value)
}

/** A "2026-12-15T15:30:00Z" time. */
export function parseMoment(value: string): Date {
  return parseISO(value)
}

function asDate(value: string | Date): Date {
  return typeof value === 'string' ? parseISO(value) : value
}

/** "Dec 15" in the current year, "Jan 28, 2027" otherwise. */
export function formatDate(value: string | Date, today: Date = new Date()): string {
  const date = asDate(value)
  return format(date, isSameYear(date, today) ? 'MMM d' : 'MMM d, yyyy')
}

const dateLabels = new Map<string, string>()
let dateLabelsYear = -1

/** formatDate for a "2026-12-15" date, remembered: a board or a table shows the same few hundred
 * dates many times over (PERF-1). */
export function dateLabel(value: string, today: Date = new Date()): string {
  if (today.getFullYear() !== dateLabelsYear) {
    dateLabels.clear()
    dateLabelsYear = today.getFullYear()
  }
  let label = dateLabels.get(value)
  if (label === undefined) {
    label = formatDate(value, today)
    dateLabels.set(value, label)
  }
  return label
}

/** "3:30 PM" */
export function formatTime(value: string | Date): string {
  return format(asDate(value), 'h:mm a')
}

/** "Dec 15, 3:30 PM" */
export function formatMoment(value: string | Date, today: Date = new Date()): string {
  return `${formatDate(value, today)}, ${formatTime(value)}`
}

/** "Tuesday, December 15, 2026 at 3:30 PM", for tooltips. */
export function formatFullMoment(value: string | Date): string {
  return format(asDate(value), "EEEE, MMMM d, yyyy 'at' h:mm a")
}

/** "Tuesday, December 15", the dashboard's date line. */
export function formatLongDate(value: string | Date): string {
  return format(asDate(value), 'EEEE, MMMM d')
}

/** "2 hours ago" within the last 24 hours, and the date after that. */
export function formatAgo(value: string | Date, now: Date = new Date()): string {
  const moment = asDate(value)
  const minutes = differenceInMinutes(now, moment)
  if (minutes < 0 || minutes >= 24 * 60) return formatDate(moment, now)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`
  const hours = Math.floor(minutes / 60)
  return hours === 1 ? '1 hour ago' : `${hours} hours ago`
}

/** An entry in the future is "Upcoming" (TL-1). */
export function isUpcoming(value: string | Date, now: Date = new Date()): boolean {
  return asDate(value).getTime() > now.getTime()
}

/** Today as "2026-12-15", in the computer's own time zone. */
export function todayISO(now: Date = new Date()): string {
  return format(now, 'yyyy-MM-dd')
}

export function addDaysISO(value: string, days: number): string {
  return format(addDays(parseDate(value), days), 'yyyy-MM-dd')
}

/** The value for an `<input type="datetime-local">`: "2026-12-15T15:30" in local time. */
export function toDateTimeInput(value: string | Date): string {
  return format(asDate(value), "yyyy-MM-dd'T'HH:mm")
}

/** An `<input type="datetime-local">` value as a UTC time for the API, or null if it isn't one. */
export function fromDateTimeInput(value: string): string | null {
  if (!value) return null
  const date = parseISO(value)
  return isValid(date) ? date.toISOString().replace(/\.\d{3}Z$/, 'Z') : null
}

/** "Dec" and "15", for the dashboard's date blocks. */
export function dateParts(value: string): { month: string; day: string } {
  const date = parseDate(value)
  return { month: format(date, 'MMM'), day: format(date, 'd') }
}

/** "Jan" or "January" for a "2026-01" month. */
export function formatMonth(month: string, style: 'short' | 'long' = 'short'): string {
  return format(parseISO(`${month}-01`), style === 'short' ? 'MMM' : 'MMMM')
}
