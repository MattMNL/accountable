import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Deal, OrganizationDetail } from '../../api/types'
import { addDaysISO, todayISO } from '../../lib/dates'
import { serveApi } from '../../test/fetch'
import { makeContact, makeDeal, makeOrganization } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { DealForm } from './DealForm'

afterEach(() => vi.unstubAllGlobals())

const HALCYON: OrganizationDetail = {
  ...makeOrganization({ id: 1, name: 'Halcyon Bank' }),
  contacts: [makeContact({ id: 1, first_name: 'Grace', last_name: 'Liu' }), makeContact({ id: 3, first_name: 'Ben', last_name: 'Carter' })],
  deals: [],
}
const ATLAS: OrganizationDetail = {
  ...makeOrganization({ id: 2, name: 'Atlas Freight' }),
  contacts: [makeContact({ id: 4, first_name: 'Aisha', last_name: 'Rahman', organization_id: 2 })],
  deals: [],
}

type Reply = { status?: number; body?: unknown }

/** The organizations and their people, and a reply to the deal's POST or PATCH. */
function serveDeals(save: (body: Record<string, unknown>) => Reply = (body) => ({ status: 201, body: makeDeal({ id: 9, ...body }) })) {
  return serveApi((url, init) => {
    if (init?.method === 'POST' || init?.method === 'PATCH') return save(JSON.parse(String(init.body)) as Record<string, unknown>)
    if (url === '/api/organizations') return { body: [ATLAS, HALCYON] }
    if (url === '/api/organizations/1') return { body: HALCYON }
    if (url === '/api/organizations/2') return { body: ATLAS }
    return undefined
  })
}

function sent(fetch: ReturnType<typeof serveApi>, method: string): Record<string, unknown> | undefined {
  const call = fetch.mock.calls.find(([, init]) => init?.method === method)
  return call ? (JSON.parse(String(call[1]?.body)) as Record<string, unknown>) : undefined
}

const field = {
  name: () => screen.getByLabelText(/^Name/),
  organization: () => screen.getByLabelText(/^Organization/),
  contact: () => screen.getByLabelText('Main contact'),
  stage: () => screen.getByLabelText(/^Stage/),
  value: () => screen.getByLabelText(/^Value/),
  probability: () => screen.getByLabelText('Probability'),
  closeDate: () => screen.getByLabelText(/^Close date/),
}

