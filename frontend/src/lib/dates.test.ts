import { afterEach, describe, expect, it } from 'vitest'
import { chooseLanguage } from '../test/language'
import {
  addDaysISO,
  dateLabel,
  dateParts,
  formatAgo,
  formatDate,
  formatFullMoment,
  formatLongDate,
  formatMonth,
  formatMonthAndYear,
  formatMoment,
  formatTime,
  fromDateTimeInput,
  isUpcoming,
  parseDate,
  parseMoment,
  toDateTimeInput,
  todayISO,
} from './dates'

const original = process.env.TZ
afterEach(() => {
  process.env.TZ = original
})

const today = new Date(2026, 11, 15, 10, 40)

describe('dates', () => {
  it('leaves out the year in the current year', () => {
    expect(formatDate('2026-12-15', today)).toBe('Dec 15')
    expect(formatDate('2026-01-02', today)).toBe('Jan 2')
    expect(formatDate('2027-01-28', today)).toBe('Jan 28, 2027')
    expect(formatDate('2025-12-31', today)).toBe('Dec 31, 2025')
  })

  it('remembers date labels, and starts again in a new year', () => {
    expect(dateLabel('2026-12-15', today)).toBe('Dec 15')
    expect(dateLabel('2026-12-15', today)).toBe('Dec 15')
    expect(dateLabel('2027-01-28', today)).toBe('Jan 28, 2027')
    expect(dateLabel('2027-01-28', new Date(2027, 0, 2))).toBe('Jan 28')
    expect(dateLabel('2026-12-15', new Date(2027, 0, 2))).toBe('Dec 15, 2026')
  })

  it('never moves a date by a day, in any time zone', () => {
    for (const zone of ['America/Los_Angeles', 'Pacific/Auckland', 'Europe/Amsterdam', 'UTC']) {
      process.env.TZ = zone
      expect(parseDate('2026-12-15').getDate()).toBe(15)
      expect(formatDate('2026-12-15', new Date(2026, 5, 1))).toBe('Dec 15')
      expect(formatDate('2027-01-01', new Date(2026, 5, 1))).toBe('Jan 1, 2027')
      expect(dateParts('2026-12-01')).toEqual({ month: 'Dec', day: '1' })
      expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01')
      expect(todayISO(new Date(2026, 11, 15, 23, 59))).toBe('2026-12-15')
    }
    // The time zone really did change: UTC midnight is the evening before in Los Angeles.
    process.env.TZ = 'America/Los_Angeles'
    expect(new Date('2026-12-15T00:00:00Z').getDate()).toBe(14)
  })

  it('shows times like 3:30 PM, in local time', () => {
    process.env.TZ = 'America/New_York'
    expect(formatTime('2026-12-15T20:30:00Z')).toBe('3:30 PM')
    expect(formatTime('2026-12-15T14:05:00Z')).toBe('9:05 AM')
    expect(formatFullMoment('2026-12-15T20:30:00Z')).toBe('Tuesday, December 15, 2026 at 3:30 PM')
  })

  it('says how long ago within a day, and the date after that', () => {
    const now = new Date('2026-12-15T12:00:00Z')
    expect(formatAgo('2026-12-15T11:59:40Z', now)).toBe('Just now')
    expect(formatAgo('2026-12-15T11:59:00Z', now)).toBe('1 minute ago')
    expect(formatAgo('2026-12-15T11:15:00Z', now)).toBe('45 minutes ago')
    expect(formatAgo('2026-12-15T11:00:00Z', now)).toBe('1 hour ago')
    expect(formatAgo('2026-12-15T10:00:00Z', now)).toBe('2 hours ago')
    expect(formatAgo('2026-12-14T12:30:00Z', now)).toBe('23 hours ago')
    expect(formatAgo(new Date(2026, 11, 13, 9), new Date(2026, 11, 15, 12))).toBe('Dec 13')
  })

  it('counts future times as upcoming', () => {
    const now = new Date('2026-12-15T12:00:00Z')
    expect(isUpcoming('2026-12-15T12:00:01Z', now)).toBe(true)
    expect(isUpcoming('2026-12-15T12:00:00Z', now)).toBe(false)
    expect(isUpcoming('2026-12-14T09:00:00Z', now)).toBe(false)
  })

  it('reads and writes date-and-time fields in local time', () => {
    process.env.TZ = 'America/New_York'
    expect(toDateTimeInput('2026-12-15T20:30:00Z')).toBe('2026-12-15T15:30')
    expect(fromDateTimeInput('2026-12-15T15:30')).toBe('2026-12-15T20:30:00Z')
    expect(fromDateTimeInput('')).toBeNull()
    expect(fromDateTimeInput('not a date')).toBeNull()
  })

  it('names days and months', () => {
    expect(formatLongDate('2026-12-15')).toBe('Tuesday, December 15')
    expect(formatMonth('2026-01')).toBe('Jan')
    expect(formatMonth('2026-01', 'long')).toBe('January')
    expect(formatMonthAndYear('2026-01')).toBe('January 2026')
  })

  it('reads a time from the API in UTC, and shows it as a date and a time', () => {
    process.env.TZ = 'UTC'
    expect(parseMoment('2026-12-15T15:30:00Z').getTime()).toBe(Date.UTC(2026, 11, 15, 15, 30))
    expect(formatMoment('2026-12-15T15:30:00Z', today)).toBe('Dec 15, 3:30 PM')
    expect(formatMoment('2027-01-28T09:05:00Z', today)).toBe('Jan 28, 2027, 9:05 AM')
  })

  it('shows the right day after the computer moves to another time zone, without a reload', () => {
    process.env.TZ = 'Europe/Amsterdam'
    expect(dateParts('2026-12-15').day).toBe('15')
    expect(formatLongDate('2026-12-15')).toBe('Tuesday, December 15')
    expect(formatTime('2026-12-15T15:30:00Z')).toBe('4:30 PM')
    process.env.TZ = 'America/Los_Angeles'
    expect(formatDate('2026-12-15', today)).toBe('Dec 15')
    expect(formatLongDate('2026-12-15')).toBe('Tuesday, December 15')
    expect(formatTime('2026-12-15T15:30:00Z')).toBe('7:30 AM')
  })
})

