import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Deal } from '../../api/types'
import { serveApi } from '../../test/fetch'
import { giveElementsHeight } from '../../test/layout'
import { makeDeal } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { DealsPage } from './DealsPage'

afterEach(() => vi.unstubAllGlobals())

const DEALS: Deal[] = [
  makeDeal({
    id: 1,
    name: 'Pilot project',
    organization_name: 'Atlas Freight',
    stage: 'new',
    value: 9_000,
    close_date: '2027-02-01',
    created_by_name: 'Dana Ortiz',
  }),
  makeDeal({
    id: 2,
    name: 'Annual platform subscription',
    stage: 'won',
    probability: 100,
    close_date: '2026-11-20',
    main_contact_id: null,
    main_contact_name: null,
  }),
  makeDeal({ id: 3, name: 'Data migration', stage: 'proposal', close_date: '2026-12-01', is_late: true }),
]

function serveDeals(deals: Deal[] = DEALS) {
  return serveApi((url) => {
    if (url === '/api/deals') return { body: deals }
    if (url === '/api/organizations') return { body: [] }
    if (url.endsWith('/delete-impact')) return { body: { activities: 0 } }
    return undefined
  })
}

function names(): string[] {
  const table = screen.getByRole('table', { name: 'Deals' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent ?? '')
}

describe('DealsPage', () => {
  giveElementsHeight()

  it('lists the deals by close date, with their count, links and late deals marked', async () => {
    serveDeals()
    renderWithProviders(<DealsPage />, { route: '/deals' })
    expect(await screen.findByRole('table', { name: 'Deals' })).toBeInTheDocument()
    expect(screen.getByText('3 deals')).toBeInTheDocument()
    expect(names()).toEqual(['Annual platform subscription', 'Data migration', 'Pilot project'])
    expect(screen.getByRole('link', { name: 'Pilot project' })).toHaveAttribute('href', '/deals/1')
    expect(screen.getByRole('link', { name: 'Atlas Freight' })).toHaveAttribute('href', '/organizations/1')
    expect(screen.getAllByRole('link', { name: 'Grace Liu' })).toHaveLength(2)
    const late = screen.getByRole('row', { name: /Data migration/ })
    expect(within(late).getByText('Late')).toBeInTheDocument()
  })

  it('filters by stage, with a count on each button', async () => {
    serveDeals()
    const user = userEvent.setup()
    renderWithProviders(<DealsPage />, { route: '/deals' })
    const filters = await screen.findByRole('group', { name: 'Filter by stage' })
    expect(within(filters).getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true')
    await user.click(within(filters).getByRole('button', { name: /^Open/ }))
    expect(names()).toEqual(['Data migration', 'Pilot project'])
    await user.click(within(filters).getByRole('button', { name: /^Won/ }))
    expect(names()).toEqual(['Annual platform subscription'])
    expect(within(filters).getByRole('button', { name: /^Won/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('sorts by stage in the order of the pipeline', async () => {
    serveDeals()
    const user = userEvent.setup()
    renderWithProviders(<DealsPage />, { route: '/deals' })
    await screen.findByRole('table', { name: 'Deals' })
    await user.click(screen.getByRole('button', { name: 'Stage' }))
    expect(names()).toEqual(['Pilot project', 'Data migration', 'Annual platform subscription'])
  })

  it('finds deals by their name, organization or main contact', async () => {
    serveDeals()
    const user = userEvent.setup()
    renderWithProviders(<DealsPage />, { route: '/deals' })
    await screen.findByRole('table', { name: 'Deals' })
    await user.type(screen.getByRole('searchbox', { name: 'Search deals' }), 'atlas')
    expect(names()).toEqual(['Pilot project'])
  })

  it('opens the form to add a deal, or to edit one from its row', async () => {
    serveDeals()
    const user = userEvent.setup()
    renderWithProviders(<DealsPage />, { route: '/deals' })
    await screen.findByRole('table', { name: 'Deals' })
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Edit Pilot project' }))
    expect(screen.getByRole('dialog', { name: 'Edit Pilot project' })).toBeInTheDocument()
  })

  it('asks before deleting a deal from its row', async () => {
    serveDeals()
    const user = userEvent.setup()
    renderWithProviders(<DealsPage />, { route: '/deals' })
    await screen.findByRole('table', { name: 'Deals' })
    await user.click(screen.getByRole('button', { name: 'Delete Data migration' }))
    expect(screen.getByRole('alertdialog', { name: 'Delete Data migration?' })).toBeInTheDocument()
  })

  it('offers to add the first deal when there are none', async () => {
    serveDeals([])
    renderWithProviders(<DealsPage />, { route: '/deals' })
    expect(await screen.findByText('No deals yet.')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Add deal' })).toHaveLength(2)
  })

  it('says why when the deals couldn’t be loaded', async () => {
    serveApi(() => ({ status: 500, body: { detail: 'The database is busy.' } }))
    renderWithProviders(<DealsPage />, { route: '/deals' })
    expect(await screen.findByText("Couldn't load the deals. The database is busy.")).toBeInTheDocument()
  })

  it('shows who added each one, and searches by it (WHO-2)', async () => {
    serveDeals()
    const user = userEvent.setup()
    renderWithProviders(<DealsPage />, { route: '/deals' })
    const table = await screen.findByRole('table', { name: 'Deals' })
    expect(within(table).getByRole('columnheader', { name: /Added by/ })).toBeInTheDocument()
    expect(within(screen.getByRole('row', { name: /Pilot project/ })).getByText('Dana Ortiz')).toBeInTheDocument()
    await user.type(screen.getByRole('searchbox', { name: 'Search deals' }), 'dana ortiz')
    expect(names()).toEqual(['Pilot project'])
  })
})
