import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serveApi } from '../../test/fetch'
import { makeOrganization } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { OrganizationForm } from './OrganizationForm'

afterEach(() => vi.unstubAllGlobals())

async function fillAndSave(name = 'Halcyon Bank', website = 'halcyon.example') {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText(/^Name/), name)
  if (website) await user.type(screen.getByLabelText('Website'), website)
  await user.click(screen.getByRole('button', { name: 'Add organization' }))
  return user
}

describe('OrganizationForm', () => {
  it("puts the server's errors under their fields and moves the focus to the first", async () => {
    serveApi((_url, init) =>
      init?.method === 'POST'
        ? { status: 422, body: { errors: { website: 'Enter a web address like company.com.', name: 'Use 120 characters or fewer.' } } }
        : undefined,
    )
    renderWithProviders(<OrganizationForm open onOpenChange={() => {}} />)
    await fillAndSave()
    const name = screen.getByLabelText(/^Name/)
    await waitFor(() => expect(name).toHaveAccessibleDescription('Use 120 characters or fewer.'))
    expect(screen.getByLabelText('Website')).toHaveAccessibleDescription('Enter a web address like company.com.')
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(name).toHaveFocus()
  })

  it('links to the organization that already has the name', async () => {
    const message = 'Another organization already has this name: Halcyon Bank.'
    serveApi(() => ({
      status: 409,
      body: { errors: { name: message }, duplicate: { kind: 'organization', id: 3, name: 'Halcyon Bank', field: 'name', message } },
    }))
    renderWithProviders(<OrganizationForm open onOpenChange={() => {}} />)
    await fillAndSave('halcyon bank', '')
    const link = await screen.findByRole('link', { name: 'Halcyon Bank' })
    expect(link).toHaveAttribute('href', '/organizations/3')
    expect(screen.getByLabelText(/^Name/)).toHaveAccessibleDescription(message)
    expect(screen.getByLabelText(/^Name/)).toHaveFocus()
  })

  it('checks the fields before sending anything', async () => {
    const fetch = serveApi(() => undefined)
    renderWithProviders(<OrganizationForm open onOpenChange={() => {}} />)
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Website'), 'halcyon')
    await user.click(screen.getByRole('button', { name: 'Add organization' }))
    expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
    expect(screen.getByText('Enter a web address like company.com.')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Name/)).toHaveFocus()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('adds the organization, closes and says so', async () => {
    const fetch = serveApi((_url, init) => (init?.method === 'POST' ? { status: 201, body: makeOrganization({ id: 9 }) } : { body: [] }))
    const onOpenChange = vi.fn()
    renderWithProviders(<OrganizationForm open onOpenChange={onOpenChange} />)
    await fillAndSave()
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(await screen.findByText('Organization added')).toBeInTheDocument()
    const post = fetch.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      name: 'Halcyon Bank',
      website: 'https://halcyon.example',
      industry: null,
      notes: null,
    })
  })

  it('starts on the name, with "Required" beside its label', () => {
    serveApi(() => undefined)
    renderWithProviders(<OrganizationForm open onOpenChange={() => {}} />)
    expect(screen.getByLabelText(/^Name/)).toHaveFocus()
    expect(screen.getByText('Required')).toBeInTheDocument()
  })
})

describe('OrganizationForm, editing an organization', () => {
  const HALCYON = makeOrganization({
    id: 4,
    name: 'Halcyon Bank',
    website: 'https://www.halcyonbank.example',
    industry: 'Financial services',
  })

  it('shows the organization, saves the changes, closes and says so', async () => {
    const fetch = serveApi((_url, init) => (init?.method === 'PATCH' ? { body: { ...HALCYON, notes: 'Prefers calls.' } } : { body: [] }))
    const onOpenChange = vi.fn()
    const onSaved = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(<OrganizationForm open onOpenChange={onOpenChange} organization={HALCYON} onSaved={onSaved} />)
    expect(screen.getByRole('dialog', { name: 'Edit Halcyon Bank' })).toBeInTheDocument()
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Halcyon Bank')
    expect(screen.getByLabelText('Industry')).toHaveValue('Financial services')
    await user.type(screen.getByLabelText('Notes'), 'Prefers calls.')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Organization saved')).toBeInTheDocument()
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 4, notes: 'Prefers calls.' }))
    const patch = fetch.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(patch?.[0]).toBe('/api/organizations/4')
    expect(JSON.parse(String(patch?.[1]?.body))).toMatchObject({ name: 'Halcyon Bank', notes: 'Prefers calls.' })
  })

  it('closes on Cancel without saving', async () => {
    const fetch = serveApi(() => undefined)
    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(<OrganizationForm open onOpenChange={onOpenChange} organization={HALCYON} />)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(fetch).not.toHaveBeenCalled()
  })
})
