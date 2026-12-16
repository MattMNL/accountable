import type { Page } from '@playwright/test'
import { getJson, type Contact, type Deal } from './support/api'
import { expect, test } from './support/fixtures'

type Hit = { kind: string; id: number; name: string; detail: string | null }
type Results = { organizations: Hit[]; contacts: Hit[]; deals: Hit[] }

const GROUPS = [
  ['organizations', 'Organizations'],
  ['contacts', 'Contacts'],
  ['deals', 'Deals'],
] as const

function searchDialog(page: Page) {
  return page.getByRole('dialog', { name: 'Search' })
}

test('Ctrl+K and ⌘K open the search from any page', async ({ page, request }) => {
  const deal = (await getJson<Deal[]>(request, '/api/deals'))[0]!
  for (const path of ['/', '/pipeline', '/deals', '/contacts', '/organizations', `/deals/${deal.id}`]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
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
  await page.goto('/contacts')
  await page.getByRole('searchbox', { name: 'Search contacts' }).click()
  await page.keyboard.press('Control+k')
  await expect(searchDialog(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('searchbox', { name: 'Search contacts' })).toBeFocused()
  await page.getByRole('button', { name: 'Search organizations, contacts and deals' }).click()
  await expect(searchDialog(page)).toBeVisible()
})

test('results are grouped, up to 5 of each kind', async ({ page, request }) => {
  const results = await getJson<Results>(request, '/api/search?q=an')
  for (const [key] of GROUPS) expect(results[key]).toHaveLength(5)

  await page.goto('/')
  await page.keyboard.press('Control+k')
  await page.keyboard.type('an')
  const dialog = searchDialog(page)
  for (const [key, heading] of GROUPS) {
    const group = dialog.getByRole('group', { name: heading })
    await expect(group.getByRole('option')).toHaveCount(5)
    for (const [index, hit] of results[key].entries()) {
      await expect(group.getByRole('option').nth(index)).toContainText(hit.name)
      if (hit.detail) await expect(group.getByRole('option').nth(index)).toContainText(hit.detail)
    }
  }

  await page.keyboard.type('zzqx')
  await expect(dialog.getByText('Nothing matches “anzzqx”.')).toBeVisible()
})

test('a contact is found by email, and the arrow keys and Enter open a result', async ({ page, request }) => {
  const contact = (await getJson<Contact[]>(request, '/api/contacts')).find((c) => c.email)!
  await page.goto('/deals')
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
  for (let i = 0; i < before; i++) await page.keyboard.press('ArrowDown')
  const second = results.deals[1]!
  await expect(dialog.getByRole('option', { selected: true })).toContainText(second.name)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`/deals/${second.id}$`))
})
