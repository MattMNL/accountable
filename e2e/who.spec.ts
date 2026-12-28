// Who did what (WHO-1, WHO-2): the sample records were added by "Sample data", a new contact
// shows who added it in the table and on its page, an edit shows who last changed it, as archiving a
// product does, and a card moved on the board shows who moved it on the deal's timeline.

import type { Page } from '@playwright/test'
import { getJson, type Deal, type Organization, type Pipeline, type Product } from './support/api'
import { cardLink, expect, moveByKeyboard, reseed, test, toast } from './support/fixtures'
import { rows, table } from './support/tables'

test.beforeAll(() => reseed())

/** The row of Details that a term such as "Added by" heads. */
function detail(page: Page, term: string) {
  return page.getByRole('region', { name: 'Details' }).locator('dt', { hasText: term }).locator('+ dd')
}

test('the sample records were added by Sample data', async ({ page, request }) => {
  const organization = (await getJson<Organization[]>(request, '/api/organizations'))[0]!
  await page.goto('/organizations')
  const grid = table(page, 'Organizations')
  await expect(grid.getByRole('columnheader', { name: /Added by/ })).toBeVisible()
  await expect(rows(grid).first().getByRole('cell', { name: 'Sample data', exact: true })).toBeVisible()

  await page.goto(`/organizations/${organization.id}`)
  await expect(detail(page, 'Added by')).toContainText('Sample data')
  await expect(detail(page, 'Last changed by')).toContainText('Sample data')
})

test('a new contact shows who added it, in the table and on its page, and an edit who changed it', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Add contact' }).click()
  const add = page.getByRole('dialog', { name: 'Add contact' })
  await add.getByLabel('First name').fill('Quinn')
  await add.getByLabel('Last name').fill('Abbott')
  await add.getByRole('button', { name: 'Add contact' }).click()
  await expect(toast(page, 'Contact added')).toBeVisible()

  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('Quinn Abbott')
  const row = rows(table(page, 'Contacts')).first()
  await expect(row.getByRole('cell', { name: 'Test User', exact: true })).toBeVisible()
  await row.getByRole('link', { name: 'Quinn Abbott' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Quinn Abbott')
  await expect(detail(page, 'Added by')).toContainText('Test User')

  // A sample contact, changed by the test user.
  await page.goto('/contacts')
  const sample = rows(table(page, 'Contacts')).filter({ hasText: 'Sample data' }).first()
  await sample.getByRole('link').first().click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const edit = page.getByRole('dialog', { name: /^Edit / })
  await edit.getByLabel('Job title').fill('Head of Partnerships')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(toast(page, 'Contact saved')).toBeVisible()
  await expect(detail(page, 'Added by')).toContainText('Sample data')
  await expect(detail(page, 'Last changed by')).toContainText('Test User')
})

test('archiving a sample product shows who last changed it, on its page', async ({ page, request }) => {
  const product = (await getJson<Product[]>(request, '/api/products')).find((p) => p.is_active)!
  await page.goto('/products')
  const grid = table(page, 'Products')
  await expect(rows(grid).first().getByRole('cell', { name: 'Sample data', exact: true })).toBeVisible()
  await grid.getByRole('link', { name: product.name, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(product.name)
  await expect(detail(page, 'Last changed by')).toContainText('Sample data')

  await page.getByRole('button', { name: 'Archive', exact: true }).click()
  await expect(toast(page, 'Product archived')).toBeVisible()
  await expect(detail(page, 'Last changed by')).toContainText('Test User')
  await expect(detail(page, 'Added by')).toContainText('Sample data')
})

test('a card moved on the board shows who moved it, on the timeline', async ({ page, request }) => {
  const pipeline = await getJson<Pipeline>(request, '/api/pipeline')
  const deal = pipeline.columns.find((column) => column.stage === 'new')!.deals[0] as Deal
  await page.goto('/pipeline')
  await expect(cardLink(page, deal.id)).toBeVisible()
  await moveByKeyboard(page, deal.id, ['ArrowRight'])
  await expect.poll(async () => (await getJson<Deal>(request, `/api/deals/${deal.id}`)).stage).toBe('qualified')

  await page.goto(`/deals/${deal.id}`)
  const entry = page
    .getByRole('list', { name: 'Timeline entries' })
    .getByRole('listitem')
    .filter({ hasText: 'Moved from New to Qualified' })
  await expect(entry).toContainText('by Test User')
  await expect(detail(page, 'Last changed by')).toContainText('Test User')
})
