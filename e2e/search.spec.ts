import type { Page } from '@playwright/test'
import { formatPrice } from '../frontend/src/lib/format'
import { getJson, type Contact, type Deal, type Organization, type Product } from './support/api'
import { expect, test } from './support/fixtures'

type Hit = { kind: string; id: number; name: string; detail: string | null }
type ProductHit = { kind: 'product'; id: number; name: string; unit_price_cents: number }
type Results = { organizations: Hit[]; contacts: Hit[]; deals: Hit[]; products: ProductHit[] }

const GROUPS = [
  ['organizations', 'Organizations'],
  ['contacts', 'Contacts'],
  ['deals', 'Deals'],
  ['products', 'Products'],
] as const

function searchDialog(page: Page) {
  return page.getByRole('dialog', { name: 'Search' })
}

/** Opens a page and waits for the shell, which listens for Ctrl+K once the session has loaded. */
async function open(page: Page, path: string) {
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

/** "Northwind" becomes "nORTHWIND". */
function inTheOtherCase(text: string) {
  return [...text].map((c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase())).join('')
}

test('Ctrl+K and ⌘K open the search from any page', async ({ page, request }) => {
  const deal = (await getJson<Deal[]>(request, '/api/deals'))[0]!
  for (const path of ['/', '/pipeline', '/deals', '/contacts', '/organizations', '/products', `/deals/${deal.id}`]) {
    await open(page, path)
    await page.keyboard.press('Control+k')
    await expect(searchDialog(page)).toBeVisible()
    await expect(searchDialog(page).getByRole('combobox')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(searchDialog(page)).toBeHidden()

    await page.keyboard.press('Meta+k')
    await expect(searchDialog(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(searchDialog(page)).toBeHidden()
  }

  // Even from a text box, and the top bar's button opens it too.
  await open(page, '/contacts')
  await page.getByRole('searchbox', { name: 'Search contacts' }).click()
  await page.keyboard.press('Control+k')
  await expect(searchDialog(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('searchbox', { name: 'Search contacts' })).toBeFocused()
  await page.getByRole('button', { name: 'Search organizations, contacts, deals and products' }).click()
  await expect(searchDialog(page)).toBeVisible()
})

test('results are grouped, up to 5 of each kind', async ({ page, request }) => {
  const results = await getJson<Results>(request, '/api/search?q=ar')
  for (const [key] of GROUPS) expect(results[key]).toHaveLength(5)

  await open(page, '/')
  await page.keyboard.press('Control+k')
  await page.keyboard.type('ar')
  const dialog = searchDialog(page)
  for (const [key, heading] of GROUPS) {
    const group = dialog.getByRole('group', { name: heading })
    await expect(group.getByRole('option')).toHaveCount(5)
    for (const [index, hit] of results[key].entries()) {
      await expect(group.getByRole('option').nth(index)).toContainText(hit.name)
      const detail = 'unit_price_cents' in hit ? formatPrice(hit.unit_price_cents) : hit.detail
      if (detail) await expect(group.getByRole('option').nth(index)).toContainText(detail)
    }
  }

  await page.keyboard.type('zzqx')
  await expect(dialog.getByText('Nothing matches “arzzqx”.')).toBeVisible()
})

test('a contact is found by email, and the arrow keys and Enter open a result', async ({ page, request }) => {
  const contact = (await getJson<Contact[]>(request, '/api/contacts')).find((c) => c.email)!
  await open(page, '/deals')
  await page.keyboard.press('Control+k')
  await page.keyboard.type(contact.email!)
  const contacts = searchDialog(page).getByRole('group', { name: 'Contacts' })
  await expect(contacts.getByRole('option').first()).toContainText(contact.name)

  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`/contacts/${contact.id}$`))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(contact.name)
  await expect(searchDialog(page)).toBeHidden()

  // The second deal for "an", reached with the arrow keys.
  const results = await getJson<Results>(request, '/api/search?q=an')
  await page.keyboard.press('Control+k')
  await page.keyboard.type('an')
  const dialog = searchDialog(page)
  await expect(dialog.getByRole('group', { name: 'Deals' }).getByRole('option')).toHaveCount(5)
  const before = results.organizations.length + results.contacts.length + 1
  const selected = dialog.getByRole('option', { selected: true })
  for (let i = 0; i < before; i++) {
    const last = await selected.textContent()
    await page.keyboard.press('ArrowDown')
    await expect(selected).not.toHaveText(last ?? '')
  }
  const second = results.deals[1]!
  await expect(selected).toContainText(second.name)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`/deals/${second.id}$`))
})

test('an organization, a contact, a deal and a product are each found by part of a name in another case', async ({ page, request }) => {
  const records = [
    ['Organizations', (await getJson<Organization[]>(request, '/api/organizations'))[0]!],
    ['Contacts', (await getJson<Contact[]>(request, '/api/contacts'))[0]!],
    ['Deals', (await getJson<Deal[]>(request, '/api/deals'))[0]!],
    ['Products', (await getJson<Product[]>(request, '/api/products')).find((product) => product.is_active)!],
  ] as const
  await open(page, '/')
  for (const [heading, record] of records) {
    const part = inTheOtherCase(record.name.slice(1, -1))
    await page.keyboard.press('Control+k')
    await searchDialog(page).getByRole('combobox').fill(part)
    const group = searchDialog(page).getByRole('group', { name: heading })
    await expect(group.getByRole('option').filter({ hasText: record.name }).first(), part).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(searchDialog(page)).toBeHidden()
  }
})
