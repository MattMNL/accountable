// Dates and times, written the chosen language's way in the spec's formats. Dates such as close dates are
// "2026-12-15" strings, read as local dates so they never move a day. Times come from the API in UTC with a "Z".
import { addDays, differenceInMinutes, format, isSameYear, isValid, parseISO } from 'date-fns'
import { perLanguage, t } from './language'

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

type Format = Omit<Intl.DateTimeFormatOptions, 'timeZone'>

/** Writes dates in one format, the chosen language's way (Decision 44). The browser's formatter keeps the time zone it
 * was made in, so after a journey it would show dates a day off. It's given the date's local parts as if they were UTC
 * instead. */
function writer(format: Format): (date: Date) => string {
  const formatter = perLanguage((locale) => new Intl.DateTimeFormat(locale, { ...format, timeZone: 'UTC' }))
  return (date) => {
    const local = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes())
    // Some browsers put a narrow space before "PM".
    return formatter()
      .format(local)
      .replace(/\u202f/g, ' ')
  }
}

const DAY = { month: 'short', day: 'numeric' } as const
const TIME = { hour: 'numeric', minute: '2-digit' } as const
const YEAR = { year: 'numeric' } as const

const writeDay = writer(DAY)
const writeDayAndYear = writer({ ...DAY, ...YEAR })
const writeTime = writer(TIME)
const writeMoment = writer({ ...DAY, ...TIME })
const writeMomentAndYear = writer({ ...DAY, ...YEAR, ...TIME })
const writeFullMoment = writer({ weekday: 'long', day: 'numeric', month: 'long', ...YEAR, ...TIME })
const writeLongDate = writer({ weekday: 'long', day: 'numeric', month: 'long' })
const writeMonth = {
  short: writer({ month: 'short' }),
  long: writer({ month: 'long' }),
  withYear: writer({ month: 'long', ...YEAR }),
}

const ago = perLanguage((locale) => new Intl.RelativeTimeFormat(locale))

/** Dutch and Spanish write days and months small, except at the start of a line of their own. */
function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** "Dec 15" in the current year, "Jan 28, 2027" otherwise. In Dutch: "15 dec" and "28 jan 2027". */
export function formatDate(value: string | Date, today: Date = new Date()): string {
  const date = asDate(value)
  return isSameYear(date, today) ? writeDay(date) : writeDayAndYear(date)
}

const dateLabels = perLanguage(() => ({ year: -1, labels: new Map<string, string>() }))

/** formatDate for a "2026-12-15" date, remembered: a board or a table shows the same few hundred
 * dates many times over (PERF-1). */
export function dateLabel(value: string, today: Date = new Date()): string {
  const kept = dateLabels()
  if (today.getFullYear() !== kept.year) {
    kept.labels.clear()
    kept.year = today.getFullYear()
  }
  let label = kept.labels.get(value)
  if (label === undefined) {
    label = formatDate(value, today)
    kept.labels.set(value, label)
  }
  return label
}

/** "3:30 PM" or "15:30" */
export function formatTime(value: string | Date): string {
  return writeTime(asDate(value))
}

/** "Dec 15, 3:30 PM" or "15 dec, 15:30" */
export function formatMoment(value: string | Date, today: Date = new Date()): string {
  const date = asDate(value)
  return isSameYear(date, today) ? writeMoment(date) : writeMomentAndYear(date)
}

/** "Tuesday, December 15, 2026 at 3:30 PM", for tooltips. */
export function formatFullMoment(value: string | Date): string {
  return writeFullMoment(asDate(value))
}

/** "Tuesday, December 15" or "Dinsdag 15 december", the dashboard's date line. */
export function formatLongDate(value: string | Date): string {
  return capitalized(writeLongDate(asDate(value)))
}

/** "2 hours ago" within the last 24 hours, and the date after that. */
export function formatAgo(value: string | Date, now: Date = new Date()): string {
  const moment = asDate(value)
  const minutes = differenceInMinutes(now, moment)
  if (minutes < 0 || minutes >= 24 * 60) return formatDate(moment, now)
  if (minutes < 1) return t('time.justNow')
  return minutes < 60 ? ago().format(-minutes, 'minute') : ago().format(-Math.floor(minutes / 60), 'hour')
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
  return { month: capitalized(writeMonth.short(date)), day: String(date.getDate()) }
}

/** "Jan" or "January" for a "2026-01" month, for a chart's axis or in a sentence. */
export function formatMonth(month: string, style: 'short' | 'long' = 'short'): string {
  return writeMonth[style](parseISO(`${month}-01`))
}

/** "January 2026" for a "2026-01" month, at the start of a line. */
export function formatMonthAndYear(month: string): string {
  return capitalized(writeMonth.withYear(parseISO(`${month}-01`)))
}