describe('DealForm', () => {
  it("doesn't let the browser offer a person's name for the deal's", () => {
    serveDeals()
    renderWithProviders(<DealForm open onOpenChange={vi.fn()} onSaved={vi.fn()} />)
    expect(field.name()).toHaveAttribute('autocomplete', 'off')
    expect(field.name().id).toMatch(/search/)
  })

  it('adds a deal at the organization and main contact chosen, closing in 30 days at the stage’s usual probability', async () => {
    const fetch = serveDeals()
    const onOpenChange = vi.fn()
    const onSaved = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(<DealForm open onOpenChange={onOpenChange} onSaved={onSaved} />)
    expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeInTheDocument()
    expect(field.contact()).toBeDisabled()
    expect(screen.getByRole('option', { name: 'Choose an organization first' })).toBeInTheDocument()

    await user.type(field.name(), 'Pilot project')
    await screen.findByRole('option', { name: 'Halcyon Bank' })
    expect(screen.getAllByRole('option', { name: /Bank|Freight/ }).map((option) => option.textContent)).toEqual([
      'Atlas Freight',
      'Halcyon Bank',
    ])
    await user.selectOptions(field.organization(), 'Halcyon Bank')
    await screen.findByRole('option', { name: 'Grace Liu' })
    expect(field.contact()).toBeEnabled()
    await user.selectOptions(field.contact(), 'Grace Liu')
    await user.type(field.value(), '48500')
    expect(field.probability()).toHaveAttribute('placeholder', '10%')
    expect(screen.getByText("Leave empty for New's usual 10%.")).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add deal' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(await screen.findByText('Deal added')).toBeInTheDocument()
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 9, name: 'Pilot project' }))
    expect(sent(fetch, 'POST')).toEqual({
      name: 'Pilot project',
      organization_id: 1,
      main_contact_id: 1,
      stage: 'new',
      value: 48500,
      close_date: addDaysISO(todayISO(), 30),
    })
  })

  it('sends a probability set by hand', async () => {
    const fetch = serveDeals()
    const user = userEvent.setup()
    renderWithProviders(<DealForm open onOpenChange={() => {}} defaults={{ organization_id: 2, stage: 'qualified' }} />)
    await user.type(field.name(), 'Freight pilot')
    await user.type(field.value(), '9000')
    await user.type(field.probability(), '35%')
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    await screen.findByText('Deal added')
    expect(sent(fetch, 'POST')).toMatchObject({ organization_id: 2, main_contact_id: null, stage: 'qualified', probability: 35 })
  })

  it('starts where a pipeline column or record page says: its organization, main contact and stage', async () => {
    serveDeals()
    renderWithProviders(<DealForm open onOpenChange={() => {}} defaults={{ organization_id: 2, main_contact_id: 4, stage: 'won' }} />)
    await screen.findByRole('option', { name: 'Aisha Rahman' })
    expect(field.organization()).toHaveValue('2')
    expect(field.contact()).toHaveValue('4')
    expect(field.stage()).toHaveValue('won')
    expect(field.closeDate()).toHaveValue(todayISO())
  })

  it('gives a new stage its usual probability and close date, unless they were set by hand', async () => {
    serveDeals()
    const user = userEvent.setup()
    renderWithProviders(<DealForm open onOpenChange={() => {}} />)

    await user.selectOptions(field.stage(), 'Won')
    expect(field.probability()).toBeDisabled()
    expect(field.probability()).toHaveValue('100%')
    expect(screen.getByText('Won and Lost have a fixed probability.')).toBeInTheDocument()
    expect(field.closeDate()).toHaveValue(todayISO())

    await user.selectOptions(field.stage(), 'Qualified')
    expect(field.probability()).toBeEnabled()
    expect(field.closeDate()).toHaveValue(addDaysISO(todayISO(), 30))

    await user.type(field.probability(), '35')
    await user.clear(field.closeDate())
    await user.type(field.closeDate(), '2027-03-01')
    await user.selectOptions(field.stage(), 'Negotiation')
    expect(field.probability()).toHaveValue('35')
    expect(field.closeDate()).toHaveValue('2027-03-01')
  })

  it('checks the fields before sending anything', async () => {
    const fetch = serveDeals()
    const user = userEvent.setup()
    renderWithProviders(<DealForm open onOpenChange={() => {}} />)
    await user.type(field.probability(), '120')
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
    expect(screen.getByText('Choose an organization.')).toBeInTheDocument()
    expect(screen.getByText('Enter a whole number of dollars from $0 to $100,000,000.')).toBeInTheDocument()
    expect(screen.getByText('Enter a whole percentage from 0 to 100.')).toBeInTheDocument()
    expect(field.name()).toHaveFocus()
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
  })

  it("shows the server's message when saving fails for a reason that isn't about a field", async () => {
    serveDeals(() => ({ status: 500, body: { detail: 'The database is busy. Try again.' } }))
    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(<DealForm open onOpenChange={onOpenChange} defaults={{ organization_id: 1 }} />)
    await user.type(field.name(), 'Pilot project')
    await user.type(field.value(), '1000')
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy. Try again.')
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('closes on Cancel without saving', async () => {
    const fetch = serveDeals()
    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(<DealForm open onOpenChange={onOpenChange} />)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
  })
})

