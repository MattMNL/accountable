// The price list (PROD-1 to PROD-5): a product added, edited, found, archived and restored, every sort, the table's search
// and its filter, a name that's taken, and archiving with the keyboard alone, which touches no other product.

import type { Page } from '@playwright/test'
import { getJson, type Product } from './support/api'
import { expect, reseed, tabTo, test, toast } from './support/fixtures'
import { checkEverySort, countLine, rows, table } from './support/tables'

test.beforeEach(() => reseed())

const isActive = (product: Product) => product.is_active

function products(request: Parameters<typeof getJson>[0]) {
  return getJson<Product[]>(request, '/api/products')
}

/** The filter's choice, "Active" or "Archived", with its count. */
function filter(page: Page, name: 'Active' | 'Archived') {
  return page.getByRole('group', { name: 'Filter by status' }).getByRole('button', { name: new RegExp(`^${name}`) })
}

/** Opens the top bar's search, types a name, and gives what it finds among the products. */
async function searchTopBar(page: Page, name: string) {
  await page.keyboard.press('Control+k')
  const dialog = page.getByRole('dialog', { name: 'Search' })
  await dialog.getByRole('combobox').fill(name)
  return dialog.getByRole('group', { name: 'Products' }).getByRole('option').filter({ hasText: name })
}

async function closeSearch(page: Page) {
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Search' })).toBeHidden()
}

