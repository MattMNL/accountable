import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Organization } from '../../api/types'
import { serveApi } from '../../test/fetch'
import { chooseLanguage } from '../../test/language'
import { giveElementsHeight } from '../../test/layout'
import { makeOrganization } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { OrganizationsPage } from './OrganizationsPage'

afterEach(() => vi.unstubAllGlobals())

const ORGANIZATIONS: Organization[] = [
  makeOrganization({
    id: 1,
    name: 'Halcyon Bank',
    website: 'https://www.halcyonbank.example/',
    open_value: 48_500,
    created_by_name: 'Dana Ortiz',
  }),
  makeOrganization({
    id: 2,
    name: 'Atlas Freight',
    website: null,
    industry: 'Logistics',
    contact_count: 0,
    open_deal_count: 0,
    open_value: 0,
  }),
]

function serveOrganizations(organizations: Organization[] = ORGANIZATIONS) {
  return serveApi((url) => {
    if (url === '/api/organizations') return { body: organizations }
    if (url.endsWith('/delete-impact')) return { body: { deals: 0, activities: 0, contacts: 0 } }
    return undefined
  })
}

function names(): string[] {
  const table = screen.getByRole('table', { name: 'Organizations' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent ?? '')
}

describe('OrganizationsPage', () => {
  giveElementsHeight()

  it('lists the organizations by name, with their count, websites and open value', async () => {
    serveOrganizations()
    renderWithProviders(<OrganizationsPage />, { route: '/organizations' })
    expect(await screen.findByRole('table', { name: 'Organizations' })).toBeInTheDocument()
    expect(screen.getByText('2 organizations')).toBeInTheDocument()
    expect(names()).toEqual(['Atlas Freight', 'Halcyon Bank'])
    expect(screen.getByRole('link', { name: 'Halcyon Bank' })).toHaveAttribute('href', '/organizations/1')
    expect(screen.getByRole('link', { name: 'halcyonbank.example' })).toHaveAttribute('href', 'https://www.halcyonbank.example/')
    expect(within(screen.getByRole('row', { name: /Halcyon Bank/ })).getByText('$48,500')).toBeInTheDocument()
  })

  it('finds organizations by their website, with or without its "www."', async () => {
    serveOrganizations()
    const user = userEvent.setup()
    renderWithProviders(<OrganizationsPage />, { route: '/organizations' })
    await screen.findByRole('table', { name: 'Organizations' })
    const search = screen.getByRole('searchbox', { name: 'Search organizations' })
    await user.type(search, 'halcyonbank.ex')
    expect(names()).toEqual(['Halcyon Bank'])
    await user.clear(search)
    await user.type(search, 'www.halcyonbank')
    expect(names()).toEqual(['Halcyon Bank'])
  })

  it('sorts by the website as it is shown, without its "www.", and those with none last', async () => {
    serveOrganizations([...ORGANIZATIONS, makeOrganization({ id: 3, name: 'Tidewater', website: 'https://tidewater.example' })])
    const user = userEvent.setup()
    renderWithProviders(<OrganizationsPage />, { route: '/organizations' })
    await screen.findByRole('table', { name: 'Organizations' })
    const heading = within(screen.getByRole('columnheader', { name: /Website/ })).getByRole('button')
    await user.click(heading)
    expect(names()).toEqual(['Halcyon Bank', 'Tidewater', 'Atlas Freight'])
    await user.click(heading)
    expect(names()).toEqual(['Tidewater', 'Halcyon Bank', 'Atlas Freight'])
  })

  it('opens the form to add an organization, or to edit one from its row', async () => {
    serveOrganizations()
    const user = userEvent.setup()
    renderWithProviders(<OrganizationsPage />, { route: '/organizations' })
    await screen.findByRole('table', { name: 'Organizations' })
    await user.click(screen.getByRole('button', { name: 'Add organization' }))
    expect(screen.getByRole('dialog', { name: 'Add organization' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Edit Atlas Freight' }))
    expect(screen.getByRole('dialog', { name: 'Edit Atlas Freight' })).toBeInTheDocument()
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Atlas Freight')
  })

  it('asks before deleting an organization from its row', async () => {
    serveOrganizations()
    const user = userEvent.setup()
    renderWithProviders(<OrganizationsPage />, { route: '/organizations' })
    await screen.findByRole('table', { name: 'Organizations' })
    await user.click(screen.getByRole('button', { name: 'Delete Halcyon Bank' }))
    expect(screen.getByRole('alertdialog', { name: 'Delete Halcyon Bank?' })).toBeInTheDocument()
  })

  it('offers to add the first organization when there are none', async () => {
    serveOrganizations([])
    renderWithProviders(<OrganizationsPage />, { route: '/organizations' })
    expect(await screen.findByText('No organizations yet.')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Add organization' })).toHaveLength(2)
  })

  it('says why when the organizations couldn’t be loaded', async () => {
    serveApi(() => ({ status: 500, body: { detail: 'The database is busy.' } }))
    renderWithProviders(<OrganizationsPage />, { route: '/organizations' })
    expect(await screen.findByText("Couldn't load the organizations. The database is busy.")).toBeInTheDocument()
  })

  it('shows who added each one, and searches by it (WHO-2)', async () => {
    serveOrganizations()
    const user = userEvent.setup()
    renderWithProviders(<OrganizationsPage />, { route: '/organizations' })
    const table = await screen.findByRole('table', { name: 'Organizations' })
    expect(within(table).getByRole('columnheader', { name: /Added by/ })).toBeInTheDocument()
    expect(within(screen.getByRole('row', { name: /Halcyon Bank/ })).getByText('Dana Ortiz')).toBeInTheDocument()
    await user.type(screen.getByRole('searchbox', { name: 'Search organizations' }), 'dana ortiz')
    expect(names()).toEqual(['Halcyon Bank'])
  })

  it('names the industries in the chosen language and finds them by those names', async () => {
    serveOrganizations()
    renderWithProviders(<OrganizationsPage />, { route: '/organizations' })
    const table = await screen.findByRole('table', { name: 'Organizations' })
    expect(table).toHaveTextContent('Financial services')
    chooseLanguage('nl')
    const dutch = screen.getByRole('table', { name: 'Organisaties' })
    expect(dutch).toHaveTextContent('Financiële dienstverlening')
    await userEvent.setup().type(screen.getByRole('searchbox', { name: 'Zoek organisaties' }), 'dienstverlening')
    expect(await screen.findByText('1 van 2 organisaties')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Halcyon Bank' })).toBeInTheDocument()
  })
})
