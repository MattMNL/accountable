import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Month } from '../../api/types'
import { giveElementsHeight } from '../../test/layout'
import { chooseLanguage } from '../../test/language'
import { renderWithProviders } from '../../test/render'
import { PHONE_SIZE, setWindowSize } from '../../test/screen'
import { RevenueChart } from './RevenueChart'

// The chart only draws at a size, which jsdom doesn't lay out.
giveElementsHeight()

/** The twelve months of 2026, with the revenue won and the deals in each. */
function year(won: [value: number, count: number][]): Month[] {
  return won.map(([value, count], index) => ({ month: `2026-${String(index + 1).padStart(2, '0')}`, value, count }))
}

const MONTHS = year([
  [20_000, 1],
  [35_000, 2],
  [18_000, 1],
  [40_000, 2],
  [52_000, 3],
  [61_000, 2],
  [12_000, 1],
  [27_000, 2],
  [33_000, 2],
  [45_000, 2],
  [80_000, 2],
  [91_000, 2],
])

function chart() {
  return screen.getByRole('group', { name: 'Revenue won, last 12 months' })
}

/** The drawing, which comes a moment after the rest (Decision 45). */
function drawing() {
  return screen.findByRole('application', { name: 'Revenue won per month' })
}

describe('RevenueChart', () => {
  it('shows its title, figure, summary and "Show as table" at once, then draws the line', async () => {
    renderWithProviders(<RevenueChart months={MONTHS} />)
    expect(within(chart()).getByRole('heading', { name: 'Revenue won, last 12 months' })).toBeInTheDocument()
    expect(within(chart()).getByText('$514,000', { selector: 'p' })).toBeInTheDocument()
    expect(within(chart()).getByRole('button', { name: 'Show as table' })).toBeInTheDocument()
    expect(screen.queryByRole('application')).toBeNull()
    expect(chart()).toContainElement(await drawing())
  })

  it("heads the chart with the year's revenue and a summary of its months", () => {
    renderWithProviders(<RevenueChart months={MONTHS} />)
    expect(within(chart()).getByText('$514,000', { selector: 'p' })).toBeInTheDocument()
    expect(
      within(chart()).getByText('22 deals won. Revenue ranged from $12,000 in July to $91,000 in December.', { selector: 'p' }),
    ).toBeInTheDocument()
  })

  it('labels the latest month at the end of the line', async () => {
    renderWithProviders(<RevenueChart months={MONTHS} />)
    await drawing()
    expect(screen.getByText('$91,000', { selector: 'text' })).toBeInTheDocument()
    expect(screen.queryByText('$80,000', { selector: 'text' })).toBeNull()
  })

  it('names every month, every third on an upright phone, or every sixth with large text, with the latest value above the end of its line', async () => {
    const months = () => screen.getAllByText(/^[A-Z][a-z]{2}$/, { selector: 'tspan' }).map((label) => label.textContent)
    const latest = () => screen.getByText('$91,000', { selector: 'text' })
    const resize = setWindowSize(844, 390)
    renderWithProviders(<RevenueChart months={MONTHS} />)
    await drawing()
    expect(months()).toHaveLength(12)
    expect(latest()).toHaveAttribute('text-anchor', 'start')
    resize(...PHONE_SIZE)
    expect(months()).toEqual(['Mar', 'Jun', 'Sep', 'Dec'])
    expect(latest()).toHaveAttribute('text-anchor', 'end')
    resize(195, 357)
    expect(months()).toEqual(['Jun', 'Dec'])
  })

  it("shows the first month's revenue and deals when the chart has the focus, and the next with the right arrow key", async () => {
    const user = userEvent.setup()
    renderWithProviders(<RevenueChart months={MONTHS} />)
    const line = await drawing()
    act(() => line.focus())
    expect((await screen.findByText('January 2026:')).parentElement).toHaveTextContent('January 2026: $20,000 from 1 deal')
    await user.keyboard('{ArrowRight}')
    expect((await screen.findByText('February 2026:')).parentElement).toHaveTextContent('February 2026: $35,000 from 2 deals')
  })

  it("lists every month's revenue and deals as a table, and goes back to the chart", async () => {
    const user = userEvent.setup()
    renderWithProviders(<RevenueChart months={MONTHS} />)
    await user.click(screen.getByRole('button', { name: 'Show as table' }))
    const table = screen.getByRole('table', { name: 'Revenue won per month' })
    const rows = within(table).getAllByRole('row')
    expect(rows).toHaveLength(13)
    expect(rows[12]).toHaveTextContent('December 2026$91,0002')
    await user.click(screen.getByRole('button', { name: 'Show as chart' }))
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('says when nothing was won', () => {
    renderWithProviders(<RevenueChart months={year(Array.from({ length: 12 }, () => [0, 0]))} />)
    expect(within(chart()).getByText('$0', { selector: 'p' })).toBeInTheDocument()
    expect(within(chart()).getByText('Nothing won in the last 12 months.', { selector: 'p' })).toBeInTheDocument()
  })

  it('changes language with its months, its axis and its latest value', async () => {
    renderWithProviders(<RevenueChart months={MONTHS} />)
    await drawing()
    expect(screen.getByText('$100K', { selector: 'tspan' })).toBeInTheDocument()
    chooseLanguage('nl')
    const drawn = [...document.querySelectorAll('svg text')].map((label) => label.textContent?.replaceAll('\u00a0', ' '))
    expect(drawn).toEqual(expect.arrayContaining(['mrt', 'mei', 'okt', '$ 100K', '$ 91.000']))
    expect(drawn).not.toContain('$100K')
    expect(drawn).not.toContain('Mar')
  })
})
