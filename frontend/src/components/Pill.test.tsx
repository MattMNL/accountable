import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ArchivedPill, DonePill, LatePill, OverduePill, TodayPill, UpcomingPill } from './Pill'

describe('the pills', () => {
  it('always say what they mean in words, never by colour alone (A11Y-4)', () => {
    render(
      <>
        <LatePill />
        <OverduePill />
        <TodayPill />
        <DonePill />
        <UpcomingPill />
        <ArchivedPill />
      </>,
    )
    for (const text of ['Late', 'Overdue', 'Today', 'Done', 'Upcoming', 'Archived']) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
  })
})