describe('dates in each language (LANG-3)', () => {
  const now = new Date('2026-12-15T12:00:00Z')

  /** Everything the app writes about a date, in the language of the moment. */
  function written() {
    process.env.TZ = 'UTC'
    return {
      day: dateLabel('2026-12-15', today),
      anotherYear: dateLabel('2027-01-28', today),
      time: formatTime('2026-12-15T15:30:00Z'),
      moment: formatMoment('2027-01-28T15:30:00Z', today),
      full: formatFullMoment('2026-12-15T15:30:00Z'),
      line: formatLongDate('2026-12-15'),
      block: dateParts('2026-12-15'),
      axis: formatMonth('2026-01'),
      month: formatMonth('2026-01', 'long'),
      monthAndYear: formatMonthAndYear('2026-01'),
      ago: ['2026-12-15T11:59:40Z', '2026-12-15T11:59:00Z', '2026-12-15T11:15:00Z', '2026-12-15T10:00:00Z'].map((at) => formatAgo(at, now)),
    }
  }

  it('writes them the Dutch way', () => {
    chooseLanguage('nl')
    expect(written()).toEqual({
      day: '15 dec',
      anotherYear: '28 jan 2027',
      time: '15:30',
      moment: '28 jan 2027, 15:30',
      full: 'dinsdag 15 december 2026 om 15:30',
      line: 'Dinsdag 15 december',
      block: { month: 'Dec', day: '15' },
      axis: 'jan',
      month: 'januari',
      monthAndYear: 'Januari 2026',
      ago: ['Zojuist', '1 minuut geleden', '45 minuten geleden', '2 uur geleden'],
    })
  })

  it('writes them the Spanish way', () => {
    chooseLanguage('es')
    expect(written()).toEqual({
      day: '15 dic',
      anotherYear: '28 ene 2027',
      time: '15:30',
      moment: '28 ene 2027, 15:30',
      full: 'martes, 15 de diciembre de 2026, 15:30',
      line: 'Martes, 15 de diciembre',
      block: { month: 'Dic', day: '15' },
      axis: 'ene',
      month: 'enero',
      monthAndYear: 'Enero de 2026',
      ago: ['Ahora mismo', 'hace 1 minuto', 'hace 45 minutos', 'hace 2 horas'],
    })
  })

  it('goes back to English without keeping a remembered date', () => {
    chooseLanguage('nl')
    expect(dateLabel('2026-12-15', today)).toBe('15 dec')
    chooseLanguage('en')
    expect(dateLabel('2026-12-15', today)).toBe('Dec 15')
  })
})
