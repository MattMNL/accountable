import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serveApi } from '../../test/fetch'
import { makeDeal } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { keys } from '../api/keys'
import type { Deal } from '../api/types'
import { DealPage } from './DealPage'

afterEach(() => vi.unstubAllGlobals())

const DEAL = makeDeal({
  updated_by_name: 'Dana Ortiz',
  id: 5,
  name: 'Annual platform subscription',
  organization_id: 1,
  organization_name: 'Halcyon Bank',
  main_contact_id: 1,
  main_contact_name: 'Grace Liu',
  stage: 'proposal',
  value: 48_500,
  probability: 50,
  probability_by_hand: false,
})

/** The deal's page, its timeline and what deleting it would take. */
function serveDeal(deal: Deal | null = DEAL) {
  return serveApi((url, init) => {
    if (init?.method === 'DELETE') return { status: 204 }
    if (deal && url === `/api/deals/${deal.id}`) return { body: deal }
    if (url.includes('/timeline')) return { body: { entries: [], next_before: null } }
    if (url.endsWith('/delete-impact')) return { body: { activities: 2 } }
    if (url === '/api/organizations') return { body: [] }
    return undefined
  })
}

function renderPage(path = '/deals/5') {
  return renderWithProviders(
    <Routes>
      <Route path="/deals/:id" element={<DealPage />} />
      <Route path="/deals" element={<p>The list of deals</p>} />
    </Routes>,
    { route: path },
  )
}

function detail(term: string): HTMLElement {
  const dt = screen.getAllByRole('term').find((element) => element.textContent === term)
  return dt?.nextElementSibling as HTMLElement
}

describe('DealPage', () => {
  it('shows the deal: its name, organization, value, stage, probability, close date and main contact', async () => {
    serveDeal()
    renderPage()
    expect(await screen.findByRole('heading', { level: 1, name: 'Annual platform subscription' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Deals' })).toHaveAttribute('href', '/deals')
    expect(within(detail('Value')).getByText('$48,500')).toBeInTheDocument()
    expect(detail('Probability')).toHaveTextContent('50% usual for Proposal')
    expect(within(detail('Organization')).getByRole('link', { name: 'Halcyon Bank' })).toHaveAttribute('href', '/organizations/1')
    expect(within(detail('Main contact')).getByRole('link', { name: 'Grace Liu' })).toHaveAttribute('href', '/contacts/1')
    expect(screen.getByRole('radio', { name: 'Proposal' })).toBeChecked()
    expect(screen.queryByText('Late')).not.toBeInTheDocument()
    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
    // Who added it and who last changed it (WHO-2).
    expect(detail('Added by')).toHaveTextContent(/^Sample data/)
    expect(detail('Last changed by')).toHaveTextContent(/^Dana Ortiz/)
  })

  it('says when the probability was set by hand, when the deal is late and when it has no main contact', async () => {
    serveDeal(
      makeDeal({ ...DEAL, probability: 70, probability_by_hand: true, is_late: true, main_contact_id: null, main_contact_name: null }),
    )
    renderPage()
    await screen.findByRole('heading', { level: 1, name: 'Annual platform subscription' })
    expect(detail('Probability')).toHaveTextContent('70% set by hand')
    expect(detail('Main contact')).toHaveTextContent('None')
    expect(screen.getAllByText('Late')).toHaveLength(2)
  })

  it('opens the deal in the form from Edit', async () => {
    serveDeal()
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    expect(screen.getByRole('dialog', { name: 'Edit Annual platform subscription' })).toBeInTheDocument()
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Annual platform subscription')
  })

  it('closes the form when the address changes to another deal, which then has its own values in the form', async () => {
    const other = makeDeal({ id: 6, name: 'Pilot project', value: 9_000 })
    serveApi((url) => {
      if (url.includes('/timeline')) return { body: { entries: [], next_before: null } }
      if (url === '/api/organizations') return { body: [] }
      return { body: url === '/api/deals/6' ? other : DEAL }
    })
    const user = userEvent.setup()
    const { client } = renderWithProviders(
      <>
        <Link to="/deals/6">The browser’s Back</Link>
        <Routes>
          <Route path="/deals/:id" element={<DealPage />} />
        </Routes>
      </>,
      { route: '/deals/5' },
    )
    // Seen a moment ago, so its page is drawn at once, without loading in between.
    client.setQueryData(keys.deal(6), other)
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Annual platform subscription')
    // The browser's own button works while a dialog covers the page, so this isn't a click by a user on the page.
    fireEvent.click(screen.getByText('The browser’s Back'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Pilot project' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Pilot project')
  })

  it('asks before deleting the deal, deletes it and goes back to the list', async () => {
    const fetch = serveDeal()
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Annual platform subscription?' })
    expect(await within(dialog).findByText(/2 activities/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete deal' }))
    expect(await screen.findByText('The list of deals')).toBeInTheDocument()
    expect(await screen.findByText('Deal deleted')).toBeInTheDocument()
    expect(fetch.mock.calls.find(([, init]) => init?.method === 'DELETE')?.[0]).toBe('/api/deals/5')
  })

  it('says the deal doesn’t exist when the server has no such deal', async () => {
    serveDeal(null)
    renderPage('/deals/42')
    expect(await screen.findByRole('heading', { level: 1, name: 'No such deal' })).toBeInTheDocument()
    expect(screen.getByText("This deal doesn't exist. It may have been deleted.")).toBeInTheDocument()
  })

  it('says the deal doesn’t exist when the address has no number', () => {
    const fetch = serveDeal()
    renderPage('/deals/pilot')
    expect(screen.getByRole('heading', { level: 1, name: 'No such deal' })).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('says why when the deal couldn’t be loaded', async () => {
    serveApi(() => ({ status: 500, body: { detail: 'The database is busy.' } }))
    renderPage()
    expect(await screen.findByText("Couldn't load the deal. The database is busy.")).toBeInTheDocument()
  })

  it('shows the page’s outline while the deal loads', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    )
    renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'Deal' })).toBeInTheDocument()
    expect(await screen.findByRole('status', { name: 'Loading the deal' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Deals' })).toBeInTheDocument()
  })

  it('asks for the timeline without waiting for the deal (PERF-4)', async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(() => new Promise(() => {}))
    vi.stubGlobal('fetch', fetch)
    renderPage('/deals/5')
    const asked = () => fetch.mock.calls.map(([url]) => url)
    await waitFor(() => expect(asked()).toHaveLength(2))
    expect(asked().sort()).toEqual(['/api/deals/5', '/api/deals/5/timeline?limit=50'])
  })

  it("asks for nothing at an address that has no deal's ID", async () => {
    const fetch = serveApi(() => undefined)
    renderPage('/deals/first')
    expect(screen.getByRole('heading', { level: 1, name: 'No such deal' })).toBeInTheDocument()
    // A request goes out a moment after the page is drawn, once the token is known.
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(fetch).not.toHaveBeenCalled()
  })
})
