import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { serverStatus } from '../api/client'
import { serveApi } from '../test/fetch'
import { chooseLanguage } from '../test/language'
import { renderWithProviders } from '../test/render'
import type { Settings } from './api'
import type { SettingsValues } from './schema'
import { SettingsPage } from './SettingsPage'

// The page's times are local ones, on a day in the same year.
const NOW = new Date(2026, 11, 17, 12, 0)

const SAVED: Settings = {
  name: 'Quillmere Software',
  address: '12 Quill Street\nSpringfield',
  email: 'hello@quillmere.example',
  phone: '+1 555 0100',
  tax_label: 'Sales tax',
  tax_rate: 8.875,
  payment_terms_days: 30,
  quote_prefix: 'QT-',
  invoice_prefix: 'INV-',
  updated_at: new Date(2026, 11, 3, 14, 15).toISOString(),
  updated_by_name: 'Dana Ortiz',
}

type Reply = { status?: number; body?: unknown }

/** A server with the settings. It saves what it's sent, unless `refuse` has another answer, and can hold its answers back. */
function serveSettings(refuse?: Reply) {
  let settings = SAVED
  const sent: Partial<SettingsValues>[] = []
  const held: Partial<Record<'GET' | 'PATCH', Promise<void>>> = {}
  const change = (changes: Partial<Settings>) => {
    settings = { ...settings, ...changes }
  }
  /** Holds back the answers to one kind of request, each made as the request came in, until the function it returns is called. */
  const hold = (method: 'GET' | 'PATCH') => {
    let release = () => {}
    held[method] = new Promise((done) => (release = done))
    return async () => {
      delete held[method]
      release()
      // Long enough for an answer that shouldn't change anything to have been read.
      await act(() => new Promise((done) => setTimeout(done, 20)))
    }
  }
  const fetch = serveApi(async (url, init) => {
    if (url !== '/api/settings') return undefined
    const method = init?.method === 'PATCH' ? 'PATCH' : 'GET'
    if (method === 'PATCH') {
      const changes = JSON.parse(String(init?.body)) as Partial<SettingsValues>
      sent.push(changes)
      if (!refuse) change({ ...changes, updated_by_name: 'Test User', updated_at: NOW.toISOString() })
    }
    const reply = method === 'PATCH' && refuse ? refuse : { body: settings }
    await held[method]
    return reply
  })
  return { fetch, sent, change, hold }
}

const field = {
  name: () => screen.getByLabelText(/^Company name/),
  address: () => screen.getByLabelText('Address'),
  email: () => screen.getByLabelText('Email'),
  phone: () => screen.getByLabelText('Phone'),
  taxLabel: () => screen.getByLabelText('Tax label'),
  taxRate: () => screen.getByLabelText('Tax rate (%)'),
  paymentTerms: () => screen.getByLabelText('Payment terms (days)'),
  quotePrefix: () => screen.getByLabelText('Quote prefix'),
  invoicePrefix: () => screen.getByLabelText('Invoice prefix'),
}

async function openSettings() {
  const user = userEvent.setup()
  renderWithProviders(<SettingsPage />)
  await screen.findByRole('button', { name: 'Save' })
  return user
}

/** Replaces what's in a field, by pasting. */
async function fill(user: UserEvent, control: HTMLElement, text: string) {
  await user.clear(control)
  await user.click(control)
  if (text) await user.paste(text)
}

const save = (user: UserEvent, name = 'Save') => user.click(screen.getByRole('button', { name }))

/** Brings the page back into view after a while, which makes it ask for the settings again. */
function comeBack() {
  vi.setSystemTime(Date.now() + 60_000)
  act(() => void window.dispatchEvent(new Event('visibilitychange')))
}

const lastChanged = () => screen.getByText(/^Last changed by/)
const toast = () => screen.findByText('Settings saved')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  serverStatus.set(false)
})

