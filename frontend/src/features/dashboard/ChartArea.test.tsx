import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { lazy } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Month } from '../../api/types'
import { chooseLanguage } from '../../test/language'
import { renderWithProviders } from '../../test/render'
import { ChartArea } from './ChartArea'
import { DealsWonChart } from './DealsWonChart'
import { RevenueChart } from './RevenueChart'

// The charts' file is gone, as for a tab left open since before a release.
vi.mock('./drawnCharts', () => {
  throw new Error('Failed to fetch dynamically imported module')
})

const MONTHS: Month[] = [
  { month: '2026-11', value: 80_000, count: 2 },
  { month: '2026-12', value: 91_000, count: 3 },
]
const PROBLEM = "Couldn't load the chart. Refresh this page, or show it as a table."

describe('a chart that can’t be loaded (Decision 45)', () => {
  // React logs the error itself.
  beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}))

  it('says so in its place, with its figure still there and its months as a table', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <RevenueChart months={MONTHS} />
        <DealsWonChart months={MONTHS} />
      </>,
    )
    const revenue = within(screen.getByRole('group', { name: 'Revenue won, last 12 months' }))
    const won = within(screen.getByRole('region', { name: 'Deals won, last 12 months' }))
    expect(await revenue.findByText(PROBLEM)).toBeInTheDocument()
    expect(await won.findByText(PROBLEM)).toBeInTheDocument()
    // A screen reader hears it, as it heard that the chart was loading.
    expect(revenue.getByRole('status')).toHaveTextContent(PROBLEM)
    expect(won.getByRole('status')).toHaveTextContent(PROBLEM)
    expect(revenue.getByText('$171,000')).toBeInTheDocument()
    expect(won.getByText('5 deals')).toBeInTheDocument()

    await user.click(revenue.getByRole('button', { name: 'Show as table' }))
    expect(revenue.getByRole('row', { name: 'December 2026 $91,000 3' })).toBeInTheDocument()
    await user.click(won.getByRole('button', { name: 'Show as table' }))
    expect(won.getByRole('row', { name: 'December 2026 3 $91,000' })).toBeInTheDocument()
    expect(screen.queryByText(PROBLEM)).toBeNull()
  })

  it('says so in the chosen language', async () => {
    renderWithProviders(<RevenueChart months={MONTHS} />)
    await screen.findByText(PROBLEM)
    chooseLanguage('nl')
    expect(
      screen.getByText('De grafiek kon niet worden geladen. Laad deze pagina opnieuw, of toon de cijfers als tabel.'),
    ).toBeInTheDocument()
  })
})

describe('a chart that takes a while', () => {
  it('has a grey shape in its place, after a moment', async () => {
    const Slow = lazy(() => new Promise<never>(() => {}))
    renderWithProviders(
      <ChartArea>
        <Slow />
      </ChartArea>,
    )
    expect(screen.queryByRole('status')).toBeNull()
    expect(await screen.findByRole('status', { name: 'Loading the chart' })).toBeInTheDocument()
  })
})
