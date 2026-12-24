import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Contact, Organization } from '../../api/types'
import { serveApi } from '../../test/fetch'
import { chooseLanguage } from '../../test/language'
import { makeContact, makeOrganization } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { ContactForm } from './ContactForm'

afterEach(() => vi.unstubAllGlobals())

const ORGANIZATIONS = [makeOrganization({ id: 2, name: 'Zenith Labs' }), makeOrganization({ id: 1, name: 'Atlas Freightways' })]

type Reply = { status?: number; body?: unknown }

/** Serves the organizations for the form's list, and answers a save with `save`. */
function serveForm(save: Reply = { status: 201, body: makeContact({ id: 9 }) }, organizations: Organization[] = ORGANIZATIONS) {
  return serveApi((url, init) => {
    if (init?.method === 'POST' || init?.method === 'PATCH') return save
    if (url === '/api/organizations') return { body: organizations }
    return undefined
  })
}

function sentBodies(fetch: ReturnType<typeof serveApi>, method: string) {
  return fetch.mock.calls
    .filter(([, init]) => init?.method === method)
    .map(([url, init]) => ({ url, body: JSON.parse(String(init?.body)) }))
}

function showForm(props: { contact?: Contact; defaults?: { organization_id?: number } } = {}) {
  const onOpenChange = vi.fn()
  const onSaved = vi.fn()
  renderWithProviders(<ContactForm open onOpenChange={onOpenChange} onSaved={onSaved} {...props} />)
  return { onOpenChange, onSaved, form: within(screen.getByRole('dialog')), user: userEvent.setup() }
}

