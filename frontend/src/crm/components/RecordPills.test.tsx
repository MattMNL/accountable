import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProbabilityPill, StatusPill } from './RecordPills'

describe("the CRM's pills", () => {
  it('always say what they mean in words, never by colour alone (A11Y-4)', () => {
    render(
      <>
        <StatusPill status="lead" />
        <StatusPill status="qualified" />
        <StatusPill status="customer" />
        <ProbabilityPill value={35} />
      </>,
    )
    for (const text of ['Lead', 'Qualified', 'Customer', '35% probability']) expect(screen.getByText(text)).toBeInTheDocument()
  })

  it('give each status its own colour', () => {
    render(
      <>
        <StatusPill status="lead" />
        <StatusPill status="qualified" />
        <StatusPill status="customer" />
      </>,
    )
    expect(screen.getByText('Lead')).toHaveClass('cerulean')
    expect(screen.getByText('Qualified')).toHaveClass('marigold')
    expect(screen.getByText('Customer')).toHaveClass('green')
  })
})
