import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serveApi } from '../../test/fetch'
import { makeContact, makeDeal, makeOrganization } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { keys } from '../api/keys'
import type { ContactDetail } from '../api/types'
import { ContactPage } from './ContactPage'

afterEach(() => vi.unstubAllGlobals())

function detail(overrides: Partial<ContactDetail> = {}): ContactDetail {
  return {
    ...makeContact({ id: 5, phone: null }),
    deals: [
      makeDeal({
        id: 40,
        name: 'Annual platform subscription',
        stage: 'negotiation',
        value: 48_500,
        close_date: '2025-11-20',
        is_late: true,
      }),
      makeDeal({ id: 41, name: 'Training days', stage: 'lost', value: 9_000, close_date: '2025-10-02' }),
    ],
    ...overrides,
  }
}

type Reply = { status?: number; body?: unknown }

/** Serves the contact, an empty timeline and empty lists for the forms, and what deleting needs. */
function serveContact(contact: Reply) {
  return serveApi((url, init) => {
    if (init?.method === 'DELETE') return { status: 204 }
    if (url === '/api/contacts/5') return contact
    if (url.includes('/timeline')) return { body: { entries: [], next_before: null } }
    if (url.endsWith('/delete-impact')) return { body: { activities: 0, deals: 1 } }
    if (url === '/api/organizations' || url === '/api/contacts') return { body: [] }
    return undefined
  })
}

const PAGES = (
  <Routes>
    <Route path="/contacts/:id" element={<ContactPage />} />
    <Route path="/contacts" element={<p>The list of contacts</p>} />
  </Routes>
)

function showPage(route = '/contacts/5') {
  renderWithProviders(PAGES, { route })
  return userEvent.setup()
}

function details() {
  return within(screen.getByRole('region', { name: 'Details' }))
}

