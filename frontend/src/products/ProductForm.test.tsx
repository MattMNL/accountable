import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serveApi } from '../test/fetch'
import { chooseLanguage } from '../test/language'
import { makeProduct } from '../test/records'
import { renderWithProviders } from '../test/render'
import { ProductForm } from './ProductForm'

afterEach(() => vi.unstubAllGlobals())

const WRONG_PRICE = 'Enter a price from $0.00 to $1,000,000.00, such as $49.50.'

const nameField = () => screen.getByLabelText(/^Name/)
const priceField = () => screen.getByLabelText(/^Unit price/)

/** What the form sent, as the API gets it. */
function sent(fetch: ReturnType<typeof serveApi>, method: string) {
  const call = fetch.mock.calls.find(([, init]) => init?.method === method)
  return call && { url: call[0], body: JSON.parse(String(call[1]?.body)) as unknown }
}

async function fillAndSave({ name = 'Training day', price = '1,450.00' } = {}) {
  const user = userEvent.setup()
  await user.type(nameField(), name)
  await user.type(priceField(), price)
  await user.click(screen.getByRole('button', { name: 'Add product' }))
}

describe('ProductForm', () => {
  it('starts on the name, with "Required" beside the name and the price', () => {
    serveApi(() => undefined)
    renderWithProviders(<ProductForm open onOpenChange={() => {}} />)
    expect(screen.getByRole('dialog', { name: 'Add product' })).toBeInTheDocument()
    expect(nameField()).toHaveFocus()
    expect(screen.getAllByText('Required')).toHaveLength(2)
    expect(priceField()).toHaveAttribute('aria-required', 'true')
    // A phone's number pad may not have the decimal sign of the page's language.
    expect(priceField()).not.toHaveAttribute('inputmode')
  })

  it("shows how a price is written, and doesn't let the browser offer a person's name or an old price", () => {
    serveApi(() => undefined)
    renderWithProviders(<ProductForm open onOpenChange={() => {}} />)
    expect(priceField()).toHaveAttribute('placeholder', '$0.00')
    expect(priceField()).toHaveAttribute('autocomplete', 'off')
    expect(nameField()).toHaveAttribute('autocomplete', 'off')
    expect(nameField().id).toMatch(/search/)
  })

  it('checks the fields before sending anything', async () => {
    const fetch = serveApi(() => undefined)
    renderWithProviders(<ProductForm open onOpenChange={() => {}} />)
    const user = userEvent.setup()
    await user.type(priceField(), '49.5')
    await user.click(screen.getByRole('button', { name: 'Add product' }))
    await waitFor(() => expect(nameField()).toHaveAccessibleDescription('Enter a name.'))
    expect(priceField()).toHaveAccessibleDescription(WRONG_PRICE)
    expect(nameField()).toHaveFocus()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('adds the product with its price in cents, closes and says so', async () => {
    const fetch = serveApi((_url, init) => (init?.method === 'POST' ? { status: 201, body: makeProduct({ id: 9 }) } : { body: [] }))
    const onOpenChange = vi.fn()
    renderWithProviders(<ProductForm open onOpenChange={onOpenChange} />)
    await fillAndSave({ price: '$1,450.50' })
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(await screen.findByText('Product added')).toBeInTheDocument()
    expect(sent(fetch, 'POST')).toEqual({
      url: '/api/products',
      body: { name: 'Training day', description: null, unit_price_cents: 145_050 },
    })
  })

  it("puts the server's errors under their fields and moves the focus to the first", async () => {
    serveApi((_url, init) =>
      init?.method === 'POST'
        ? {
            status: 422,
            body: {
              errors: { unit_price_cents: WRONG_PRICE, description: 'Use 500 characters or fewer.' },
              codes: { unit_price_cents: { code: 'enter_price' }, description: { code: 'too_long', limit: 500 } },
            },
          }
        : undefined,
    )
    renderWithProviders(<ProductForm open onOpenChange={() => {}} />)
    await fillAndSave()
    const description = screen.getByLabelText('Description')
    await waitFor(() => expect(description).toHaveAccessibleDescription('Use 500 characters or fewer.'))
    expect(priceField()).toHaveAccessibleDescription(WRONG_PRICE)
    expect(description).toHaveFocus()
  })

  it.each([
    ['product_name_in_use', 'Another product already has this name: Training day.'],
    ['archived_product_name_in_use', 'An archived product already has this name: Training day. Restore it, or use another name.'],
  ])('links to the product that has the name (%s)', async (code, message) => {
    serveApi(() => ({
      status: 409,
      body: {
        errors: { name: message },
        codes: { name: { code, name: 'Training day' } },
        duplicate: { kind: 'product', id: 3, name: 'Training day', field: 'name', message },
      },
    }))
    renderWithProviders(<ProductForm open onOpenChange={() => {}} />)
    await fillAndSave({ name: 'training DAY' })
    expect(await screen.findByRole('link', { name: 'Training day' })).toHaveAttribute('href', '/products/3')
    expect(nameField()).toHaveAccessibleDescription(message)
    expect(nameField()).toHaveFocus()
  })

  it('says what went wrong when that is about no field', async () => {
    serveApi(() => ({ status: 500, body: { detail: 'The database is busy.' } }))
    renderWithProviders(<ProductForm open onOpenChange={() => {}} />)
    await fillAndSave()
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy.')
  })

  it('clears what went wrong while it saves again', async () => {
    let tries = 0
    serveApi(() => {
      tries += 1
      return tries === 1 ? { status: 500, body: { detail: 'The database is busy.' } } : undefined
    })
    renderWithProviders(<ProductForm open onOpenChange={() => {}} />)
    await fillAndSave()
    await screen.findByRole('alert')
    vi.stubGlobal('fetch', () => new Promise(() => {}))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Add product' }))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })
})

describe('ProductForm, editing a product', () => {
  const LICENCE = makeProduct({ id: 4, name: 'Team licence', description: 'For one person.', unit_price_cents: 4_950 })

  it('shows the product, saves the changes, closes and says so', async () => {
    const fetch = serveApi((_url, init) => (init?.method === 'PATCH' ? { body: LICENCE } : { body: [] }))
    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(<ProductForm open onOpenChange={onOpenChange} product={LICENCE} />)
    expect(screen.getByRole('dialog', { name: 'Edit Team licence' })).toBeInTheDocument()
    expect(nameField()).toHaveValue('Team licence')
    expect(screen.getByLabelText('Description')).toHaveValue('For one person.')
    expect(priceField()).toHaveValue('49.50')
    await user.clear(priceField())
    await user.type(priceField(), '55')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Product saved')).toBeInTheDocument()
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(sent(fetch, 'PATCH')).toEqual({
      url: '/api/products/4',
      body: { name: 'Team licence', description: 'For one person.', unit_price_cents: 5_500 },
    })
  })

  it('saves the price it was given, unchanged, in Dutch', async () => {
    chooseLanguage('nl')
    const fetch = serveApi((_url, init) => (init?.method === 'PATCH' ? { body: LICENCE } : { body: [] }))
    renderWithProviders(<ProductForm open onOpenChange={() => {}} product={LICENCE} />)
    expect(screen.getByLabelText(/^Stukprijs/)).toHaveValue('49,50')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Opslaan' }))
    expect(await screen.findByText('Product opgeslagen')).toBeInTheDocument()
    expect(sent(fetch, 'PATCH')?.body).toMatchObject({ unit_price_cents: 4_950 })
  })

  it('closes on Cancel without saving', async () => {
    const fetch = serveApi(() => undefined)
    const onOpenChange = vi.fn()
    renderWithProviders(<ProductForm open onOpenChange={onOpenChange} product={LICENCE} />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(fetch).not.toHaveBeenCalled()
  })
})