describe('the Settings page', () => {
  it('shows the settings in three panels, each hint, and who changed them last and when (SET-2, SET-4)', async () => {
    serveSettings()
    await openSettings()
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
    expect(document.title).toBe('Settings · Accountable')
    expect(lastChanged()).toHaveTextContent('Last changed by Dana Ortiz, Dec 3, 2:15 PM')
    expect(within(lastChanged()).getByRole('button')).toHaveAccessibleDescription('Thursday, December 3, 2026 at 2:15 PM')

    const company = within(screen.getByRole('region', { name: 'Company' }))
    expect(company.getAllByRole('textbox')).toEqual([field.name(), field.address(), field.email(), field.phone()])
    const tax = within(screen.getByRole('region', { name: 'Tax and payment' }))
    expect(tax.getAllByRole('textbox')).toEqual([field.taxLabel(), field.taxRate(), field.paymentTerms()])
    const numbers = within(screen.getByRole('region', { name: 'Document numbers' }))
    expect(numbers.getAllByRole('textbox')).toEqual([field.quotePrefix(), field.invoicePrefix()])

    const shown = Object.values(field).map((control) => (control() as HTMLInputElement).value)
    expect(shown).toEqual([
      'Quillmere Software',
      '12 Quill Street\nSpringfield',
      'hello@quillmere.example',
      '+1 555 0100',
      'Sales tax',
      '8.875',
      '30',
      'QT-',
      'INV-',
    ])
    expect(field.address()).toHaveAttribute('rows', '4')
    expect(field.name()).toBeRequired()
    expect(screen.getAllByText('Required')).toHaveLength(1)

    expect(field.address()).toHaveAccessibleDescription('As it should appear on a document.')
    expect(field.taxLabel()).toHaveAccessibleDescription('What the tax is called, such as Sales tax or VAT.')
    expect(field.taxRate()).toHaveAccessibleDescription("0 means no tax. Leave it empty if it isn't set.")
    expect(field.paymentTerms()).toHaveAccessibleDescription("0 means due at once. Leave it empty if it isn't set.")
    expect(field.quotePrefix()).toHaveAccessibleDescription("What a quote's number starts with, such as QT-.")
    expect(field.invoicePrefix()).toHaveAccessibleDescription("What an invoice's number starts with, such as INV-.")
  })

  it("doesn't take a person's own details from the browser for the company's", async () => {
    serveSettings()
    await openSettings()
    for (const control of [field.name(), field.address(), field.email(), field.phone(), field.quotePrefix(), field.invoicePrefix()]) {
      expect(control).toHaveAttribute('autocomplete', 'off')
      expect(control.id).toMatch(/search/)
    }
  })

  it('sends only what changed, says so, and changes the line under the title (Decision 51)', async () => {
    const { sent } = serveSettings()
    const user = await openSettings()
    await fill(user, field.address(), '1 New Road\nShelbyville')
    await fill(user, field.taxRate(), '0%')
    await fill(user, field.paymentTerms(), '')
    await save(user)
    expect(await toast()).toBeInTheDocument()
    expect(sent).toEqual([{ address: '1 New Road\nShelbyville', tax_rate: 0, payment_terms_days: null }])
    await waitFor(() => expect(lastChanged()).toHaveTextContent('Last changed by Test User, Dec 17, 12:00 PM'))
    // Written as the page writes a saved rate, and still open.
    expect(field.taxRate()).toHaveValue('0')
    expect(field.address()).toHaveValue('1 New Road\nShelbyville')
  })

  it('sends nothing when nothing changed, however the same rate is typed', async () => {
    const { sent } = serveSettings()
    const user = await openSettings()
    await fill(user, field.taxRate(), '8.875 %')
    await save(user)
    expect(await toast()).toBeInTheDocument()
    expect(sent).toEqual([])
    expect(field.taxRate()).toHaveValue('8.875')
    expect(lastChanged()).toHaveTextContent('Dana Ortiz')
  })

  it('refuses a wrong value before sending, with the focus on the first, until it is put right (SET-3)', async () => {
    const { sent } = serveSettings()
    const user = await openSettings()
    await fill(user, field.taxRate(), '150')
    await fill(user, field.paymentTerms(), '400')
    await save(user)
    await waitFor(() => expect(field.taxRate()).toHaveFocus())
    expect(field.taxRate()).toBeInvalid()
    expect(field.taxRate()).toHaveAccessibleDescription(/^Enter a percentage from 0 to 100.* 0 means no tax\./)
    expect(field.paymentTerms()).toHaveAccessibleDescription(/^Enter a whole number of days from 0 to 365\. 0 means due at once\./)
    expect(sent).toEqual([])

    await fill(user, field.taxRate(), '15')
    expect(field.taxRate()).toBeValid()
    await fill(user, field.paymentTerms(), '40')
    await save(user)
    await toast()
    expect(sent).toEqual([{ tax_rate: 15, payment_terms_days: 40 }])
  })

  it("puts the server's errors under their fields, with the focus on the first", async () => {
    serveSettings({
      status: 422,
      body: {
        errors: { quote_prefix: 'Use only the letters A to Z, digits and hyphens, such as QT-.', phone: 'Use 60 characters or fewer.' },
        codes: { quote_prefix: { code: 'enter_prefix' }, phone: { code: 'too_long', limit: 60 } },
      },
    })
    const user = await openSettings()
    await fill(user, field.phone(), '555')
    await fill(user, field.quotePrefix(), 'Q')
    await save(user)
    await waitFor(() => expect(field.phone()).toHaveFocus())
    expect(field.phone()).toHaveAccessibleDescription('Use 60 characters or fewer.')
    expect(field.quotePrefix()).toHaveAccessibleDescription(/^Use only the letters A to Z/)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(field.phone()).toHaveValue('555')
  })

  it('says any other problem just above Save, keeps what was typed, and clears it with the next save', async () => {
    const refusal: Reply = { status: 502, body: null }
    const { sent } = serveSettings(refusal)
    const user = await openSettings()
    await fill(user, field.name(), 'Quillmere')
    await save(user)
    const problem = await screen.findByRole('alert')
    expect(problem).toHaveTextContent('Accountable has stopped running.')
    expect(problem.nextElementSibling).toBe(screen.getByRole('button', { name: 'Save' }))
    expect(field.name()).toHaveValue('Quillmere')
    expect(screen.queryByText('Settings saved')).not.toBeInTheDocument()

    Object.assign(refusal, { status: 200, body: { ...SAVED, name: 'Quillmere' } })
    await save(user)
    await toast()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(sent).toEqual([{ name: 'Quillmere' }, { name: 'Quillmere' }])
  })
})