describe('the contact form', () => {
  it('adds a contact with only a first name, says so and closes', async () => {
    const fetch = serveForm()
    const { form, user, onOpenChange, onSaved } = showForm()
    expect(screen.getByRole('dialog', { name: 'Add contact' })).toBeInTheDocument()
    await user.type(form.getByLabelText(/^First name/), 'Grace')
    await user.click(form.getByRole('button', { name: 'Add contact' }))
    expect(await screen.findByText('Contact added')).toBeInTheDocument()
    expect(sentBodies(fetch, 'POST')).toEqual([
      {
        url: '/api/contacts',
        body: { first_name: 'Grace', last_name: null, email: null, phone: null, job_title: null, organization_id: null, status: 'lead' },
      },
    ])
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 9 }))
  })

  it('lists the organizations by name, starting at the one it was opened from', async () => {
    serveForm()
    const { form } = showForm({ defaults: { organization_id: 2 } })
    const organization = form.getByLabelText('Organization')
    await waitFor(() => expect(within(organization).getAllByRole('option')).toHaveLength(3))
    expect(
      within(organization)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['No organization', 'Atlas Freightways', 'Zenith Labs'])
    expect(organization).toHaveValue('2')
  })

  it('edits a contact, starting from what it has, and sends every field', async () => {
    const grace = makeContact({ id: 4, organization_id: 1, phone: '+1 555 0100', status: 'qualified' })
    const fetch = serveForm({ body: grace })
    const { form, user } = showForm({ contact: grace })
    expect(screen.getByRole('dialog', { name: 'Edit Grace Liu' })).toBeInTheDocument()
    expect(form.getByLabelText(/^First name/)).toHaveValue('Grace')
    expect(form.getByLabelText('Phone')).toHaveValue('+1 555 0100')
    expect(form.getByLabelText(/^Status/)).toHaveValue('qualified')
    await waitFor(() => expect(form.getByLabelText('Organization')).toHaveValue('1'))
    await user.clear(form.getByLabelText('Job title'))
    await user.type(form.getByLabelText('Job title'), 'Chief Data Officer')
    await user.selectOptions(form.getByLabelText(/^Status/), 'Customer')
    await user.click(form.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Contact saved')).toBeInTheDocument()
    expect(sentBodies(fetch, 'PATCH')).toEqual([
      {
        url: '/api/contacts/4',
        body: {
          first_name: 'Grace',
          last_name: 'Liu',
          email: 'grace.liu@halcyonbank.example',
          phone: '+1 555 0100',
          job_title: 'Chief Data Officer',
          organization_id: 1,
          status: 'customer',
        },
      },
    ])
  })

  it('starts with empty fields for what a contact lacks', () => {
    serveForm()
    const { form } = showForm({
      contact: makeContact({ last_name: null, email: null, job_title: null, organization_id: null, organization_name: null }),
    })
    expect(form.getByLabelText(/^First name/)).toHaveValue('Grace')
    for (const label of ['Last name', 'Email', 'Phone', 'Job title']) expect(form.getByLabelText(label)).toHaveValue('')
    expect(form.getByLabelText('Organization')).toHaveValue('')
  })

  it("keeps the contact's own organization in the list when the list doesn't have it", async () => {
    serveForm(undefined, [])
    const { form } = showForm({ contact: makeContact({ organization_id: 8, organization_name: 'Beacon Freight' }) })
    const organization = form.getByLabelText('Organization')
    expect(within(organization).getByRole('option', { name: 'Beacon Freight' })).toBeInTheDocument()
    expect(organization).toHaveValue('8')
  })

  it('asks for a first name and a real email before sending anything', async () => {
    const fetch = serveForm()
    const { form, user } = showForm()
    await user.type(form.getByLabelText('Email'), 'grace@')
    await user.click(form.getByRole('button', { name: 'Add contact' }))
    expect(await form.findByText('Enter a first name.')).toBeInTheDocument()
    expect(form.getByLabelText('Email')).toHaveAccessibleDescription('Enter an email like name@company.com.')
    expect(form.getByLabelText(/^First name/)).toHaveFocus()
    expect(sentBodies(fetch, 'POST')).toHaveLength(0)
  })

  it('links to the contact that already has the email', async () => {
    const message = 'Another contact already has this email: Grace Liu.'
    serveForm({
      status: 409,
      body: { errors: { email: message }, duplicate: { kind: 'contact', id: 3, name: 'Grace Liu', field: 'email', message } },
    })
    const { form, user } = showForm()
    await user.type(form.getByLabelText(/^First name/), 'Grace')
    await user.type(form.getByLabelText('Email'), 'grace.liu@halcyonbank.example')
    await user.click(form.getByRole('button', { name: 'Add contact' }))
    expect(await form.findByRole('link', { name: 'Grace Liu' })).toHaveAttribute('href', '/contacts/3')
    expect(form.getByLabelText('Email')).toHaveAccessibleDescription(message)
  })

  it("says why it couldn't be saved, and stays open", async () => {
    serveForm({ status: 500, body: { detail: 'The database is busy.' } })
    const { form, user, onOpenChange } = showForm()
    await user.type(form.getByLabelText(/^First name/), 'Grace')
    await user.click(form.getByRole('button', { name: 'Add contact' }))
    expect(await form.findByRole('alert')).toHaveTextContent('The database is busy.')
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('closes with Cancel without saving', async () => {
    const fetch = serveForm()
    const { form, user, onOpenChange } = showForm()
    await user.type(form.getByLabelText(/^First name/), 'Grace')
    await user.click(form.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(sentBodies(fetch, 'POST')).toHaveLength(0)
  })

  it('changes language with what was typed still there, and the errors under the fields in the new one (LANG-2)', async () => {
    serveForm()
    const { form, user } = showForm()
    await user.type(form.getByLabelText(/^Last name/), 'Liu')
    await user.type(form.getByLabelText('Email'), 'grace')
    await user.click(form.getByRole('button', { name: 'Add contact' }))
    expect(await form.findByText('Enter a first name.')).toBeInTheDocument()

    chooseLanguage('nl')
    expect(screen.getByRole('dialog', { name: 'Contact toevoegen' })).toBeInTheDocument()
    expect(form.getByLabelText('Achternaam')).toHaveValue('Liu')
    expect(form.getByLabelText('E-mail')).toHaveValue('grace')
    expect(form.getByLabelText(/^Voornaam/)).toHaveAccessibleDescription(/voornaam/i)
    expect(form.queryByText('Enter a first name.')).not.toBeInTheDocument()
    expect(
      within(form.getByLabelText(/^Status/))
        .getAllByRole('option')
        .map((option) => [option.textContent, option.getAttribute('value')]),
    ).toEqual([
      ['Lead', 'lead'],
      ['Gekwalificeerd', 'qualified'],
      ['Klant', 'customer'],
    ])
  })
})
