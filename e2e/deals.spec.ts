import { addDaysISO, formatDate, todayISO } from '../frontend/src/lib/dates'
import { OPEN_STAGES, STAGES, stageName } from '../frontend/src/crm/lib/meta'
import { getJson, statusOf, type Contact, type Deal, type Organization, type TimelinePage } from './support/api'
import { count, expect, reseed, test, toast } from './support/fixtures'
import { checkEverySort, columnTexts, countLine, rows, table } from './support/tables'

type Detail = Organization & { contacts: Contact[]; deals: Deal[] }

test.beforeAll(() => reseed())

async function organizationNamed(request: Parameters<typeof getJson>[0], name: string): Promise<Detail> {
  const summary = (await getJson<Organization[]>(request, '/api/organizations')).find((o) => o.name === name)!
  return getJson<Detail>(request, `/api/organizations/${summary.id}`)
}

test('add a deal, find it, sort the table, edit it and delete it', async ({ page, request }) => {
  const halcyon = await organizationNamed(request, 'Halcyon Bank')
  const contact = halcyon.contacts[0]!
  const before = await getJson<Deal[]>(request, '/api/deals')
  await page.goto('/deals')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deals')
  await expect(countLine(page)).toHaveText(`Showing ${before.length} of ${before.length} deals`)

  await page.getByRole('button', { name: 'Add deal' }).click()
  const add = page.getByRole('dialog', { name: 'Add deal' })
  await expect(add.getByLabel('Stage')).toHaveValue('new')
  await expect(add.getByLabel('Close date')).toHaveValue(addDaysISO(todayISO(), 30))
  await add.getByLabel('Name').fill('Data platform pilot')
  await add.getByLabel('Organization').selectOption({ label: 'Halcyon Bank' })
  await add.getByLabel('Main contact').selectOption({ label: contact.name })
  await add.getByLabel('Value').fill('$48,500')
  await add.getByRole('button', { name: 'Add deal' }).click()
  await expect(toast(page, 'Deal added')).toBeVisible()

  const grid = table(page, 'Deals')
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('data platform')
  await expect(countLine(page)).toHaveText(`Showing 1 of ${before.length + 1} deals`)
  await expect(rows(grid).first().getByRole('cell')).toHaveText([
    'Data platform pilot',
    'Halcyon Bank',
    contact.name,
    'New',
    '$48,500',
    '10%',
    formatDate(addDaysISO(todayISO(), 30)),
    'Test User',
    '',
  ])

  await page.getByRole('searchbox', { name: 'Search deals' }).fill('')
  await checkEverySort(page, 'Deals', {
    Name: 'text',
    Organization: 'text',
    'Main contact': 'text',
    Stage: 'stage',
    Value: 'number',
    Probability: 'number',
    'Close date': 'date',
    'Added by': 'text',
  })

  // A new stage brings its usual probability; one set by hand is kept.
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('data platform')
  await page.getByRole('button', { name: 'Edit Data platform pilot' }).click()
  let edit = page.getByRole('dialog', { name: 'Edit Data platform pilot' })
  await edit.getByLabel('Stage').selectOption({ label: 'Proposal' })
  await expect(edit.getByLabel('Probability')).toHaveAttribute('placeholder', '50%')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(toast(page, 'Deal saved')).toBeVisible()
  await expect(rows(grid).first()).toContainText('Proposal')
  await expect(rows(grid).first()).toContainText('50%')

  await page.getByRole('button', { name: 'Edit Data platform pilot' }).click()
  edit = page.getByRole('dialog', { name: 'Edit Data platform pilot' })
  await edit.getByLabel('Probability').fill('35')
  await edit.getByLabel('Value').fill('52000')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(edit).toBeHidden()
  await expect(rows(grid).first()).toContainText('35%')
  await expect(rows(grid).first()).toContainText('$52,000')
  const saved = (await getJson<Deal[]>(request, '/api/deals')).find((d) => d.name === 'Data platform pilot')!
  expect(saved).toMatchObject({ stage: 'proposal', probability: 35, probability_by_hand: true, value: 52000 })

  await page.getByRole('button', { name: 'Delete Data platform pilot' }).click()
  const confirm = page.getByRole('alertdialog', { name: 'Delete Data platform pilot?' })
  await expect(confirm.getByRole('paragraph')).toHaveText(["You can't undo this."])
  await confirm.getByRole('button', { name: 'Delete deal' }).click()
  await expect(toast(page, 'Deal deleted')).toBeVisible()
  expect(await statusOf(request, `/api/deals/${saved.id}`)).toBe(404)
})

