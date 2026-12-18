import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../test/render'
import { ChartPanel, MiniTable } from './ChartPanel'

function renderPanel() {
  renderWithProviders(
    <ChartPanel
      title="Revenue won, last 12 months"
      headline="$91,000"
      summary="Up 12% on the year before."
      chart={<p>The chart</p>}
      table={
        <MiniTable
          caption="Revenue won by month"
          columns={[{ header: 'Month' }, { header: 'Revenue', numeric: true }]}
          rows={[
            ['Nov', '$91,000'],
            ['Dec', '$48,500'],
          ]}
        />
      }
      footer={<p>Closed deals only</p>}
    />,
  )
}

describe('ChartPanel', () => {
  it('shows the chart with its title, headline, summary and footer', () => {
    renderPanel()
    const panel = screen.getByRole('region', { name: 'Revenue won, last 12 months' })
    expect(within(panel).getByText('$91,000')).toBeInTheDocument()
    expect(within(panel).getByText('Up 12% on the year before.')).toBeInTheDocument()
    expect(within(panel).getByText('The chart')).toBeInTheDocument()
    expect(within(panel).getByText('Closed deals only')).toBeInTheDocument()
  })

  it('shows the same numbers as a table, and goes back to the chart (A11Y-6)', async () => {
    const user = userEvent.setup()
    renderPanel()
    await user.click(screen.getByRole('button', { name: 'Show as table' }))
    const table = screen.getByRole('table', { name: 'Revenue won by month' })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Month', 'Revenue'])
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Nov$91,000')
    expect(screen.queryByText('The chart')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Show as chart' }))
    expect(screen.getByText('The chart')).toBeInTheDocument()
  })
})

describe('MiniTable', () => {
  it('shows its rows on a dark panel too', () => {
    renderWithProviders(<MiniTable caption="Won this month" columns={[{ header: 'Deal' }]} rows={[['Northwind renewal']]} onDark />)
    expect(screen.getByRole('table', { name: 'Won this month' })).toHaveTextContent('Northwind renewal')
  })
})
