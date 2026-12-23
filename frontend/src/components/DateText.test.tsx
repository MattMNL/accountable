import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { DateText, MomentText } from './DateText'

// A time as the API sends it, from a local date and time.
function moment(hours: number, minutes = 0): string {
  return new Date(2026, 11, 17, hours, minutes).toISOString()
}

describe('DateText and MomentText', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 17, 12, 0))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('show a date without the year in this year, and with it in another', () => {
    render(
      <>
        <DateText value="2026-12-15" />
        <DateText value="2027-01-28" />
      </>,
    )
    expect(screen.getByText('Dec 15')).toHaveAttribute('datetime', '2026-12-15')
    expect(screen.getByText('Jan 28, 2027')).toBeInTheDocument()
  })

  it("show a date in the numbers' font, or in a sentence in the text's own", () => {
    render(
      <>
        <DateText value="2026-12-15" />
        <DateText value="2026-12-20" isInSentence />
      </>,
    )
    expect(screen.getByText('Dec 15')).toHaveClass('mono')
    expect(screen.getByText('Dec 20')).not.toHaveClass('mono')
  })

  it('show a time as a date and time, or how long ago, with the full date as the description', () => {
    renderWithProviders(
      <>
        <MomentText value={moment(9, 30)} />
        <MomentText value={moment(10)} ago className="when" />
      </>,
    )
    expect(screen.getByText('Dec 17, 9:30 AM')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2 hours ago' })).toHaveAccessibleDescription('Thursday, December 17, 2026 at 10:00 AM')
  })
})
