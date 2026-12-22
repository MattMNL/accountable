import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Contact } from '../../api/types'
import { serveApi } from '../../test/fetch'
import { giveElementsHeight } from '../../test/layout'
import { makeContact } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { ContactsPage } from './ContactsPage'

afterEach(() => vi.unstubAllGlobals())
giveElementsHeight()

const CONTACTS = [
  makeContact({ id: 2, first_name: 'Grace', last_name: 'Liu', status: 'lead', phone: '+1 555 0100', created_by_name: 'Dana Ortiz' }),
  makeContact({ id: 3, first_name: 'Aisha', last_name: 'Rahman', status: 'customer', organization_id: null, organization_name: null }),
  makeContact({ id: 4, first_name: 'Ben', last_name: 'Carter', status: 'qualified', job_title: 'Buyer', email: null }),
]

/** Serves the contacts, an empty list of organizations for the form, and what deleting needs. */
function serveContacts(contacts: Contact[] = CONTACTS, list: { status?: number; body?: unknown } = { body: contacts }) {
  return serveApi((url, init) => {
    if (init?.method === 'DELETE') return { status: 204 }
    if (url === '/api/contacts') return list
    if (url.endsWith('/delete-impact')) return { body: { activities: 2, deals: 1 } }
    if (url === '/api/organizations') return { body: [] }
    return undefined
  })
}

function names() {
  const table = screen.getByRole('table', { name: 'Contacts' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent)
}

function showPage(route = '/contacts') {
  renderWithProviders(<ContactsPage />, { route })
  return userEvent.setup()
}

describe('the Contacts page', () => {
  it('lists the contacts by name, with links to them and their organizations, and counts them', async () => {
    serveContacts()
    showPage()
    expect(await screen.findByText('3 contacts')).toBeInTheDocument()
    expect(names()).toEqual(['Aisha Rahman', 'Ben Carter', 'Grace Liu'])
    expect(screen.getByRole('link', { name: 'Grace Liu' })).toHaveAttribute('href', '/contacts/2')
    expect(screen.getAllByRole('link', { name: 'Halcyon Bank' })[0]).toHaveAttribute('href', '/organizations/1')
    const aisha = screen.getByRole('link', { name: 'Aisha Rahman' }).closest('tr')!
    expect(within(aisha).queryByRole('link', { name: 'Halcyon Bank' })).not.toBeInTheDocument()
    expect(within(aisha).getByText('Customer')).toBeInTheDocument()
  })

  it('sorts by status in the order a contact moves through: lead, qualified, customer', async () => {
    serveContacts()
    const user = showPage()
    await screen.findByText('3 contacts')
    await user.click(screen.getByRole('button', { name: 'Status' }))
    expect(names()).toEqual(['Grace Liu', 'Ben Carter', 'Aisha Rahman'])
    await user.click(screen.getByRole('button', { name: 'Status' }))
    expect(names()).toEqual(['Aisha Rahman', 'Ben Carter', 'Grace Liu'])
  })

  it('shows only the contacts with the status chosen, with a count on each choice', async () => {
    serveContacts()
    const user = showPage()
    await screen.findByText('3 contacts')
    const filters = within(screen.getByRole('group', { name: 'Filter by status' }))
    expect(filters.getAllByRole('button').map((button) => button.textContent)).toEqual(['All3', 'Lead1', 'Qualified1', 'Customer1'])
    await user.click(filters.getByRole('button', { name: /^Customer/ }))
    expect(filters.getByRole('button', { name: /^Customer/ })).toHaveAttribute('aria-pressed', 'true')
    expect(names()).toEqual(['Aisha Rahman'])
    await user.click(filters.getByRole('button', { name: /^All/ }))
    expect(names()).toHaveLength(3)
  })

  it('finds contacts by what is typed in the search', async () => {
    serveContacts()
    const user = showPage()
    await screen.findByText('3 contacts')
    await user.type(screen.getByRole('searchbox', { name: 'Search contacts' }), 'buyer')
    await waitFor(() => expect(names()).toEqual(['Ben Carter']))
  })

  it('says so when there are no contacts yet, with a way to add the first', async () => {
    serveContacts([])
    const user = showPage()
    expect(await screen.findByText('No contacts yet.')).toBeInTheDocument()
    const buttons = screen.getAllByRole('button', { name: 'Add contact' })
    expect(buttons).toHaveLength(2)
    await user.click(buttons[1]!)
    expect(screen.getByRole('dialog', { name: 'Add contact' })).toBeInTheDocument()
  })

  it("says why the contacts couldn't be loaded", async () => {
    serveContacts([], { status: 500, body: { detail: 'The database is busy.' } })
    showPage()
    expect(await screen.findByText("Couldn't load the contacts. The database is busy.")).toBeInTheDocument()
  })

  it("opens a contact's form from its row, and closes it", async () => {
    serveContacts()
    const user = showPage()
    await user.click(await screen.findByRole('button', { name: 'Edit Grace Liu' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit Grace Liu' })
    expect(within(dialog).getByLabelText(/^First name/)).toHaveValue('Grace')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('deletes a contact from its row after saying what goes with it', async () => {
    const fetch = serveContacts()
    const user = showPage()
    await user.click(await screen.findByRole('button', { name: 'Delete Grace Liu' }))
    const question = within(screen.getByRole('alertdialog', { name: 'Delete Grace Liu?' }))
    expect(await question.findByText('Their 1 deal stays, without a main contact.')).toBeInTheDocument()
    await user.click(question.getByRole('button', { name: 'Delete contact' }))
    expect(await screen.findByText('Contact deleted')).toBeInTheDocument()
    expect(fetch.mock.calls.some(([url, init]) => url === '/api/contacts/2' && init?.method === 'DELETE')).toBe(true)
  })

  it('shows who added each one, and searches by it (WHO-2)', async () => {
    serveContacts()
    const user = userEvent.setup()
    showPage()
    const table = await screen.findByRole('table', { name: 'Contacts' })
    expect(within(table).getByRole('columnheader', { name: /Added by/ })).toBeInTheDocument()
    expect(within(screen.getByRole('row', { name: /Grace Liu/ })).getByText('Dana Ortiz')).toBeInTheDocument()
    await user.type(screen.getByRole('searchbox', { name: 'Search contacts' }), 'dana ortiz')
    expect(names()).toEqual(['Grace Liu'])
  })
})
