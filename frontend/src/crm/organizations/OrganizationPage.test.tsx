import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serveApi } from '../../test/fetch'
import { makeContact, makeDeal, makeOrganization } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { keys } from '../api/keys'
import type { OrganizationDetail } from '../api/types'
import { OrganizationPage } from './OrganizationPage'

afterEach(() => vi.unstubAllGlobals())

const HALCYON: OrganizationDetail = {
  ...makeOrganization({
    updated_by_name: 'Dana Ortiz',
    id: 1,
    name: 'Halcyon Bank',
    website: 'https://www.halcyonbank.example',
    industry: 'Financial services',
    notes: 'Prefers calls before 10.',
    open_deal_count: 1,
    open_value: 48_500,
  }),
  contacts: [
    makeContact({ id: 1, first_name: 'Grace', last_name: 'Liu', job_title: 'Head of Data', status: 'customer' }),
    makeContact({ id: 3, first_name: 'Ben', last_name: 'Carter', job_title: null }),
  ],
  deals: [
    makeDeal({ id: 5, name: 'Annual platform subscription', stage: 'proposal', close_date: '2025-12-01', is_late: true }),
    makeDeal({ id: 6, name: 'Onboarding and training', stage: 'won', close_date: '2025-11-03' }),
  ],
}

const EMPTY: OrganizationDetail = {
  ...makeOrganization({ id: 2, name: 'Atlas Freight', website: null, industry: null, notes: null, open_deal_count: 0, open_value: 0 }),
  contacts: [],
  deals: [],
}

function serveOrganization(organization: OrganizationDetail | null = HALCYON) {
  return serveApi((url, init) => {
    if (init?.method === 'DELETE') return { status: 204 }
    if (organization && url === `/api/organizations/${organization.id}`) return { body: organization }
    if (url === '/api/organizations') return { body: organization ? [organization] : [] }
    if (url.includes('/timeline')) return { body: { entries: [], next_before: null } }
    if (url.endsWith('/delete-impact')) return { body: { deals: 1, activities: 3, contacts: 2 } }
    return undefined
  })
}

function renderPage(path = '/organizations/1') {
  return renderWithProviders(
    <Routes>
      <Route path="/organizations/:id" element={<OrganizationPage />} />
      <Route path="/organizations" element={<p>The list of organizations</p>} />
    </Routes>,
    { route: path },
  )
}

function detail(term: string): HTMLElement {
  const dt = screen.getAllByRole('term').find((element) => element.textContent === term)
  return dt?.nextElementSibling as HTMLElement
}

function panel(title: string): HTMLElement {
  return screen.getByRole('region', { name: new RegExp(`^${title}`) })
}