test('add a product, edit it, find it with the search, archive it and restore it', async ({ page, request }) => {
  const sample = await products(request)
  const active = sample.filter(isActive).length
  await page.goto('/products')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Products')
  await expect(countLine(page)).toHaveText(`Showing ${active} of ${sample.length} products`)

  await page.getByRole('button', { name: 'Add product' }).click()
  const add = page.getByRole('dialog', { name: 'Add product' })
  await expect(add.getByLabel('Name')).toBeFocused()
  await add.getByLabel('Name').fill('Penetration test')
  await add.getByLabel('Description').fill('Two days, with a written report.')
  await add.getByLabel('Unit price').fill('$2,450.50')
  await add.getByRole('button', { name: 'Add product' }).click()
  await expect(toast(page, 'Product added')).toBeVisible()
  await expect(add).toBeHidden()
  await expect(countLine(page)).toHaveText(`Showing ${active + 1} of ${sample.length + 1} products`)
  const added = (await products(request)).find((product) => product.name === 'Penetration test')!
  expect(added).toMatchObject({ description: 'Two days, with a written report.', unit_price_cents: 245_050, is_active: true })

  const row = rows(table(page, 'Products')).filter({ hasText: 'Penetration test' })
  await expect(row).toContainText('$2,450.50')
  await expect(row).toContainText('Test User')
  await row.getByRole('button', { name: 'Edit Penetration test' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit Penetration test' })
  await expect(edit.getByLabel('Unit price')).toHaveValue('2450.50')
  await edit.getByLabel('Unit price').fill('2600')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(toast(page, 'Product saved')).toBeVisible()
  await expect(row).toContainText('$2,600.00')

  // The top bar's search finds it, and opens its page.
  const hit = await searchTopBar(page, 'Penetration test')
  await expect(hit).toContainText('$2,600.00')
  await hit.click()
  await expect(page).toHaveURL(new RegExp(`/products/${added.id}$`))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Penetration test')
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Two days, with a written report.')

  // Archived from its row, it leaves the table and the search. Its page still opens, and says so.
  await page.getByRole('link', { name: 'Back to Products' }).click()
  await row.getByRole('button', { name: 'Archive Penetration test' }).click()
  await expect(toast(page, 'Product archived')).toBeVisible()
  await expect(row).toHaveCount(0)
  await expect(filter(page, 'Archived')).toHaveText(`Archived${sample.length - active + 1}`)
  await searchTopBar(page, 'Penetration test')
  await expect(page.getByText('Nothing matches “Penetration test”.')).toBeVisible()
  await closeSearch(page)
  await page.goto(`/products/${added.id}`)
  await expect(page.getByRole('main').getByText('Archived', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(toast(page, 'Product restored')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Archive', exact: true })).toBeFocused()
  await expect(page.getByRole('main').getByText('Archived', { exact: true })).toHaveCount(0)
  await expect(await searchTopBar(page, 'Penetration test')).toBeVisible()
  await closeSearch(page)
  await page.getByRole('link', { name: 'Back to Products' }).click()
  await expect(row).toBeVisible()
  await expect(countLine(page)).toHaveText(`Showing ${active + 1} of ${sample.length + 1} products`)
})

test('every column sorts both ways, the search looks in every text column, and a refresh keeps the filter', async ({ page, request }) => {
  // One without a description, by someone else, so that those columns have something to sort.
  const made = await request.post('/api/products', { data: { name: 'Audit log export', unit_price_cents: 9_900 } })
  expect(made.status()).toBe(201)
  const all = await products(request)
  const total = all.length
  await page.goto('/products')
  await checkEverySort(page, 'Products', { Name: 'text', Description: 'text', 'Unit price': 'number', 'Added by': 'text' })

  const search = page.getByRole('searchbox', { name: 'Search products' })
  for (const [text, names] of [
    ['TRAINING DAY', ['Training day']],
    ['single sign-on', ['Enterprise licence, one seat per year']],
    ['test user', ['Audit log export']],
  ] as const) {
    await search.fill(text)
    await expect(countLine(page), text).toHaveText(`Showing ${names.length} of ${total} products`)
    await expect(rows(table(page, 'Products')).getByRole('link')).toHaveText([...names])
  }
  await search.fill('')

  const archived = all.filter((product) => !product.is_active)
  await expect(filter(page, 'Active')).toHaveAttribute('aria-pressed', 'true')
  await filter(page, 'Archived').click()
  await expect(countLine(page)).toHaveText(`Showing ${archived.length} of ${total} products`)
  await expect(page).toHaveURL(/filter=archived/)
  await page.reload()
  await expect(filter(page, 'Archived')).toHaveAttribute('aria-pressed', 'true')
  await expect(countLine(page)).toHaveText(`Showing ${archived.length} of ${total} products`)
  const links = rows(table(page, 'Products')).getByRole('link')
  expect((await links.allInnerTexts()).sort()).toEqual(archived.map((product) => product.name).sort())
})

test.describe(() => {
  // The duplicate is the server's 409 answer, which the browser logs.
  test.use({ allowedConsoleErrors: /status of 409/ })

  test("a name in use is refused in other capitals too, with a link to the product that has it, also when it's archived", async ({
    page,
    request,
  }) => {
    const all = await products(request)
    const active = all.find((product) => product.name === 'Training day')!
    const archived = all.find((product) => !product.is_active)!
    await page.goto('/products')
    await page.getByRole('button', { name: 'Add product' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add product' })
    const name = dialog.getByLabel('Name')
    await dialog.getByRole('button', { name: 'Add product' }).click()
    await expect(name).toHaveAccessibleDescription('Enter a name.')
    await expect(dialog.getByLabel('Unit price')).toHaveAccessibleDescription('Enter a price from $0.00 to $1,000,000.00, such as $49.50.')

    await name.fill('TRAINING day')
    await dialog.getByLabel('Unit price').fill('10')
    await dialog.getByRole('button', { name: 'Add product' }).click()
    await expect(name).toHaveAccessibleDescription('Another product already has this name: Training day.')
    await expect(name).toBeFocused()
    await expect(dialog.getByRole('link', { name: 'Training day' })).toHaveAttribute('href', `/products/${active.id}`)

    await name.fill(archived.name.toUpperCase())
    await dialog.getByRole('button', { name: 'Add product' }).click()
    await expect(name).toHaveAccessibleDescription(
      `An archived product already has this name: ${archived.name}. Restore it, or use another name.`,
    )
    await dialog.getByRole('link', { name: archived.name }).click()
    await expect(page).toHaveURL(new RegExp(`/products/${archived.id}$`))
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(archived.name)
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('button', { name: 'Restore', exact: true })).toBeVisible()
    expect(await products(request)).toHaveLength(all.length)
  })

  test("from a product's own form, that link opens the other product with the form closed, and changes neither", async ({
    page,
    request,
  }) => {
    const all = await products(request)
    const [edited, other] = all.filter(isActive) as [Product, Product]
    const heading = page.getByRole('heading', { level: 1 })
    // Opened a moment ago, so its page is drawn at once, without loading in between.
    await page.goto('/products')
    await rows(table(page, 'Products')).getByRole('link', { name: other.name, exact: true }).click()
    await expect(heading).toHaveText(other.name)
    await page.getByRole('link', { name: 'Back to Products' }).click()
    await rows(table(page, 'Products')).getByRole('link', { name: edited.name, exact: true }).click()
    await expect(heading).toHaveText(edited.name)

    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Name').fill(other.name)
    await dialog.getByLabel('Description').fill('Meant for the first product.')
    await dialog.getByLabel('Unit price').fill('1.23')
    await dialog.getByRole('button', { name: 'Save' }).click()
    await dialog.getByRole('link', { name: other.name }).click()
    await expect(page).toHaveURL(new RegExp(`/products/${other.id}$`))
    await expect(heading).toHaveText(other.name)
    await expect(dialog).toBeHidden()

    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    await expect(dialog.getByLabel('Description')).toHaveValue(other.description ?? '')
    await expect(dialog.getByLabel('Unit price')).toHaveValue((other.unit_price_cents / 100).toFixed(2))
    expect(await products(request)).toEqual(all)
  })
})

test('archiving two products in a row with the keyboard alone archives those two and no other', async ({ page, request }) => {
  await page.goto('/products')
  const links = rows(table(page, 'Products')).getByRole('link')
  await expect(links).toHaveCount((await products(request)).filter(isActive).length)
  const names = await links.allInnerTexts()
  const [, second, third, fourth] = names as [string, string, string, string]
  const link = (name: string) => page.getByRole('link', { name, exact: true })
  const archive = (name: string) => page.getByRole('button', { name: `Archive ${name}`, exact: true })

  await tabTo(page, archive(second))
  await page.keyboard.press('Enter')
  // The row that takes its place has the same button in the same spot, so the focus goes to its name instead.
  await expect(link(third)).toBeFocused()
  await expect(link(second)).toHaveCount(0)
  await tabTo(page, archive(third))
  await page.keyboard.press('Enter')
  await expect(link(fourth)).toBeFocused()
  await expect(link(third)).toHaveCount(0)

  const left = names.filter((name) => name !== second && name !== third)
  await expect(links).toHaveText(left)
  const active = (await products(request)).filter(isActive).map((product) => product.name)
  expect(active.sort()).toEqual([...left].sort())
})
