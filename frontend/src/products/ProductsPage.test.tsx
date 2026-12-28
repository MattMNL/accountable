import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serveApi } from '../test/fetch'
import { chooseLanguage } from '../test/language'
import { giveElementsHeight } from '../test/layout'
import { makeProduct } from '../test/records'
import { renderWithProviders } from '../test/render'
import { ProductsPage } from './ProductsPage'
import type { Product } from './types'

afterEach(() => vi.unstubAllGlobals())
giveElementsHeight()

const PRODUCTS = [
  makeProduct({ id: 1, name: 'Training day', unit_price_cents: 145_000 }),
  makeProduct({
    id: 2,
    name: 'Analytics add-on',
    description: 'Scheduled reports.',
    unit_price_cents: 1_250,
    created_by_name: 'Dana Ortiz',
  }),
  makeProduct({ id: 3, name: 'Starter licence', description: null, unit_price_cents: 1_995, is_active: false }),
]

/** Serves the products and saves what's sent, as the server does. `fail` answers each save with an error. */
function serveProducts(products: Product[] = PRODUCTS, { fail = false } = {}) {
  let saved = products
  return serveApi((url, init) => {
    if (init?.method === 'POST') {
      const added = makeProduct({ ...(JSON.parse(String(init.body)) as Partial<Product>), id: 99 })
      saved = [...saved, added]
      return { status: 201, body: added }
    }
    if (url === '/api/products') return { body: saved }
    const id = Number(url.split('/').at(-1))
    if (init?.method !== 'PATCH') return undefined
    if (fail) return { status: 500, body: { detail: 'The database is busy.' } }
    const changes = JSON.parse(String(init.body)) as Partial<Product>
    saved = saved.map((product) => (product.id === id ? { ...product, ...changes } : product))
    return { body: saved.find((product) => product.id === id) }
  })
}

