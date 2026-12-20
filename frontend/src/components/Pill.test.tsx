import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DonePill, LatePill, OverduePill, ProbabilityPill, StatusPill, TodayPill, UpcomingPill } from './Pill'

describe('the pills', () => {
  it('always say what they mean in words, never by colour alone (A11Y-4)', () => {
    render(
      <>
        <LatePill />
        <OverduePill />
        <TodayPill />
        <DonePill />
        <UpcomingPill />
        <StatusPill status="customer" />
        <ProbabilityPill value={35} />
      </>,
    )
    for (const text of ['Late', 'Overdue', 'Today', 'Done', 'Upcoming', 'Customer', '35% probability']) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
  })
})