test("the form checks its fields, offers only the organization's contacts and fixes Won and Lost", async ({ page, request }) => {
  const organizations = await getJson<Organization[]>(request, '/api/organizations')
  const [first, second] = organizations.filter((o) => o.contact_count >= 2)
  const a = await getJson<Detail>(request, `/api/organizations/${first!.id}`)
  const b = await getJson<Detail>(request, `/api/organizations/${second!.id}`)

  await page.goto('/deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add deal' })
  const contactSelect = dialog.getByLabel('Main contact')
  await expect(contactSelect).toBeDisabled()

  // Refused without a name, an organization or a value.
  await dialog.getByRole('button', { name: 'Add deal' }).click()
  await expect(dialog.getByLabel('Name')).toHaveAccessibleDescription('Enter a name.')
  await expect(dialog.getByLabel('Organization')).toHaveAccessibleDescription('Choose an organization.')
  await expect(dialog.getByLabel('Value')).toHaveAccessibleDescription('Enter a whole number of dollars from $0 to $100,000,000.')
  await expect(dialog.getByLabel('Name')).toBeFocused()

  await dialog.getByLabel('Value').fill('12.50')
  await dialog.getByLabel('Probability').fill('120')
  await dialog.getByRole('button', { name: 'Add deal' }).click()
  await expect(dialog.getByLabel('Value')).toHaveAccessibleDescription('Enter a whole number of dollars from $0 to $100,000,000.')
  await expect(dialog.getByLabel('Probability')).toHaveAccessibleDescription(/^Enter a whole percentage from 0 to 100\./)
  await dialog.getByLabel('Probability').fill('')

  // Only the organization's own contacts can be the main contact.
  await dialog.getByLabel('Organization').selectOption({ label: a.name })
  await expect(contactSelect).toBeEnabled()
  await expect(contactSelect.locator('option')).toHaveText(['No main contact', ...a.contacts.map((c) => c.name)])
  const chosen = a.contacts[0]!
  await contactSelect.selectOption({ label: chosen.name })

  // Choosing another organization clears the main contact, and says so.
  await dialog.getByLabel('Organization').selectOption({ label: b.name })
  await expect(contactSelect).toHaveValue('')
  await expect(contactSelect).toHaveAccessibleDescription(`${chosen.name} isn't at ${b.name}, so the deal has no main contact now.`)
  await expect(contactSelect.locator('option')).toHaveText(['No main contact', ...b.contacts.map((c) => c.name)])

  // Won and Lost have a fixed probability, and close today.
  const probability = dialog.getByLabel('Probability')
  for (const [stage, fixed] of [
    ['Won', '100%'],
    ['Lost', '0%'],
  ] as const) {
    await dialog.getByLabel('Stage').selectOption({ label: stage })
    await expect(probability).toBeDisabled()
    await expect(probability).toHaveValue(fixed)
    await expect(probability).toHaveAccessibleDescription('Won and Lost have a fixed probability.')
    await expect(dialog.getByLabel('Close date')).toHaveValue(todayISO())
  }
  await dialog.getByLabel('Stage').selectOption({ label: 'Negotiation' })
  await expect(probability).toBeEnabled()
  await expect(probability).toHaveAttribute('placeholder', '75%')
  await expect(dialog.getByLabel('Close date')).toHaveValue(addDaysISO(todayISO(), 30))

  await dialog.getByLabel('Name').fill('Regional rollout')
  await dialog.getByLabel('Value').fill('64000')
  await dialog.getByRole('button', { name: 'Add deal' }).click()
  await expect(toast(page, 'Deal added')).toBeVisible()
  const added = (await getJson<Deal[]>(request, '/api/deals')).find((d) => d.name === 'Regional rollout')!
  expect(added).toMatchObject({
    organization_id: b.id,
    main_contact_id: null,
    stage: 'negotiation',
    probability: 75,
    probability_by_hand: false,
    value: 64000,
  })
})

