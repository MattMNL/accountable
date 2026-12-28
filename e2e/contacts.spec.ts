import { STATUSES, statusName } from '../frontend/src/crm/lib/meta'
import { getJson, statusOf, type Contact, type Deal, type Organization, type TimelinePage } from './support/api'
import { count, expect, reseed, test, toast } from './support/fixtures'
import { checkEverySort, columnTexts, countLine, rows, table } from './support/tables'

type Impact = { activities: number; deals: number }
type Detail = Contact & { deals: Deal[] }

test.beforeAll(() => reseed())

test('add a contact, find it, sort the table, edit it and delete it', async ({ page, request }) => {
  const before = await getJson<Contact[]>(request, '/api/contacts')
  await page.goto('/contacts')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contacts')
  await expect(countLine(page)).toHaveText(`Showing ${before.length} of ${before.length} contacts`)

  await page.getByRole('button', { name: 'Add contact' }).click()
  const add = page.getByRole('dialog', { name: 'Add contact' })
  await expect(add.getByLabel('First name')).toBeFocused()
  await expect(add.getByLabel('Status')).toHaveValue('lead')
  await add.getByLabel('First name').fill('Imogen')
  await add.getByLabel('Last name').fill('Tate')
  await add.getByLabel('Email').fill('imogen.tate@halcyonbank.example')
  await add.getByLabel('Phone').fill('+1 555-0142')
  await add.getByLabel('Job title').fill('Head of Data')
  await add.getByLabel('Organization').selectOption({ label: 'Halcyon Bank' })
  await add.getByLabel('Status').selectOption({ label: 'Qualified' })
  await add.getByRole('button', { name: 'Add contact' }).click()
  await expect(toast(page, 'Contact added')).toBeVisible()
  await expect(add).toBeHidden()

  // Found by email, a column like any other.
  const grid = table(page, 'Contacts')
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('IMOGEN.TATE@')
  await expect(countLine(page)).toHaveText(`Showing 1 of ${before.length + 1} contacts`)
  await expect(rows(grid)).toHaveCount(1)
  await expect(rows(grid).first().getByRole('cell')).toHaveText([
    'Imogen Tate',
    'Halcyon Bank',
    'Head of Data',
    'imogen.tate@halcyonbank.example',
    '+1 555-0142',
    'Qualified',
    'Test User',
    '',
  ])

  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('')
  await checkEverySort(page, 'Contacts', {
    Name: 'text',
    Organization: 'text',
    'Job title': 'text',
    Email: 'text',
    Phone: 'text',
    Status: 'status',
    'Added by': 'text',
  })

  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('imogen')
  await page.getByRole('button', { name: 'Edit Imogen Tate' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit Imogen Tate' })
  await expect(edit.getByLabel('Organization')).toHaveValue(/\d+/)
  await edit.getByLabel('Job title').fill('Chief Data Officer')
  await edit.getByLabel('Status').selectOption({ label: 'Customer' })
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(toast(page, 'Contact saved')).toBeVisible()
  await expect(rows(grid).first()).toContainText('Chief Data Officer')
  await expect(rows(grid).first()).toContainText('Customer')

  await page.getByRole('button', { name: 'Delete Imogen Tate' }).click()
  const confirm = page.getByRole('alertdialog', { name: 'Delete Imogen Tate?' })
  await expect(confirm.getByRole('paragraph')).toHaveText(["You can't undo this."])
  await confirm.getByRole('button', { name: 'Delete contact' }).click()
  await expect(toast(page, 'Contact deleted')).toBeVisible()
  await expect(page.getByText('No contacts match "imogen".')).toBeVisible()
})

test('a contact can be saved without an organization', async ({ page, request }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Add contact' }).click()
  const add = page.getByRole('dialog', { name: 'Add contact' })
  await expect(add.getByLabel('Organization')).toHaveValue('')
  await add.getByLabel('First name').fill('Wren')
  await add.getByRole('button', { name: 'Add contact' }).click()
  await expect(toast(page, 'Contact added')).toBeVisible()

  const wren = (await getJson<Contact[]>(request, '/api/contacts')).find((c) => c.name === 'Wren')!
  expect(wren).toMatchObject({ last_name: null, organization_id: null, status: 'lead' })
  await page.goto(`/contacts/${wren.id}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wren')
  await expect(page.getByText('No organization', { exact: true })).toBeVisible()
  // A deal needs an organization, so there's no "Add deal" here.
  await expect(page.getByRole('button', { name: 'Add deal' })).toHaveCount(0)
})

test.describe(() => {
  test.use({ allowedConsoleErrors: /status of 409/ })

  test('the form checks its fields and names the contact that has the email', async ({ page, request }) => {
    const taken = (await getJson<Contact[]>(request, '/api/contacts')).find((c) => c.email)!
    await page.goto('/contacts')
    await page.getByRole('button', { name: 'Add contact' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add contact' })
    const first = dialog.getByLabel('First name')

    await dialog.getByLabel('Email').fill('grace@')
    await dialog.getByRole('button', { name: 'Add contact' }).click()
    await expect(first).toHaveAccessibleDescription('Enter a first name.')
    await expect(dialog.getByLabel('Email')).toHaveAccessibleDescription('Enter an email like name@company.com.')
    await expect(first).toBeFocused()

    await first.fill('Grace')
    await dialog.getByLabel('Email').fill(taken.email!.toUpperCase())
    await dialog.getByRole('button', { name: 'Add contact' }).click()
    const email = dialog.getByLabel('Email')
    await expect(email).toHaveAccessibleDescription(`Another contact already uses this email: ${taken.name}.`)
    await expect(email).toBeFocused()
    await expect(dialog.getByRole('link', { name: taken.name })).toHaveAttribute('href', `/contacts/${taken.id}`)
  })
})

test('the status filter shows its counts and the contacts with that status', async ({ page, request }) => {
  const contacts = await getJson<Contact[]>(request, '/api/contacts')
  const counts = Object.fromEntries(STATUSES.map((id) => [id, contacts.filter((c) => c.status === id).length]))
  await page.goto('/contacts')
  const filter = page.getByRole('group', { name: 'Filter by status' })
  await expect(filter.getByRole('button')).toHaveText([`All${contacts.length}`, ...STATUSES.map((id) => `${statusName(id)}${counts[id]}`)])
  await expect(filter.getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true')

  for (const status of STATUSES) {
    await filter.getByRole('button', { name: new RegExp(`^${statusName(status)}`) }).click()
    await expect(filter.getByRole('button', { name: new RegExp(`^${statusName(status)}`) })).toHaveAttribute('aria-pressed', 'true')
    await expect(page).toHaveURL(new RegExp(`filter=${status}`))
    await expect(countLine(page)).toHaveText(`Showing ${counts[status]} of ${contacts.length} contacts`)
    const statuses = await columnTexts(table(page, 'Contacts'), 5)
    expect(new Set(statuses)).toEqual(new Set([statusName(status)]))
  }

  // The search works within the filter.
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('zzz')
  await expect(page.getByText('No contacts match "zzz".')).toBeVisible()
})

test('deleting a contact deletes the activities logged on them, and keeps their deals', async ({ page, request }) => {
  const contacts = await getJson<Contact[]>(request, '/api/contacts')
  let chosen: { contact: Detail; impact: Impact } | undefined
  for (const contact of contacts) {
    const impact = await getJson<Impact>(request, `/api/contacts/${contact.id}/delete-impact`)
    if (impact.activities >= 2 && impact.deals >= 1) {
      chosen = { contact: await getJson<Detail>(request, `/api/contacts/${contact.id}`), impact }
      if (impact.deals >= 2) break
    }
  }
  expect(chosen, 'the sample data has a contact with activities and deals').toBeDefined()
  const { contact, impact } = chosen!
  const timeline = await getJson<TimelinePage>(request, `/api/contacts/${contact.id}/timeline?limit=200`)
  const own = timeline.entries.filter((e) => e.kind === 'activity' && e.record.kind === 'contact').map((e) => e.id)
  expect(own).toHaveLength(impact.activities)

  await page.goto(`/contacts/${contact.id}`)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  const confirm = page.getByRole('alertdialog', { name: `Delete ${contact.name}?` })
  await expect(confirm.getByRole('paragraph')).toHaveText([
    `This also deletes the ${count(impact.activities, 'activity', 'activities')} logged on them.`,
    `Their ${count(impact.deals, 'deal')} ${impact.deals === 1 ? 'stays' : 'stay'}, without a main contact.`,
    "You can't undo this.",
  ])
  await confirm.getByRole('button', { name: 'Delete contact' }).click()
  await expect(toast(page, 'Contact deleted')).toBeVisible()
  await expect(page).toHaveURL(/\/contacts$/)

  expect(await statusOf(request, `/api/contacts/${contact.id}`)).toBe(404)
  for (const id of own) expect(await statusOf(request, `/api/activities/${id}`)).toBe(404)
  for (const deal of contact.deals) {
    expect((await getJson<Deal>(request, `/api/deals/${deal.id}`)).main_contact_id).toBeNull()
  }
})

test("a contact's page shows their organization, their deals and their timeline", async ({ page, request }) => {
  const contacts = await getJson<Contact[]>(request, '/api/contacts')
  let contact: Detail | undefined
  for (const summary of contacts.filter((c) => c.organization_id)) {
    const detail = await getJson<Detail>(request, `/api/contacts/${summary.id}`)
    if (detail.deals.length >= 1) {
      contact = detail
      break
    }
  }
  const organization = await getJson<Organization>(request, `/api/organizations/${contact!.organization_id}`)
  await page.goto(`/contacts/${contact!.id}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(contact!.name)
  const details = page.getByRole('region', { name: 'Details' })
  await expect(details.getByRole('link', { name: organization.name })).toHaveAttribute('href', `/organizations/${organization.id}`)
  const deals = page.getByRole('region', { name: /^Deals/ })
  for (const deal of contact!.deals) {
    await expect(deals.getByRole('link', { name: deal.name, exact: true }).first()).toBeVisible()
  }
  await expect(page.getByRole('form', { name: 'Log activity' })).toBeVisible()
  const deal = contact!.deals[0]!
  await deals.getByRole('link', { name: deal.name, exact: true }).first().click()
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`))
})

test("the dot between a contact's job title and organization is drawn, and isn't part of the link's name", async ({ page, request }) => {
  const contact = (await getJson<Contact[]>(request, '/api/contacts')).find((c) => c.organization_id && c.job_title)!
  await page.goto(`/contacts/${contact.id}`)
  const link = page.locator('main header').getByRole('link', { name: contact.organization_name! })
  expect(await link.evaluate((element) => getComputedStyle(element, '::before').content)).toContain('·')
  await expect(link).toHaveAccessibleName(contact.organization_name!)
})
