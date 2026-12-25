import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Month } from '../../api/types'
import { giveElementsHeight } from '../../test/layout'
import { renderWithProviders } from '../../test/render'
import { DealsWonChart } from './DealsWonChart'

// The chart only draws at a size, which jsdom doesn't lay out.
giveElementsHeight()

/** The twelve months of 2026, with the deals won and their value in each. */
function year(counts: number[]): Month[] {
  return counts.map((count, index) => ({ month: `2026-${String(index + 1).padStart(2, '0')}`, value: count * 10_000, count }))
}

function panel() {
  return screen.getByRole('region', { name: 'Deals won, last 12 months' })
}

/** The drawing, which comes a moment after the rest (Decision 45). */
function drawing() {
  return screen.findByRole('application', { name: 'Deals won per month' })
}

describe('DealsWonChart', () => {
  it('shows its title, figure, summary and "Show as table" at once, then draws the bars', async () => {
    renderWithProviders(<DealsWonChart months={year([1, 2, 1, 0, 2, 1, 1, 2, 1, 2, 2, 3])} />)
    expect(within(panel()).getByRole('heading', { name: 'Deals won, last 12 months' })).toBeInTheDocument()
    expect(within(panel()).getByText('18 deals')).toBeInTheDocument()
    expect(within(panel()).getByText('The most were won in December: 3 deals.', { selector: 'p' })).toBeInTheDocument()
    expect(within(panel()).getByRole('button', { name: 'Show as table' })).toBeInTheDocument()
    expect(screen.queryByRole('application')).toBeNull()
    expect(panel()).toContainElement(await drawing())
  })

  it('heads the chart with the deals won this year, and labels the busiest month', async () => {
    renderWithProviders(<DealsWonChart months={year([1, 2, 1, 0, 2, 1, 1, 2, 1, 2, 2, 3])} />)
    expect(within(panel()).getByText('18 deals')).toBeInTheDocument()
    expect(within(panel()).getByText('The most were won in December: 3 deals.', { selector: 'p' })).toBeInTheDocument()
    await drawing()
    const labels = panel().querySelectorAll('.recharts-label-list text')
    expect([...labels].map((label) => label.textContent)).toEqual(['3'])
  })

  it('labels every month that ties for the most', async () => {
    renderWithProviders(<DealsWonChart months={year([3, 1, 0, 0, 0, 3, 0, 0, 0, 0, 0, 3])} />)
    expect(within(panel()).getByText('The most were won in January, June and December, 3 in each.', { selector: 'p' })).toBeInTheDocument()
    await drawing()
    expect(panel().querySelectorAll('.recharts-label-list text')).toHaveLength(3)
  })

  it("shows a month's deals and value when the chart has the focus, and the next with the right arrow key", async () => {
    const user = userEvent.setup()
    renderWithProviders(<DealsWonChart months={year([1, 2, 1, 0, 2, 1, 1, 2, 1, 2, 2, 3])} />)
    const bars = await drawing()
    act(() => bars.focus())
    expect((await screen.findByText('January 2026:')).parentElement).toHaveTextContent('January 2026: 1 deal won, $10,000')
    await user.keyboard('{ArrowRight}')
    expect((await screen.findByText('February 2026:')).parentElement).toHaveTextContent('February 2026: 2 deals won, $20,000')
  })

  it("lists every month's deals and value as a table", async () => {
    const user = userEvent.setup()
    renderWithProviders(<DealsWonChart months={year([1, 2, 1, 0, 2, 1, 1, 2, 1, 2, 2, 3])} />)
    await user.click(within(panel()).getByRole('button', { name: 'Show as table' }))
    const rows = within(screen.getByRole('table', { name: 'Deals won per month' })).getAllByRole('row')
    expect(rows).toHaveLength(13)
    expect(rows[1]).toHaveTextContent('January 20261$10,000')
    expect(rows[12]).toHaveTextContent('December 20263$30,000')
  })

  it('says when no deals were won, and labels no month', async () => {
    renderWithProviders(<DealsWonChart months={year(Array.from({ length: 12 }, () => 0))} />)
    expect(within(panel()).getByText('0 deals')).toBeInTheDocument()
    expect(within(panel()).getByText('No deals won in the last 12 months.', { selector: 'p' })).toBeInTheDocument()
    await drawing()
    expect(panel().querySelectorAll('.recharts-label-list text')).toHaveLength(0)
  })
})