describe('OrganizationPage', () => {
  it('shows the organization’s details, its contacts and its deals', async () => {
    serveOrganization()
    renderPage()
    expect(await screen.findByRole('heading', { level: 1, name: 'Halcyon Bank' })).toBeInTheDocument()
    expect(detail('Added by')).toHaveTextContent(/^Sample data/)
    expect(detail('Last changed by')).toHaveTextContent(/^Dana Ortiz/)
    expect(screen.getByRole('link', { name: 'Back to Organizations' })).toHaveAttribute('href', '/organizations')
    expect(within(detail('Website')).getByRole('link', { name: 'halcyonbank.example' })).toHaveAttribute(
      'href',
      'https://www.halcyonbank.example',
    )
    expect(detail('Industry')).toHaveTextContent('Financial services')
    expect(detail('Open deals')).toHaveTextContent('1, worth $48,500')
    expect(detail('Notes')).toHaveTextContent('Prefers calls before 10.')

    const contacts = panel('Contacts')
    expect(within(contacts).getByRole('link', { name: 'Grace Liu' })).toHaveAttribute('href', '/contacts/1')
    expect(within(contacts).getByText('Head of Data')).toBeInTheDocument()
    expect(within(contacts).getByRole('link', { name: 'Ben Carter' })).toBeInTheDocument()

    const deals = panel('Deals')
    expect(within(deals).getByRole('link', { name: 'Annual platform subscription' })).toHaveAttribute('href', '/deals/5')
    expect(within(deals).getByText('Late')).toBeInTheDocument()
    // An open deal still has to close, and one that's won or lost has.
    const [open, won] = within(deals).getAllByRole('listitem')
    expect(open).toHaveTextContent('Closes Dec 1, 2025')
    expect(won).toHaveTextContent('Closed Nov 3, 2025')
    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
  })

  it('says “None” for what an organization doesn’t have, and that it has no contacts or deals yet', async () => {
    serveOrganization(EMPTY)
    renderPage('/organizations/2')
    expect(await screen.findByRole('heading', { level: 1, name: 'Atlas Freight' })).toBeInTheDocument()
    expect(screen.getByText('No industry')).toBeInTheDocument()
    expect(detail('Website')).toHaveTextContent('None')
    expect(detail('Industry')).toHaveTextContent('None')
    expect(detail('Notes')).toHaveTextContent('None')
    expect(within(panel('Contacts')).getByText('No contacts yet.')).toBeInTheDocument()
    expect(within(panel('Deals')).getByText('No deals yet.')).toBeInTheDocument()
  })

  it('adds a contact or a deal at this organization', async () => {
    serveOrganization()
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Add contact' }))
    expect(screen.getByRole('dialog', { name: 'Add contact' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeInTheDocument()
    expect(await screen.findByLabelText(/^Organization/)).toHaveValue('1')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens the organization in the form from Edit', async () => {
    serveOrganization()
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    expect(screen.getByRole('dialog', { name: 'Edit Halcyon Bank' })).toBeInTheDocument()
  })

  it('closes the form when its link opens another organization, which then has its own values in the form', async () => {
    const message = 'Another organization already has this name: Atlas Freight.'
    const duplicate = { kind: 'organization', id: 2, name: 'Atlas Freight', field: 'name', message }
    serveApi((url, init) => {
      if (init?.method === 'PATCH') return { status: 409, body: { errors: { name: message }, duplicate } }
      if (url.includes('/timeline')) return { body: { entries: [], next_before: null } }
      return { body: url === '/api/organizations/2' ? EMPTY : HALCYON }
    })
    const user = userEvent.setup()
    const { client } = renderPage()
    // Seen a moment ago, so its page is drawn at once, without loading in between.
    client.setQueryData(keys.organization(2), EMPTY)
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const name = screen.getByLabelText(/^Name/)
    await user.clear(name)
    await user.type(name, 'Atlas Freight')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await user.click(await screen.findByRole('link', { name: 'Atlas Freight' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Atlas Freight' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByLabelText(/^Notes/)).toHaveValue('')
  })

  it('asks before deleting the organization, deletes it and goes back to the list', async () => {
    const fetch = serveOrganization()
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Halcyon Bank?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete organization' }))
    expect(await screen.findByText('The list of organizations')).toBeInTheDocument()
    expect(await screen.findByText('Organization deleted')).toBeInTheDocument()
    expect(fetch.mock.calls.find(([, init]) => init?.method === 'DELETE')?.[0]).toBe('/api/organizations/1')
  })

  it('says the organization doesn’t exist when the server has no such organization', async () => {
    serveOrganization(null)
    renderPage('/organizations/42')
    expect(await screen.findByRole('heading', { level: 1, name: 'No such organization' })).toBeInTheDocument()
  })

  it('says why when the organization couldn’t be loaded', async () => {
    serveApi(() => ({ status: 500, body: { detail: 'The database is busy.' } }))
    renderPage()
    expect(await screen.findByText("Couldn't load the organization. The database is busy.")).toBeInTheDocument()
  })

  it('shows the page’s outline while the organization loads', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    )
    renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'Organization' })).toBeInTheDocument()
    expect(await screen.findByRole('status', { name: 'Loading the organization' })).toBeInTheDocument()
  })

  it('asks for the timeline without waiting for the organization (PERF-4)', async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(() => new Promise(() => {}))
    vi.stubGlobal('fetch', fetch)
    renderPage('/organizations/5')
    const asked = () => fetch.mock.calls.map(([url]) => url)
    await waitFor(() => expect(asked()).toHaveLength(2))
    expect(asked().sort()).toEqual(['/api/organizations/5', '/api/organizations/5/timeline?limit=50'])
  })

  it("asks for nothing at an address that has no organization's ID", async () => {
    const fetch = serveApi(() => undefined)
    renderPage('/organizations/first')
    expect(screen.getByRole('heading', { level: 1, name: 'No such organization' })).toBeInTheDocument()
    // A request goes out a moment after the page is drawn, once the token is known.
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(fetch).not.toHaveBeenCalled()
  })
})
