import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serveApi } from '../test/fetch'
import { makeProduct } from '../test/records'
import { renderWithProviders } from '../test/render'
import { keys } from './api'
import { ProductPage } from './ProductPage'
import type { Product } from './types'

afterEach(() => vi.unstubAllGlobals())

const LICENCE = makeProduct({
  id: 7,
  name: 'Team licence',
  description: 'The full platform for one person.',
  unit_price_cents: 4_950,
  updated_by_name: 'Dana Ortiz',
})

/** Serves one product and saves what's sent, as the server does. */
function serveProduct(product: Product | null = LICENCE) {
  let saved = product
  return serveApi((url, init) => {
    if (!saved || url !== `/api/products/${saved.id}`) return undefined
    if (init?.method === 'PATCH') saved = { ...saved, ...(JSON.parse(String(init.body)) as Partial<Product>) }
    return { body: saved }
  })
}

const PAGE = (
  <Routes>
    <Route path="/products/:id" element={<ProductPage />} />
  </Routes>
)

function renderPage(path = '/products/7') {
  renderWithProviders(PAGE, { route: path })
  return userEvent.setup()
}

function detail(term: string): HTMLElement {
  const dt = screen.getAllByRole('term').find((element) => element.textContent === term)
  return dt?.nextElementSibling as HTMLElement
}

describe('ProductPage', () => {
  it('shows the price under the name, and the details in the only panel, with no timeline (PROD-4)', async () => {
    const fetch = serveProduct()
    renderPage()
    const header = within((await screen.findByRole('heading', { level: 1, name: 'Team licence' })).closest('header')!)
    expect(header.getByRole('link', { name: 'Back to Products' })).toHaveAttribute('href', '/products')
    expect(header.getByText('$49.50')).toBeInTheDocument()
    expect(screen.queryByText('Archived')).toBeNull()
    expect(screen.getAllByRole('heading', { level: 2 }).map((panel) => panel.textContent)).toEqual(['Details'])
    expect(detail('Unit price')).toHaveTextContent('$49.50')
    expect(detail('Description')).toHaveTextContent('The full platform for one person.')
    expect(detail('Added by')).toHaveTextContent(/^Sample data/)
    expect(detail('Last changed by')).toHaveTextContent(/^Dana Ortiz/)
    // Nothing asks for a timeline either.
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/products/7'])
  })

  it('says “None” for a description it doesn’t have', async () => {
    serveProduct({ ...LICENCE, description: null })
    renderPage()
    await screen.findByRole('heading', { level: 1, name: 'Team licence' })
    expect(detail('Description')).toHaveTextContent('None')
  })

  it('archives and restores with one button, which keeps the focus, and marks the product while it’s archived', async () => {
    const fetch = serveProduct()
    const user = renderPage()
    const button = await screen.findByRole('button', { name: 'Archive' })
    button.focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Product archived')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Restore' })).toBe(button)
    expect(button).toHaveFocus()
    expect(screen.getByText('Archived')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Archive' })).toBeNull()

    await user.keyboard('{Enter}')
    expect(await screen.findByText('Product restored')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Archive' })).toBe(button)
    expect(button).toHaveFocus()
    expect(screen.queryByText('Archived')).toBeNull()
    const saves = fetch.mock.calls.filter(([, init]) => init?.method === 'PATCH').map(([, init]) => JSON.parse(String(init?.body)))
    expect(saves).toEqual([{ is_active: false }, { is_active: true }])
  })

  it('only archives on a double click, though the button says Restore by then', async () => {
    const fetch = serveProduct()
    const user = renderPage()
    await user.dblClick(await screen.findByRole('button', { name: 'Archive' }))
    expect(await screen.findByRole('button', { name: 'Restore' })).toBeInTheDocument()
    expect(fetch.mock.calls.filter(([, init]) => init?.method === 'PATCH')).toHaveLength(1)
  })

  it('opens the product in the form from Edit, archived ones too', async () => {
    serveProduct({ ...LICENCE, is_active: false })
    const user = renderPage()
    expect(await screen.findByRole('button', { name: 'Restore' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByRole('dialog', { name: 'Edit Team licence' })).toBeInTheDocument()
  })

  it('closes the form when its link opens another product, which then has its own values in the form', async () => {
    const other = makeProduct({ id: 8, name: 'Training day', description: 'One day for up to 12 people.', unit_price_cents: 145_000 })
    const message = 'Another product already has this name: Training day.'
    const duplicate = { kind: 'product', id: 8, name: 'Training day', field: 'name', message }
    serveApi((url, init) => {
      if (init?.method === 'PATCH') return { status: 409, body: { errors: { name: message }, duplicate } }
      return { body: url === '/api/products/8' ? other : LICENCE }
    })
    const user = userEvent.setup()
    const { client } = renderWithProviders(PAGE, { route: '/products/7' })
    // Seen a moment ago, so its page is drawn at once, without loading in between.
    client.setQueryData(keys.product(8), other)
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const name = screen.getByLabelText(/^Name/)
    await user.clear(name)
    await user.type(name, 'Training day')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await user.click(await screen.findByRole('link', { name: 'Training day' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Training day' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByLabelText(/^Description/)).toHaveValue('One day for up to 12 people.')
    expect(screen.getByLabelText(/^Unit price/)).toHaveValue('1450.00')
  })

  it('says the product doesn’t exist when the server has no such product', async () => {
    serveProduct(null)
    renderPage('/products/42')
    expect(await screen.findByRole('heading', { level: 1, name: 'No such product' })).toBeInTheDocument()
    expect(screen.getByText("This product doesn't exist.")).toBeInTheDocument()
  })

  it('says why when the product couldn’t be loaded', async () => {
    serveApi(() => ({ status: 500, body: { detail: 'The database is busy.' } }))
    renderPage()
    expect(await screen.findByText("Couldn't load the product. The database is busy.")).toBeInTheDocument()
  })

  it('shows the page’s outline while the product loads', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    )
    renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'Product' })).toBeInTheDocument()
    expect(await screen.findByRole('status', { name: 'Loading the product' })).toBeInTheDocument()
  })

  it("asks for nothing at an address that has no product's ID", async () => {
    const fetch = serveProduct()
    renderPage('/products/first')
    expect(screen.getByRole('heading', { level: 1, name: 'No such product' })).toBeInTheDocument()
    // A request goes out a moment after the page is drawn, once the token is known.
    await new Promise((resolve) => setTimeout(resolve, 20))
    await waitFor(() => expect(fetch).not.toHaveBeenCalled())
  })
})
