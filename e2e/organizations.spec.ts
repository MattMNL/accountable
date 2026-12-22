import { getJson, statusOf, type Contact, type Deal, type Organization, type TimelinePage } from './support/api'
import { count, expect, reseed, test, toast } from './support/fixtures'
import { checkEverySort, countLine, rows, table } from './support/tables'

type Impact = { deals: number; activities: number; contacts: number }
type Detail = Organization & { contacts: Contact[]; deals: Deal[] }

test.beforeAll(() => reseed())

test('add an organization, find it, sort the table, edit it and delete it', async ({ page, request }) => {
  await page.goto('/organizations')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Organizations')
  await expect(countLine(page)).toHaveText('Showing 25 of 25 organizations')

  await page.getByRole('button', { name: 'Add organization' }).click()
  const add = page.getByRole('dialog', { name: 'Add organization' })
  await expect(add.getByLabel('Name')).toBeFocused()
  await add.getByLabel('Name').fill('Tidewater Analytics')
  await add.getByLabel('Website').fill('tidewater.example')
  await add.getByLabel('Industry').selectOption('Software & IT')
  await add.getByLabel('Notes').fill('Met at the data conference.')
  await add.getByRole('button', { name: 'Add organization' }).click()
  await expect(toast(page, 'Organization added')).toBeVisible()
  await expect(add).toBeHidden()

  // The table's search ignores capitals and looks in every column.
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('TIDEWATER')
  await expect(countLine(page)).toHaveText('Showing 1 of 26 organizations')
  const grid = table(page, 'Organizations')
  await expect(rows(grid)).toHaveCount(1)
  await expect(rows(grid).first()).toContainText('Tidewater Analytics')
  await expect(rows(grid).first()).toContainText('Software & IT')
  await expect(rows(grid).first()).toContainText('Test User')
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('software')
  await expect(rows(grid).filter({ hasText: 'Tidewater Analytics' })).toHaveCount(1)
  await expect(rows(grid).filter({ hasNotText: 'Software & IT' })).toHaveCount(0)

  const all = await getJson<Organization[]>(request, '/api/organizations')
  const added = all.find((o) => o.name === 'Tidewater Analytics')!
  expect(added).toMatchObject({ website: 'https://tidewater.example', industry: 'Software & IT', contact_count: 0 })

  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('')
  await checkEverySort(page, 'Organizations', {
    Name: 'text',
    Industry: 'text',
    Website: 'text',
    Contacts: 'number',
    'Open deals': 'number',
    'Open value': 'number',
    'Added by': 'text',
  })

  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('tidewater')
  await page.getByRole('button', { name: 'Edit Tidewater Analytics' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit Tidewater Analytics' })
  await expect(edit.getByLabel('Website')).toHaveValue('https://tidewater.example')
  await edit.getByLabel('Name').fill('Tidewater Data')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(toast(page, 'Organization saved')).toBeVisible()
  await expect(rows(grid).first()).toContainText('Tidewater Data')

  await page.getByRole('button', { name: 'Delete Tidewater Data' }).click()
  const confirm = page.getByRole('alertdialog', { name: 'Delete Tidewater Data?' })
  await expect(confirm.getByRole('paragraph')).toHaveText(["You can't undo this."])
  await confirm.getByRole('button', { name: 'Delete organization' }).click()
  await expect(toast(page, 'Organization deleted')).toBeVisible()
  await expect(page.getByText('No organizations match "tidewater".')).toBeVisible()
  expect(await statusOf(request, `/api/organizations/${added.id}`)).toBe(404)
})

test.describe(() => {
  // The duplicate is the server's 409 answer, which the browser logs.
  test.use({ allowedConsoleErrors: /status of 409/ })

  test('the form checks its fields and names a duplicate', async ({ page, request }) => {
    const halcyon = (await getJson<Organization[]>(request, '/api/organizations')).find((o) => o.name === 'Halcyon Bank')!
    await page.goto('/organizations')
    await page.getByRole('button', { name: 'Add organization' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add organization' })
    const name = dialog.getByLabel('Name')

    await dialog.getByRole('button', { name: 'Add organization' }).click()
    await expect(dialog.getByText('Enter a name.')).toBeVisible()
    await expect(name).toBeFocused()
    await expect(name).toHaveAttribute('aria-invalid', 'true')

    await name.fill('x'.repeat(121))
    await dialog.getByLabel('Website').fill('not a website')
    await dialog.getByRole('button', { name: 'Add organization' }).click()
    await expect(name).toHaveAccessibleDescription('Use 120 characters or fewer.')
    await expect(dialog.getByLabel('Website')).toHaveAccessibleDescription('Enter a web address like company.com.')

    // The same name, ignoring capitals, links to the organization that has it.
    await name.fill('halcyon bank')
    await dialog.getByLabel('Website').fill('')
    await dialog.getByRole('button', { name: 'Add organization' }).click()
    await expect(dialog.getByText('Another organization already has this name: Halcyon Bank.')).toBeVisible()
    await expect(name).toBeFocused()
    await dialog.getByRole('link', { name: 'Halcyon Bank' }).click()
    await expect(page).toHaveURL(new RegExp(`/organizations/${halcyon.id}$`))
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Halcyon Bank')
    await expect(dialog).toBeHidden()
  })
})

test('deleting an organization deletes its deals and their activities, and keeps its contacts', async ({ page, request }) => {
  const all = await getJson<Organization[]>(request, '/api/organizations')
  let chosen: { organization: Detail; impact: Impact } | undefined
  for (const organization of all) {
    const impact = await getJson<Impact>(request, `/api/organizations/${organization.id}/delete-impact`)
    if (impact.deals >= 2 && impact.activities >= 2 && impact.contacts >= 2) {
      chosen = { organization: await getJson<Detail>(request, `/api/organizations/${organization.id}`), impact }
      break
    }
  }
  expect(chosen, 'the sample data has an organization with deals, activities and contacts').toBeDefined()
  const { organization, impact } = chosen!
  const activityIds: number[] = []
  for (const deal of organization.deals) {
    const timeline = await getJson<TimelinePage>(request, `/api/deals/${deal.id}/timeline?limit=200`)
    activityIds.push(...timeline.entries.filter((e) => e.kind === 'activity').map((e) => e.id))
  }
  expect(activityIds).toHaveLength(impact.activities)

  await page.goto(`/organizations/${organization.id}`)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  const confirm = page.getByRole('alertdialog', { name: `Delete ${organization.name}?` })
  await expect(confirm.getByRole('paragraph')).toHaveText([
    `This also deletes its ${count(impact.deals, 'deal')} and their ${count(impact.activities, 'activity', 'activities')}.`,
    `Its ${count(impact.contacts, 'contact')} stay, without an organization.`,
    "You can't undo this.",
  ])
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await confirm.getByRole('button', { name: 'Delete organization' }).click()
  await expect(toast(page, 'Organization deleted')).toBeVisible()
  await expect(page).toHaveURL(/\/organizations$/)
  await expect(countLine(page)).toHaveText(`Showing ${all.length - 1} of ${all.length - 1} organizations`)

  expect(await statusOf(request, `/api/organizations/${organization.id}`)).toBe(404)
  for (const deal of organization.deals) expect(await statusOf(request, `/api/deals/${deal.id}`)).toBe(404)
  for (const id of activityIds) expect(await statusOf(request, `/api/activities/${id}`)).toBe(404)
  for (const contact of organization.contacts) {
    const kept = await getJson<Contact>(request, `/api/contacts/${contact.id}`)
    expect(kept.organization_id).toBeNull()
  }
})

test("an organization's page shows its contacts, its deals and their timeline", async ({ page, request }) => {
  const all = await getJson<Organization[]>(request, '/api/organizations')
  const summary = all.find((o) => o.contact_count >= 2 && o.open_deal_count >= 1)!
  const organization = await getJson<Detail>(request, `/api/organizations/${summary.id}`)
  const timeline = await getJson<TimelinePage>(request, `/api/organizations/${summary.id}/timeline`)
  expect(new Set(timeline.entries.map((e) => e.record.kind))).toEqual(new Set(['contact', 'deal']))

  await page.goto(`/organizations/${summary.id}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(organization.name)
  const contacts = page.getByRole('region', { name: /^Contacts/ })
  for (const contact of organization.contacts) {
    await expect(contacts.getByRole('link', { name: contact.name, exact: true })).toHaveAttribute('href', `/contacts/${contact.id}`)
  }
  const deals = page.getByRole('region', { name: /^Deals/ })
  for (const deal of organization.deals) {
    await expect(deals.getByRole('link', { name: deal.name, exact: true }).first()).toBeVisible()
  }

  // Newest first, each naming the contact or deal it's about.
  const entries = page.getByRole('list', { name: 'Timeline entries' }).locator(':scope > li')
  for (const [index, entry] of timeline.entries.slice(0, 6).entries()) {
    const shown = entries.nth(index)
    await expect(shown.getByRole('link', { name: entry.record.name, exact: true })).toHaveAttribute(
      'href',
      `/${entry.record.kind}s/${entry.record.id}`,
    )
    if (entry.description) await expect(shown).toContainText(entry.description)
  }
  // An organization's timeline has no log form: activities go on a contact or a deal.
  await expect(page.getByRole('form', { name: 'Log activity' })).toHaveCount(0)

  const first = organization.contacts[0]!
  await contacts.getByRole('link', { name: first.name, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(first.name)
})