function names() {
  const table = screen.getByRole('table', { name: 'Products' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent)
}

const filters = () => within(screen.getByRole('group', { name: 'Filter by status' })).getAllByRole('button')
const counts = () => filters().map((button) => button.textContent)

function showPage(route = '/products') {
  renderWithProviders(<ProductsPage />, { route })
  return userEvent.setup()
}

const saves = (fetch: ReturnType<typeof serveApi>) =>
  fetch.mock.calls.filter(([, init]) => init?.method === 'PATCH').map(([url, init]) => [url, JSON.parse(String(init?.body))])

describe('the Products page', () => {
  it('lists the active products by name, with their price and who added them, and counts them all', async () => {
    serveProducts()
    showPage()
    expect(await screen.findByText('3 products')).toBeInTheDocument()
    expect(names()).toEqual(['Analytics add-on', 'Training day'])
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      'Name',
      'Description',
      'Unit price',
      'Added by',
      'Actions',
    ])
    const [, analytics] = screen.getAllByRole('row')
    expect(
      within(analytics!)
        .getAllByRole('cell')
        .slice(0, 4)
        .map((cell) => cell.textContent),
    ).toEqual(['Analytics add-on', 'Scheduled reports.', '$12.50', 'Dana Ortiz'])
    expect(screen.getByRole('link', { name: 'Training day' })).toHaveAttribute('href', '/products/1')
    expect(screen.getByText('Showing 2 of 3 products')).toBeInTheDocument()
  })

  it('starts on Active, with a count on each choice, and shows the archived ones when they are chosen', async () => {
    serveProducts()
    const user = showPage()
    await screen.findByText('3 products')
    expect(counts()).toEqual(['Active2', 'Archived1'])
    expect(filters().map((button) => button.getAttribute('aria-pressed'))).toEqual(['true', 'false'])
    await user.click(screen.getByRole('button', { name: /^Archived/ }))
    expect(names()).toEqual(['Starter licence'])
    expect(screen.getByRole('button', { name: 'Restore Starter licence' })).toBeInTheDocument()
    expect(filters().map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
    await user.click(screen.getByRole('button', { name: /^Active/ }))
    expect(names()).toEqual(['Analytics add-on', 'Training day'])
  })

  it.each([
    ['/products?filter=archived', ['Starter licence']],
    ['/products?filter=sold', ['Analytics add-on', 'Training day']],
  ])('opens %s on the filter in the address, or on Active when it names no filter', async (route, shown) => {
    serveProducts()
    showPage(route)
    await screen.findByText('3 products')
    expect(names()).toEqual(shown)
  })

  it('sorts by the price as a number, both ways', async () => {
    serveProducts([
      makeProduct({ id: 1, name: 'A', unit_price_cents: 90_000 }),
      makeProduct({ id: 2, name: 'B', unit_price_cents: 120_000 }),
      makeProduct({ id: 3, name: 'C', unit_price_cents: 1_250 }),
    ])
    const user = showPage()
    await screen.findByText('3 products')
    await user.click(screen.getByRole('button', { name: 'Unit price' }))
    expect(names()).toEqual(['C', 'A', 'B'])
    await user.click(screen.getByRole('button', { name: 'Unit price' }))
    expect(names()).toEqual(['B', 'A', 'C'])
  })

  it('searches the names, the descriptions and who added each one', async () => {
    serveProducts()
    const user = showPage()
    await screen.findByText('3 products')
    const search = screen.getByRole('searchbox', { name: 'Search products' })
    for (const [text, found] of [
      ['TRAINING', 'Training day'],
      ['scheduled', 'Analytics add-on'],
      ['dana', 'Analytics add-on'],
    ] as const) {
      await user.clear(search)
      await user.type(search, text)
      await waitFor(() => expect(names()).toEqual([found]))
    }
  })

  it('archives a product at once, says so, changes the counts and goes to the next name (PROD-5)', async () => {
    const fetch = serveProducts()
    const user = showPage()
    await user.click(await screen.findByRole('button', { name: 'Archive Analytics add-on' }))
    expect(await screen.findByText('Product archived')).toBeInTheDocument()
    await waitFor(() => expect(names()).toEqual(['Training day']))
    expect(counts()).toEqual(['Active1', 'Archived2'])
    expect(screen.getByRole('link', { name: 'Training day' })).toHaveFocus()
    expect(saves(fetch)).toEqual([['/api/products/2', { is_active: false }]])
  })

  it('restores the last archived product and goes to the Add button', async () => {
    const fetch = serveProducts()
    const user = showPage('/products?filter=archived')
    await user.click(await screen.findByRole('button', { name: 'Restore Starter licence' }))
    expect(await screen.findByText('Product restored')).toBeInTheDocument()
    expect(await screen.findByText('No products match this filter.')).toBeInTheDocument()
    expect(counts()).toEqual(['Active3', 'Archived0'])
    expect(screen.getByRole('button', { name: 'Add product' })).toHaveFocus()
    expect(saves(fetch)).toEqual([['/api/products/3', { is_active: true }]])
  })

  it('archives one product on a double click, though the next one is under the pointer by then', async () => {
    const fetch = serveProducts()
    const user = showPage()
    await user.dblClick(await screen.findByRole('button', { name: 'Archive Analytics add-on' }))
    await waitFor(() => expect(names()).toEqual(['Training day']))
    expect(saves(fetch)).toEqual([['/api/products/2', { is_active: false }]])
  })

  it('saves a product once when its button is pressed again before the first press is saved', async () => {
    const fetch = serveProducts()
    let answer = () => {}
    const saved = new Promise<void>((resolve) => (answer = resolve))
    vi.stubGlobal('fetch', async (...request: Parameters<typeof fetch>) => {
      if (request[1]?.method === 'PATCH') await saved
      return fetch(...request)
    })
    const user = showPage()
    const button = await screen.findByRole('button', { name: 'Archive Analytics add-on' })
    button.focus()
    await user.keyboard('{Enter}')
    await user.keyboard('{Enter}')
    answer()
    await waitFor(() => expect(names()).toEqual(['Training day']))
    expect(saves(fetch)).toEqual([['/api/products/2', { is_active: false }]])
    expect(screen.getAllByText('Product archived')).toHaveLength(1)
  })

  it("says why a product couldn't be archived, and keeps it", async () => {
    serveProducts(PRODUCTS, { fail: true })
    const user = showPage()
    await user.click(await screen.findByRole('button', { name: 'Archive Training day' }))
    expect(await screen.findByText("Couldn't archive Training day. The database is busy.")).toBeInTheDocument()
    expect(names()).toEqual(['Analytics add-on', 'Training day'])
    await user.click(screen.getByRole('button', { name: /^Archived/ }))
    await user.click(screen.getByRole('button', { name: 'Restore Starter licence' }))
    expect(await screen.findByText("Couldn't restore Starter licence. The database is busy.")).toBeInTheDocument()
  })

  it('says so when there are no products yet, with a way to add the first', async () => {
    serveProducts([])
    const user = showPage()
    expect(await screen.findByText('No products yet.')).toBeInTheDocument()
    const buttons = screen.getAllByRole('button', { name: 'Add product' })
    expect(buttons).toHaveLength(2)
    await user.click(buttons[1]!)
    expect(screen.getByRole('dialog', { name: 'Add product' })).toBeInTheDocument()
  })

  it("says why the products couldn't be loaded", async () => {
    serveApi(() => ({ status: 500, body: { detail: 'The database is busy.' } }))
    showPage()
    expect(await screen.findByText("Couldn't load the products. The database is busy.")).toBeInTheDocument()
  })

  it("opens a product's form from its row, and closes it", async () => {
    serveProducts()
    const user = showPage()
    await user.click(await screen.findByRole('button', { name: 'Edit Training day' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit Training day' })
    expect(within(dialog).getByLabelText(/^Unit price/)).toHaveValue('1450.00')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('shows a new product in the list, and an edited one with its new price, once each is saved', async () => {
    serveProducts()
    const user = showPage()
    await screen.findByText('3 products')
    await user.click(screen.getByRole('button', { name: 'Add product' }))
    const form = within(screen.getByRole('dialog', { name: 'Add product' }))
    await user.type(form.getByLabelText(/^Name/), 'Backup')
    await user.type(form.getByLabelText(/^Unit price/), '30')
    await user.click(form.getByRole('button', { name: 'Add product' }))
    await waitFor(() => expect(names()).toEqual(['Analytics add-on', 'Backup', 'Training day']))
    expect(screen.getByText('4 products')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Edit Backup' }))
    const price = within(screen.getByRole('dialog', { name: 'Edit Backup' })).getByLabelText(/^Unit price/)
    await user.clear(price)
    await user.type(price, '35.50{Enter}')
    expect(await screen.findByRole('cell', { name: '$35.50' })).toBeInTheDocument()
  })

  it('is in the chosen language, prices included', async () => {
    chooseLanguage('nl')
    serveProducts()
    showPage()
    expect(await screen.findByText('3 producten')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Stukprijs' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: /^\$\s12,50$/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Training day archiveren' })).toBeInTheDocument()
    expect(
      within(screen.getByRole('group', { name: 'Filter op status' }))
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Actief2', 'Gearchiveerd1'])
  })
})
