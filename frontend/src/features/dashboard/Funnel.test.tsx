import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { FunnelStep } from '../../api/types'
import { renderWithProviders } from '../../test/render'
import { Funnel } from './Funnel'

const FUNNEL: FunnelStep[] = [
  { stage: 'new', count: 40, value: 2_486_000, carried: null },
  { stage: 'qualified', count: 30, value: 1_900_000, carried: 76 },
  { stage: 'proposal', count: 18, value: 1_200_000, carried: 63 },
  { stage: 'negotiation', count: 10, value: 800_000, carried: 67 },
  { stage: 'won', count: 8, value: 566_000, carried: 71 },
]

const SUMMARY = '$566,000 of the $2,486,000 added reached Won.'

function panel() {
  return screen.getByRole('region', { name: 'Funnel, deals added in the last 12 months' })
}

function bars() {
  return screen.getByRole('group', { name: `Funnel of value reaching each stage. ${SUMMARY}` })
}

/** The figures shown for the stage the chart points at, or null when it points at none. */
function tooltip() {
  return screen.queryByText(/: \$[\d,]+ from \d+ deals?$/)?.textContent ?? null
}

describe('Funnel', () => {
  it('heads the funnel with the share of value won, and says between the bars how much carried on', () => {
    renderWithProviders(<Funnel funnel={FUNNEL} />)
    expect(within(panel()).getByText('23% of value won')).toBeInTheDocument()
    expect(within(panel()).getByText(SUMMARY)).toBeInTheDocument()
    expect(
      within(bars())
        .getAllByText(/carried on/)
        .map((band) => band.textContent),
    ).toEqual(['76% carried on', '63% carried on', '67% carried on', '71% carried on'])
    expect(within(bars()).getByText('$566,000')).toBeInTheDocument()
  })

  it('moves through the stages with the arrow keys, Home and End once it has the focus, and lets go with Escape', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Funnel funnel={FUNNEL} />)
    expect(tooltip()).toBeNull()
    act(() => bars().focus())
    expect(tooltip()).toBe('New: $2,486,000 from 40 deals')
    await user.keyboard('{ArrowUp}')
    expect(tooltip()).toBe('New: $2,486,000 from 40 deals')
    await user.keyboard('{ArrowDown}')
    expect(tooltip()).toBe('Qualified: $1,900,000 from 30 deals')
    await user.keyboard('{End}')
    expect(tooltip()).toBe('Won: $566,000 from 8 deals')
    await user.keyboard('{ArrowRight}')
    expect(tooltip()).toBe('Won: $566,000 from 8 deals')
    await user.keyboard('{ArrowLeft}')
    expect(tooltip()).toBe('Negotiation: $800,000 from 10 deals')
    await user.keyboard('{Home}')
    expect(tooltip()).toBe('New: $2,486,000 from 40 deals')
    await user.keyboard('{Escape}')
    expect(tooltip()).toBeNull()
    await user.keyboard('{ArrowDown}')
    expect(tooltip()).toBe('New: $2,486,000 from 40 deals')
    await user.tab()
    expect(tooltip()).toBeNull()
  })

  it('shows the figures of the stage under the pointer, until the pointer leaves', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Funnel funnel={FUNNEL} />)
    await user.hover(within(bars()).getByText('Proposal'))
    expect(tooltip()).toBe('Proposal: $1,200,000 from 18 deals')
    await user.unhover(within(bars()).getByText('Proposal'))
    expect(tooltip()).toBeNull()
  })

  it('keeps the stage the keys chose when the pointer leaves a funnel that has the focus', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Funnel funnel={FUNNEL} />)
    act(() => bars().focus())
    await user.hover(within(bars()).getByText('Won'))
    expect(tooltip()).toBe('Won: $566,000 from 8 deals')
    await user.unhover(within(bars()).getByText('Won'))
    expect(tooltip()).toBe('Won: $566,000 from 8 deals')
  })

  it('lists each stage reached as a table, with the share that carried on into it', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Funnel funnel={FUNNEL} />)
    await user.click(within(panel()).getByRole('button', { name: 'Show as table' }))
    const rows = within(screen.getByRole('table', { name: 'Funnel, deals added in the last 12 months' })).getAllByRole('row')
    expect(rows.map((row) => row.textContent)).toEqual([
      'Stage reachedDealsValueCarried on',
      'New40$2,486,000',
      'Qualified30$1,900,00076%',
      'Proposal18$1,200,00063%',
      'Negotiation10$800,00067%',
      'Won8$566,00071%',
    ])
  })

  it('says when no deals were added, without a share of value won', () => {
    const empty = FUNNEL.map((step) => ({ ...step, count: 0, value: 0, carried: null }))
    renderWithProviders(<Funnel funnel={empty} />)
    expect(within(panel()).getByText('No deals added in the last 12 months.')).toBeInTheDocument()
    expect(within(panel()).queryByText(/of value won/)).toBeNull()
    expect(within(panel()).queryByText(/carried on/)).toBeNull()
  })
})
