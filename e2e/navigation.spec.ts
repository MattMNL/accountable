import {
  ACTIVITY_TYPES,
  activityTypeName,
  INDUSTRIES,
  OPEN_STAGES,
  STAGES,
  stageName,
  STATUSES,
  statusName,
} from '../frontend/src/crm/lib/meta'
import { getJson, type Contact, type Deal, type Organization, type Product } from './support/api'
import { expect, test } from './support/fixtures'

test.describe('the app shell', () => {
  test('opens on the Dashboard, with the sidebar marking the open page', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Main' })
    await expect(nav.getByRole('link')).toHaveText(['Dashboard', 'Pipeline', 'Deals', 'Contacts', 'Organizations', 'Products'])
    await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard')

    await nav.getByRole('link', { name: 'Pipeline' }).click()
    await expect(page).toHaveURL(/\/pipeline$/)
    await expect(nav.getByRole('link', { name: 'Pipeline' })).toHaveAttribute('aria-current', 'page')
    await expect(nav.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current', 'page')
  })

  test('"Skip to content" comes first and moves the focus to the page', async ({ page }) => {
    await page.goto('/contacts')
    // The shell is drawn once the session has loaded (AUTH-1).
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contacts')
    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Skip to content' })
    await expect(skip).toBeFocused()
    await expect(skip).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(page.locator('main#main')).toBeFocused()
  })
})

test("the browser's fixed lists match the server's", async ({ request }) => {
  const meta = await (await request.get('/api/meta')).json()
  expect(meta.stages).toEqual(STAGES.map((stage) => ({ ...stage, name: stageName(stage.id) })))
  expect(meta.open_stages).toEqual(OPEN_STAGES)
  expect(meta.statuses).toEqual(STATUSES.map((id) => ({ id, name: statusName(id) })))
  expect(meta.activity_types).toEqual(ACTIVITY_TYPES.map((id) => ({ id, name: activityTypeName(id) })))
  expect(meta.industries).toEqual(INDUSTRIES)
})

async function records(request: Parameters<typeof getJson>[0]) {
  const [organization] = await getJson<Organization[]>(request, '/api/organizations')
  const [contact] = await getJson<Contact[]>(request, '/api/contacts')
  const [deal] = await getJson<Deal[]>(request, '/api/deals')
  const [product] = await getJson<Product[]>(request, '/api/products')
  return { organization: organization!, contact: contact!, deal: deal!, product: product! }
}

test('every page and record has its own address, and the console stays clean on each', async ({ page, request }) => {
  const { organization, contact, deal, product } = await records(request)
  const pages: [string, string][] = [
    ['/', 'Dashboard'],
    ['/pipeline', 'Pipeline'],
    ['/deals', 'Deals'],
    ['/contacts', 'Contacts'],
    ['/organizations', 'Organizations'],
    ['/products', 'Products'],
    [`/organizations/${organization.id}`, organization.name],
    [`/contacts/${contact.id}`, contact.name],
    [`/deals/${deal.id}`, deal.name],
    [`/products/${product.id}`, product.name],
    ['/settings', 'Settings'],
  ]
  for (const [path, heading] of pages) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
    await expect(page).toHaveTitle(new RegExp(`Accountable`))
  }
})

test.describe(() => {
  // Asking for a record that doesn't exist is the server's 404, which the browser logs.
  test.use({ allowedConsoleErrors: /status of 404/ })

  test("a record that doesn't exist says so, with a way back", async ({ page }) => {
    for (const [path, kind, list] of [
      ['/deals/999999', 'deal', 'Deals'],
      ['/contacts/999999', 'contact', 'Contacts'],
      ['/organizations/999999', 'organization', 'Organizations'],
      ['/products/999999', 'product', 'Products'],
      ['/deals/not-a-number', 'deal', 'Deals'],
      ['/products/not-a-number', 'product', 'Products'],
    ] as const) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(`No such ${kind}`)
      // A product is never deleted (PROD-5).
      const why = kind === 'product' ? "This product doesn't exist." : `This ${kind} doesn't exist. It may have been deleted.`
      await expect(page.getByText(why, { exact: true })).toBeVisible()
      await expect(page.getByRole('link', { name: `Back to ${list}` })).toBeVisible()
    }
  })
})