describe('a change of language with the Settings page open (detail 31)', () => {
  it('writes an unchanged rate the new way, and leaves nothing to save', async () => {
    const { sent } = serveSettings()
    const user = await openSettings()
    chooseLanguage('nl')
    const rate = screen.getByLabelText('Belastingtarief (%)')
    expect(rate).toHaveValue('8,875')
    await save(user, 'Opslaan')
    await screen.findByText('Instellingen opgeslagen')
    expect(sent).toEqual([])
    chooseLanguage('en')
    expect(field.taxRate()).toHaveValue('8.875')
  })

  it('keeps a typed rate, and translates an error that is showing', async () => {
    const { sent } = serveSettings()
    const user = await openSettings()
    await fill(user, field.taxRate(), '7.25')
    chooseLanguage('es')
    const rate = screen.getByLabelText('Tipo impositivo (%)')
    expect(rate).toHaveValue('7.25')
    await save(user, 'Guardar')
    await waitFor(() => expect(rate).toHaveAccessibleDescription(/^Escribe un porcentaje de 0 a 100.*8,875\./))
    chooseLanguage('en')
    expect(field.taxRate()).toHaveAccessibleDescription(/^Enter a percentage from 0 to 100.*8\.875\./)
    expect(field.taxRate()).toHaveValue('7.25')
    await save(user)
    await toast()
    expect(sent).toEqual([{ tax_rate: 7.25 }])
  })
})

describe("someone else's change, when the page comes back into view", () => {
  it('shows in the fields you have not changed, and keeps what you typed and its error', async () => {
    const { change, sent } = serveSettings()
    const user = await openSettings()
    await fill(user, field.name(), 'Mine')
    await fill(user, field.paymentTerms(), '400')
    await save(user)
    await waitFor(() => expect(field.paymentTerms()).toBeInvalid())

    change({ name: 'Theirs', phone: '+1 555 0199', payment_terms_days: 14, updated_by_name: 'Sam Reyes' })
    comeBack()
    await waitFor(() => expect(lastChanged()).toHaveTextContent('Sam Reyes'))
    expect(field.phone()).toHaveValue('+1 555 0199')
    expect(field.name()).toHaveValue('Mine')
    expect(field.paymentTerms()).toHaveValue('400')
    expect(field.paymentTerms()).toBeInvalid()

    await fill(user, field.paymentTerms(), '14')
    await save(user)
    await toast()
    // The phone number is theirs, and so are the terms, which are now the same.
    expect(sent).toEqual([{ name: 'Mine' }])
  })
})

