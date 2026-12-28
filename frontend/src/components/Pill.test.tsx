import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DonePill, LatePill, OverduePill, TodayPill, UpcomingPill } from './Pill'

describe('the pills', () => {
  it('always say what they mean in words, never by colour alone (A11Y-4)', () => {
    render(
      <>
        <LatePill />
        <OverduePill />
        <TodayPill />
        <DonePill />
        <UpcomingPill />
      </>,
    )
    for (const text of ['Late', 'Overdue', 'Today', 'Done', 'Upcoming']) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
  })
})