test('the stage filter shows its counts and the deals at that stage', async ({ page, request }) => {
  const deals = await getJson<Deal[]>(request, '/api/deals')
  const at = (stage: string) => deals.filter((d) => d.stage === stage).length
  const open = deals.filter((d) => OPEN_STAGES.includes(d.stage as never)).length
  await page.goto('/deals')
  const filter = page.getByRole('group', { name: 'Filter by stage' })
  await expect(filter.getByRole('button')).toHaveText([
    `All${deals.length}`,
    `Open${open}`,
    ...STAGES.map((s) => `${stageName(s.id)}${at(s.id)}`),
  ])

  await filter.getByRole('button', { name: /^Open/ }).click()
  await expect(page).toHaveURL(/filter=open/)
  await expect(countLine(page)).toHaveText(`Showing ${open} of ${deals.length} deals`)
  const openNames = STAGES.filter((s) => OPEN_STAGES.includes(s.id)).map((s) => stageName(s.id))
  for (const stage of await columnTexts(table(page, 'Deals'), 3)) expect(openNames).toContain(stage)

  for (const stage of STAGES) {
    await filter.getByRole('button', { name: new RegExp(`^${stageName(stage.id)}`) }).click()
    await expect(countLine(page)).toHaveText(`Showing ${at(stage.id)} of ${deals.length} deals`)
    expect(new Set(await columnTexts(table(page, 'Deals'), 3))).toEqual(new Set([stageName(stage.id)]))
  }

  // Late deals say so.
  const late = deals.find((d) => d.is_late)!
  await filter.getByRole('button', { name: /^All/ }).click()
  await page.getByRole('searchbox', { name: 'Search deals' }).fill(late.name)
  await expect(rows(table(page, 'Deals')).filter({ hasText: late.organization_name }).first()).toContainText('Late')
})

test('deleting a deal deletes its activities, and keeps its organization and contact', async ({ page, request }) => {
  const deals = await getJson<Deal[]>(request, '/api/deals')
  let chosen: { deal: Deal; activities: number } | undefined
  for (const deal of deals.filter((d) => d.main_contact_id)) {
    const impact = await getJson<{ activities: number }>(request, `/api/deals/${deal.id}/delete-impact`)
    if (impact.activities >= 2) {
      chosen = { deal, activities: impact.activities }
      break
    }
  }
  const { deal, activities } = chosen!
  const timeline = await getJson<TimelinePage>(request, `/api/deals/${deal.id}/timeline?limit=200`)
  const ids = timeline.entries.filter((e) => e.kind === 'activity').map((e) => e.id)
  expect(ids).toHaveLength(activities)

  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  const confirm = page.getByRole('alertdialog', { name: `Delete ${deal.name}?` })
  await expect(confirm.getByRole('paragraph')).toHaveText([
    `This also deletes its ${count(activities, 'activity', 'activities')}.`,
    "You can't undo this.",
  ])
  await confirm.getByRole('button', { name: 'Delete deal' }).click()
  await expect(toast(page, 'Deal deleted')).toBeVisible()
  await expect(page).toHaveURL(/\/deals$/)

  expect(await statusOf(request, `/api/deals/${deal.id}`)).toBe(404)
  for (const id of ids) expect(await statusOf(request, `/api/activities/${id}`)).toBe(404)
  expect(await statusOf(request, `/api/organizations/${deal.organization_id}`)).toBe(200)
  expect(await statusOf(request, `/api/contacts/${deal.main_contact_id}`)).toBe(200)
})

test("a deal's page links its organization and main contact, and its stage changes from the keyboard", async ({ page, request }) => {
  const deal = (await getJson<Deal[]>(request, '/api/deals')).find(
    (d) => d.stage === 'qualified' && d.main_contact_id && !d.probability_by_hand,
  )!
  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(deal.name)
  const details = page.getByRole('region', { name: 'Details' })
  await expect(details.getByRole('link', { name: deal.organization_name })).toHaveAttribute(
    'href',
    `/organizations/${deal.organization_id}`,
  )
  await expect(details.getByRole('link', { name: deal.main_contact_name! })).toHaveAttribute('href', `/contacts/${deal.main_contact_id}`)

  const stages = page.getByRole('radiogroup', { name: 'Stage' })
  await expect(stages.getByRole('radio')).toHaveText(STAGES.map((s) => stageName(s.id)))
  const qualified = stages.getByRole('radio', { name: 'Qualified' })
  await expect(qualified).toHaveAttribute('aria-checked', 'true')
  await expect(qualified).toHaveAttribute('tabindex', '0')

  // The arrows only move the focus. Space changes the stage.
  await qualified.focus()
  await page.keyboard.press('ArrowRight')
  const proposal = stages.getByRole('radio', { name: 'Proposal' })
  await expect(proposal).toBeFocused()
  await expect(qualified).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Space')
  await expect(proposal).toHaveAttribute('aria-checked', 'true')
  await expect(toast(page, 'Moved to Proposal')).toBeVisible()
  await expect(details).toContainText('50%')
  await expect(details).toContainText('usual for Proposal')
  await expect.poll(async () => (await getJson<Deal>(request, `/api/deals/${deal.id}`)).stage).toBe('proposal')
})