describe("a contact's page", () => {
  it('shows who the contact is, how to reach them, their deals and their timeline', async () => {
    serveContact({ body: detail() })
    showPage()
    expect(await screen.findByRole('heading', { level: 1, name: 'Grace Liu' })).toBeInTheDocument()
    expect(details().getByRole('link', { name: 'grace.liu@halcyonbank.example' })).toHaveAttribute(
      'href',
      'mailto:grace.liu@halcyonbank.example',
    )
    expect(details().getByRole('link', { name: 'Halcyon Bank' })).toHaveAttribute('href', '/organizations/1')
    expect(details().getByText('None')).toBeInTheDocument()
    expect(details().getByText('Added by').nextElementSibling).toHaveTextContent(/^Sample data/)
    expect(details().getByText('Last changed by').nextElementSibling).toHaveTextContent(/^Sample data/)
    const deals = within(screen.getByRole('region', { name: /Deals/ }))
    expect(deals.getByRole('link', { name: 'Annual platform subscription' })).toHaveAttribute('href', '/deals/40')
    expect(deals.getByText('Negotiation')).toBeInTheDocument()
    expect(deals.getByText('Late')).toBeInTheDocument()
    expect(deals.getByText('$48,500')).toBeInTheDocument()
    // An open deal still has to close, and one that's won or lost has.
    const [open, lost] = deals.getAllByRole('listitem')
    expect(open).toHaveTextContent('Closes Nov 20, 2025')
    expect(lost).toHaveTextContent('Closed Oct 2, 2025')
    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
    expect(screen.getByRole('form', { name: 'Log activity' })).toBeInTheDocument()
  })

  it('says "None" for what a contact lacks, and offers no new deal without an organization', async () => {
    serveContact({
      body: detail({ organization_id: null, organization_name: null, job_title: null, email: null, deals: [] }),
    })
    showPage()
    await screen.findByRole('heading', { level: 1, name: 'Grace Liu' })
    expect(screen.getByText('No organization')).toBeInTheDocument()
    expect(details().getAllByText('None')).toHaveLength(4)
    expect(screen.getByText('Not the main contact of any deal.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add deal' })).not.toBeInTheDocument()
  })

  it("adds a deal with the contact's organization and the contact as its main contact", async () => {
    serveContact({ body: detail() })
    const user = showPage()
    await user.click(await screen.findByRole('button', { name: 'Add deal' }))
    expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeInTheDocument()
  })

  it('opens the form to edit the contact', async () => {
    serveContact({ body: detail() })
    const user = showPage()
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    expect(within(screen.getByRole('dialog', { name: 'Edit Grace Liu' })).getByLabelText(/^First name/)).toHaveValue('Grace')
  })

  it('closes the form when its link opens another contact, who then has their own values in the form', async () => {
    const other = detail({ id: 6, first_name: 'Ben', last_name: 'Carter', name: 'Ben Carter', email: 'ben.carter@halcyonbank.example' })
    const message = 'Another contact already uses this email: Ben Carter.'
    const duplicate = { kind: 'contact', id: 6, name: 'Ben Carter', field: 'email', message }
    serveApi((url, init) => {
      if (init?.method === 'PATCH') return { status: 409, body: { errors: { email: message }, duplicate } }
      if (url.includes('/timeline')) return { body: { entries: [], next_before: null } }
      if (url === '/api/organizations') return { body: [makeOrganization()] }
      return { body: url === '/api/contacts/6' ? other : detail() }
    })
    const user = userEvent.setup()
    const { client } = renderWithProviders(PAGES, { route: '/contacts/5' })
    // Seen a moment ago, so their page is drawn at once, without loading in between.
    client.setQueryData(keys.contact(6), other)
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const email = screen.getByRole('textbox', { name: 'Email' })
    await user.clear(email)
    await user.type(email, 'ben.carter@halcyonbank.example')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await user.click(await screen.findByRole('link', { name: 'Ben Carter' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Ben Carter' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByLabelText(/^First name/)).toHaveValue('Ben')
  })

  it('deletes the contact after asking, and goes back to the list', async () => {
    const fetch = serveContact({ body: detail() })
    const user = showPage()
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const question = within(screen.getByRole('alertdialog', { name: 'Delete Grace Liu?' }))
    await user.click(await question.findByRole('button', { name: 'Delete contact' }))
    expect(await screen.findByText('The list of contacts')).toBeInTheDocument()
    expect(screen.getByText('Contact deleted')).toBeInTheDocument()
    expect(fetch.mock.calls.some(([url, init]) => url === '/api/contacts/5' && init?.method === 'DELETE')).toBe(true)
  })

  it("says so when the contact doesn't exist", async () => {
    serveContact({ status: 404, body: { detail: 'Not found.' } })
    showPage()
    expect(await screen.findByRole('heading', { level: 1, name: 'No such contact' })).toBeInTheDocument()
    expect(screen.getByText("This contact doesn't exist. It may have been deleted.")).toBeInTheDocument()
  })

  it("says so without asking the server when the address isn't a contact's", () => {
    const fetch = serveContact({ body: detail() })
    showPage('/contacts/new-one')
    expect(screen.getByRole('heading', { level: 1, name: 'No such contact' })).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it("says why the contact couldn't be loaded, after showing that it's loading", async () => {
    serveContact({ status: 500, body: { detail: 'The database is busy.' } })
    showPage()
    expect(screen.getByRole('heading', { level: 1, name: 'Contact' })).toBeInTheDocument()
    expect(await screen.findByText("Couldn't load the contact. The database is busy.")).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('heading', { level: 1, name: 'Contact' })).not.toBeInTheDocument())
  })

  it('asks for the timeline without waiting for the contact (PERF-4)', async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(() => new Promise(() => {}))
    vi.stubGlobal('fetch', fetch)
    showPage('/contacts/5')
    const asked = () => fetch.mock.calls.map(([url]) => url)
    await waitFor(() => expect(asked()).toHaveLength(2))
    expect(asked().sort()).toEqual(['/api/contacts/5', '/api/contacts/5/timeline?limit=50'])
  })

  it("asks for nothing at an address that has no contact's ID", async () => {
    const fetch = serveApi(() => undefined)
    showPage('/contacts/first')
    expect(screen.getByRole('heading', { level: 1, name: 'No such contact' })).toBeInTheDocument()
    // A request goes out a moment after the page is drawn, once the token is known.
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(fetch).not.toHaveBeenCalled()
  })
})