describe('DealForm, editing a deal', () => {
  const DEAL: Deal = makeDeal({
    id: 5,
    name: 'Annual platform subscription',
    organization_id: 1,
    main_contact_id: 1,
    stage: 'proposal',
    value: 48_500,
    probability: 70,
    probability_by_hand: true,
  })

  it('shows the deal and sends only the fields that changed', async () => {
    const fetch = serveDeals((body) => ({ body: { ...DEAL, ...body } }))
    const onSaved = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(<DealForm open onOpenChange={() => {}} deal={DEAL} onSaved={onSaved} />)
    expect(screen.getByRole('dialog', { name: 'Edit Annual platform subscription' })).toBeInTheDocument()
    expect(field.name()).toHaveValue('Annual platform subscription')
    expect(field.value()).toHaveValue('48500')
    expect(field.probability()).toHaveValue('70')
    await screen.findByRole('option', { name: 'Grace Liu' })
    expect(field.contact()).toHaveValue('1')

    await user.clear(field.value())
    await user.type(field.value(), '52000')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Deal saved')).toBeInTheDocument()
    expect(fetch.mock.calls.find(([, init]) => init?.method === 'PATCH')?.[0]).toBe('/api/deals/5')
    expect(sent(fetch, 'PATCH')).toEqual({ value: 52000 })
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ value: 52000 }))
  })

  it('sends a cleared probability as null, so the stage’s usual one applies again', async () => {
    const fetch = serveDeals((body) => ({ body: { ...DEAL, ...body } }))
    const user = userEvent.setup()
    renderWithProviders(<DealForm open onOpenChange={() => {}} deal={DEAL} />)
    await user.clear(field.probability())
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('Deal saved')
    expect(sent(fetch, 'PATCH')).toEqual({ probability: null })
  })

  it('saves without a request when nothing changed', async () => {
    const fetch = serveDeals()
    const onSaved = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(<DealForm open onOpenChange={() => {}} deal={DEAL} onSaved={onSaved} />)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Deal saved')).toBeInTheDocument()
    expect(onSaved).toHaveBeenCalledWith(DEAL)
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(false)
  })

  it('keeps a main contact who has moved away, until the organization changes, then says they were taken off', async () => {
    const moved = makeDeal({ ...DEAL, main_contact_id: 7, main_contact_name: 'Dana Moved' })
    serveDeals()
    const user = userEvent.setup()
    renderWithProviders(<DealForm open onOpenChange={() => {}} deal={moved} />)
    await screen.findByRole('option', { name: 'Grace Liu' })
    expect(field.contact()).toHaveValue('7')
    expect(screen.getByRole('option', { name: 'Dana Moved' })).toBeInTheDocument()

    await user.selectOptions(field.organization(), 'Atlas Freight')
    await screen.findByRole('option', { name: 'Aisha Rahman' })
    await waitFor(() => expect(field.contact()).toHaveValue(''))
    expect(screen.getByText("Dana Moved isn't at Atlas Freight, so the deal has no main contact now.")).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Dana Moved' })).not.toBeInTheDocument()
  })

  it('lists the deal’s own organization even when the list of organizations leaves it out', async () => {
    const elsewhere = makeDeal({ ...DEAL, organization_id: 8, organization_name: 'Northwind Traders', main_contact_id: null })
    serveDeals()
    renderWithProviders(<DealForm open onOpenChange={() => {}} deal={elsewhere} />)
    await screen.findByRole('option', { name: 'Halcyon Bank' })
    expect(screen.getByRole('option', { name: 'Northwind Traders' })).toBeInTheDocument()
    expect(field.organization()).toHaveValue('8')
  })

  it('shows a closed deal’s fixed probability', () => {
    serveDeals()
    renderWithProviders(<DealForm open onOpenChange={() => {}} deal={makeDeal({ ...DEAL, stage: 'lost', probability: 0 })} />)
    expect(field.probability()).toBeDisabled()
    expect(field.probability()).toHaveValue('0%')
  })
})