test("refresh and Back keep a table's search and sort", async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('gr')
  const email = page.getByRole('columnheader', { name: 'Email' })
  await email.getByRole('button').click()
  await email.getByRole('button').click()
  await expect(email).toHaveAttribute('aria-sort', 'descending')
  await expect(page).toHaveURL(/\/contacts\?q=gr&sort=-email$/)
  const shown = await page.getByRole('table', { name: 'Contacts' }).locator('tbody tr:not([aria-hidden="true"])').allTextContents()

  await page.reload()
  await expect(page.getByRole('searchbox', { name: 'Search contacts' })).toHaveValue('gr')
  await expect(email).toHaveAttribute('aria-sort', 'descending')
  await expect(page.getByRole('table', { name: 'Contacts' }).locator('tbody tr:not([aria-hidden="true"])')).toHaveText(shown)

  await page.getByRole('table', { name: 'Contacts' }).getByRole('link').first().click()
  await expect(page).toHaveURL(/\/contacts\/\d+$/)
  await page.goBack()
  await expect(page.getByRole('searchbox', { name: 'Search contacts' })).toHaveValue('gr')
  await expect(email).toHaveAttribute('aria-sort', 'descending')

  // The filter is kept the same way, and Back from the sidebar returns to the page as it was.
  await page.goto('/deals?filter=won&sort=-value')
  await expect(page.getByRole('group', { name: 'Filter by stage' }).getByRole('button', { name: /^Won/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('columnheader', { name: 'Value' })).toHaveAttribute('aria-sort', 'descending')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Organizations' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Organizations')
  await page.goBack()
  await expect(page).toHaveURL(/\/deals\?filter=won&sort=-value$/)
  await expect(page.getByRole('columnheader', { name: 'Value' })).toHaveAttribute('aria-sort', 'descending')
})

for (const [kind, path, group] of [
  ['organization', 'organizations', 'Organizations'],
  ['contact', 'contacts', 'Contacts'],
  ['deal', 'deals', 'Deals'],
  ['product', 'products', 'Products'],
] as const) {
  test(`going Back to another ${kind} with a form open closes the form, so it can't be saved there`, async ({ page, request }) => {
    const all = (await getJson<{ id: number; name: string; is_active?: boolean }[]>(request, `/api/${path}`)).filter(
      (record) => record.is_active !== false,
    )
    // Two that the search finds by name without a doubt.
    const [first, second] = all.filter(({ name }) => all.filter((record) => record.name.includes(name)).length === 1)
    const heading = page.getByRole('heading', { level: 1 })
    await page.goto(`/${path}/${first!.id}`)
    await expect(heading).toHaveText(first!.name)

    // The search goes from one record straight to the next, with no list in between.
    await page.keyboard.press('Control+k')
    const search = page.getByRole('dialog', { name: 'Search' })
    await search.getByRole('combobox').fill(second!.name)
    await search.getByRole('group', { name: group }).getByRole('option').filter({ hasText: second!.name }).click()
    await expect(heading).toHaveText(second!.name)

    // The page's own Edit comes before the timeline's.
    await page.getByRole('button', { name: 'Edit', exact: true }).first().click()
    await expect(page.getByRole('dialog', { name: `Edit ${second!.name}` })).toBeVisible()
    await page.goBack()
    await expect(page).toHaveURL(new RegExp(`/${path}/${first!.id}$`))
    await expect(heading).toHaveText(first!.name)
    await expect(page.getByRole('dialog')).toBeHidden()
  })
}

test("a table's search box keeps every key, however fast it's typed", async ({ page }) => {
  await page.goto('/contacts')
  const box = page.getByRole('searchbox', { name: 'Search contacts' })
  const line = page.getByText(/^Showing [\d,]+ of [\d,]+ contacts$/)
  const all = await line.textContent()
  await box.pressSequentially('grace', { delay: 0 })
  await expect(box).toHaveValue('grace')
  await expect(page).toHaveURL(/q=grace/)
  await box.fill('')
  await box.pressSequentially('liu', { delay: 0 })
  await box.press('Backspace')
  await box.press('Backspace')
  await box.press('Backspace')
  await expect(box).toHaveValue('')
  await expect(line).toHaveText(all!)
  await expect(page).toHaveURL(/\/contacts$/)

  // Back to an address with another search brings that search back.
  await page.goto('/contacts?q=an')
  await expect(box).toHaveValue('an')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Contacts' }).click()
  await expect(page).toHaveURL(/\/contacts$/)
  await expect(box).toHaveValue('')
  await page.goBack()
  await expect(box).toHaveValue('an')
})