describe('while a save is on its way', () => {
  it('a second press sends nothing', async () => {
    const { hold, sent } = serveSettings()
    const user = await openSettings()
    await fill(user, field.name(), 'Quillmere')
    const release = hold('PATCH')
    await save(user)
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    await fill(user, field.phone(), '555')
    await save(user)
    await release()
    await toast()
    expect(sent).toEqual([{ name: 'Quillmere' }])
  })

  it('what you type stays and counts as unsaved, also when it is what was there before', async () => {
    const { hold, sent } = serveSettings()
    const user = await openSettings()
    await fill(user, field.name(), 'Quillmere')
    await fill(user, field.taxLabel(), 'VAT')
    await fill(user, field.taxRate(), '20.0')
    const release = hold('PATCH')
    await save(user)
    await waitFor(() => expect(sent).toHaveLength(1))
    await fill(user, field.phone(), '555')
    await fill(user, field.taxLabel(), 'Sales tax')
    await release()
    await toast()
    expect(field.name()).toHaveValue('Quillmere')
    expect(field.taxRate()).toHaveValue('20')
    expect(field.phone()).toHaveValue('555')
    expect(field.taxLabel()).toHaveValue('Sales tax')

    await save(user)
    await waitFor(() => expect(sent).toHaveLength(2))
    expect(sent[1]).toEqual({ phone: '555', tax_label: 'Sales tax' })
  })

  it("someone else's change waits, and shows when the save is refused", async () => {
    const { change, hold, sent } = serveSettings({
      status: 422,
      body: { errors: { name: 'Enter a name.' }, codes: { name: { code: 'enter_name' } } },
    })
    const user = await openSettings()
    await fill(user, field.name(), 'Mine')
    const release = hold('PATCH')
    await save(user)
    await waitFor(() => expect(sent).toHaveLength(1))
    change({ name: 'Theirs', phone: '+1 555 0199', updated_by_name: 'Sam Reyes' })
    comeBack()
    await waitFor(() => expect(lastChanged()).toHaveTextContent('Sam Reyes'))
    expect(field.phone()).toHaveValue('+1 555 0100')
    await release()
    await waitFor(() => expect(field.name()).toBeInvalid())
    expect(field.name()).toHaveValue('Mine')
    expect(field.phone()).toHaveValue('+1 555 0199')
  })

  it('an answer from before the save does not bring the old settings back', async () => {
    const { fetch, hold, sent } = serveSettings()
    const user = await openSettings()
    await fill(user, field.name(), 'Quillmere')
    const release = hold('GET')
    comeBack()
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
    await save(user)
    await toast()
    await release()
    expect(sent).toEqual([{ name: 'Quillmere' }])
    expect(field.name()).toHaveValue('Quillmere')
    await waitFor(() => expect(lastChanged()).toHaveTextContent('Test User'))
  })
})

describe('when the settings are not there yet', () => {
  it('says why they could not be loaded, with no form', async () => {
    serveApi(() => ({ status: 503, body: { detail: "Accountable can't reach Supabase.", code: { code: 'sign_in_unavailable' } } }))
    renderWithProviders(<SettingsPage />)
    expect(
      await screen.findByText("Couldn't load the settings. Accountable can't reach Supabase to check who you are. Try again in a minute."),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('shows grey shapes while they load', async () => {
    const { hold } = serveSettings()
    const release = hold('GET')
    renderWithProviders(<SettingsPage />)
    expect(await screen.findByRole('status', { name: 'Loading the settings' })).toBeInTheDocument()
    expect(screen.queryByText(/^Last changed/)).not.toBeInTheDocument()
    await release()
    expect(await screen.findByRole('button', { name: 'Save' })).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: 'Loading the settings' })).not.toBeInTheDocument()
  })
})
