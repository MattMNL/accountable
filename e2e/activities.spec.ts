import { addDaysISO, formatDate, todayISO } from '../frontend/src/lib/dates'
import { getJson, statusOf, type Contact, type Deal, type TimelinePage } from './support/api'
import { expect, reseed, test, toast } from './support/fixtures'

test.beforeAll(() => reseed())

function timelineEntries(page: import('@playwright/test').Page) {
  return page.getByRole('list', { name: 'Timeline entries' }).locator(':scope > li')
}

async function someContact(request: Parameters<typeof getJson>[0], test: (c: Contact) => boolean = () => true) {
  return (await getJson<Contact[]>(request, '/api/contacts')).find((c) => c.organization_id && test(c))!
}

test('log a note, a call, an email and a meeting on a contact, newest first; Ctrl+Enter saves', async ({ page, request }) => {
  const contact = await someContact(request)
  await page.goto(`/contacts/${contact.id}`)
  const form = page.getByRole('form', { name: 'Log activity' })
  const description = form.getByLabel('Description')
  const logged: string[] = []

  for (const [index, type] of ['Note', 'Call', 'Email', 'Meeting'].entries()) {
    await form.getByRole('radio', { name: type }).check()
    const text = `${type} with ${contact.first_name} about the pricing review`
    await description.fill(text)
    if (index === 0) await form.getByRole('button', { name: 'Log activity' }).click()
    else await description.press('Control+Enter')
    logged.unshift(text)
    await expect(timelineEntries(page).first()).toContainText(text)
    await expect(timelineEntries(page).first()).toContainText(type)
    // Ready for the next one: empty, with the focus back on the description.
    await expect(description).toHaveValue('')
    await expect(description).toBeFocused()
  }
  await expect(toast(page, 'Activity logged').first()).toBeVisible()

  for (const [index, text] of logged.entries()) await expect(timelineEntries(page).nth(index)).toContainText(text)
  const timeline = await getJson<TimelinePage>(request, `/api/contacts/${contact.id}/timeline`)
  expect(timeline.entries.slice(0, 4).map((e) => e.type)).toEqual(['meeting', 'email', 'call', 'note'])
  expect(timeline.entries.slice(0, 4).every((e) => e.record.kind === 'contact' && e.record.id === contact.id)).toBe(true)

  // An empty description is refused.
  await form.getByRole('button', { name: 'Log activity' }).click()
  await expect(description).toHaveAccessibleDescription('Enter a description.')
})

test("a deal's activities and stage changes show on its timeline, and its activities on the main contact's", async ({ page, request }) => {
  const deal = (await getJson<Deal[]>(request, '/api/deals')).find((d) => d.stage === 'qualified' && d.main_contact_id)!
  await page.goto(`/deals/${deal.id}`)
  const form = page.getByRole('form', { name: 'Log activity' })
  await form.getByRole('radio', { name: 'Call' }).check()
  await form.getByLabel('Description').fill('Walked through the proposal outline')
  await form.getByLabel('Description').press('Control+Enter')
  await expect(timelineEntries(page).first()).toContainText('Walked through the proposal outline')

  await page.getByRole('radiogroup', { name: 'Stage' }).getByRole('radio', { name: 'Proposal' }).click()
  await expect(toast(page, 'Moved to Proposal')).toBeVisible()
  const moved = timelineEntries(page).first()
  await expect(moved).toContainText('Moved from Qualified to Proposal')
  // Entries the app makes can't be edited or deleted.
  await expect(moved.getByRole('button', { name: /edit|delete/i })).toHaveCount(0)
  await expect(timelineEntries(page).nth(1).getByRole('button', { name: 'Edit this call' })).toBeVisible()
  await expect(timelineEntries(page).nth(1).getByRole('button', { name: 'Delete this call' })).toBeVisible()

  // On the main contact's timeline it names the deal; the stage change isn't there.
  await page.goto(`/contacts/${deal.main_contact_id}`)
  const call = timelineEntries(page).filter({ hasText: 'Walked through the proposal outline' })
  await expect(call.getByRole('link', { name: deal.name })).toHaveAttribute('href', `/deals/${deal.id}`)
  await expect(call).toContainText('on deal')
  await expect(page.getByRole('list', { name: 'Timeline entries' })).not.toContainText('Moved from Qualified to Proposal')
})

test('winning a deal makes its main contact a customer', async ({ page, request }) => {
  const contacts = await getJson<Contact[]>(request, '/api/contacts')
  const statusOfContact = (deal: Deal) => contacts.find((c) => c.id === deal.main_contact_id)?.status
  const deal = (await getJson<Deal[]>(request, '/api/deals')).find(
    (d) => ['new', 'qualified', 'proposal', 'negotiation'].includes(d.stage) && ['lead', 'qualified'].includes(statusOfContact(d) ?? ''),
  )!
  const was = statusOfContact(deal) === 'lead' ? 'Lead' : 'Qualified'
  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('radiogroup', { name: 'Stage' }).getByRole('radio', { name: 'Won' }).click()
  await expect(toast(page, 'Moved to Won')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Details' })).toContainText(formatDate(todayISO()))

  await page.goto(`/contacts/${deal.main_contact_id}`)
  await expect(page.getByRole('main').getByText('Customer', { exact: true }).first()).toBeVisible()
  await expect(timelineEntries(page).first()).toContainText(`Status changed from ${was} to Customer`)
})

test('a follow-up is marked done, and back, from the timeline', async ({ page, request }) => {
  const contact = await someContact(request)
  const due = addDaysISO(todayISO(), 3)
  await page.goto(`/contacts/${contact.id}`)
  const form = page.getByRole('form', { name: 'Log activity' })
  await form.getByRole('radio', { name: 'Call' }).check()
  await form.getByLabel('Description').fill('Call back about the contract draft')
  await form.getByLabel('Follow up on').fill(due)
  await form.getByLabel('Description').press('Control+Enter')

  const entry = timelineEntries(page).first()
  await expect(entry).toContainText('Call back about the contract draft')
  await expect(entry).toContainText(`Follow up ${formatDate(due)}`)
  const done = entry.getByRole('checkbox', { name: 'Done' })
  await expect(done).not.toBeChecked()
  const id = (await getJson<TimelinePage>(request, `/api/contacts/${contact.id}/timeline`)).entries[0]!.id

  await done.click()
  await expect(done).toBeChecked()
  await expect.poll(async () => (await getJson<{ done: boolean }>(request, `/api/activities/${id}`)).done).toBe(true)
  await done.click()
  await expect(done).not.toBeChecked()
  await expect.poll(async () => (await getJson<{ done: boolean }>(request, `/api/activities/${id}`)).done).toBe(false)
})

test('an activity is edited and deleted; one in the future reads "Upcoming"', async ({ page, request }) => {
  const contact = await someContact(request)
  const tomorrow = addDaysISO(todayISO(), 1)
  await page.goto(`/contacts/${contact.id}`)
  const form = page.getByRole('form', { name: 'Log activity' })
  await form.getByRole('radio', { name: 'Meeting' }).check()
  await form.getByLabel('Description').fill('Quarterly review at their office')
  await form.getByLabel('When').fill(`${tomorrow}T10:00`)
  await form.getByRole('button', { name: 'Log activity' }).click()

  const entry = timelineEntries(page).filter({ hasText: 'Quarterly review at their office' })
  await expect(entry).toContainText('Upcoming')
  await expect(entry).toContainText('10:00 AM')
  // In the future, so it comes first.
  await expect(timelineEntries(page).first()).toContainText('Quarterly review at their office')

  await entry.getByRole('button', { name: 'Edit this meeting' }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit meeting' })
  await expect(dialog.getByLabel('When')).toHaveValue(`${tomorrow}T10:00`)
  await dialog.getByLabel('Description').fill('Quarterly review, moved to video')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(toast(page, 'Activity saved')).toBeVisible()
  const edited = timelineEntries(page).filter({ hasText: 'Quarterly review, moved to video' })
  await expect(edited).toContainText('Upcoming')
  const id = (await getJson<TimelinePage>(request, `/api/contacts/${contact.id}/timeline`)).entries[0]!.id

  await edited.getByRole('button', { name: 'Delete this meeting' }).click()
  const confirm = page.getByRole('alertdialog', { name: 'Delete this meeting?' })
  await expect(confirm.getByRole('paragraph')).toHaveText(["You can't undo this."])
  await confirm.getByRole('button', { name: 'Delete activity' }).click()
  await expect(toast(page, 'Activity deleted')).toBeVisible()
  await expect(edited).toHaveCount(0)
  expect(await statusOf(request, `/api/activities/${id}`)).toBe(404)
})

test('a timeline shows 50 entries, then "Show more" brings the rest', async ({ page, request }) => {
  const contact = await someContact(request)
  const before = await getJson<TimelinePage>(request, `/api/contacts/${contact.id}/timeline?limit=200`)
  for (let i = 1; i <= 52; i++) {
    const response = await request.post('/api/activities', {
      data: {
        type: 'note',
        description: `Bulk note ${i}`,
        contact_id: contact.id,
        occurred_at: `2026-01-01T09:${String(i).padStart(2, '0')}:00Z`,
      },
    })
    expect(response.status()).toBe(201)
  }
  const total = before.entries.length + 52
  await page.goto(`/contacts/${contact.id}`)
  await expect(timelineEntries(page)).toHaveCount(50)
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(timelineEntries(page)).toHaveCount(Math.min(total, 100))
  if (total <= 100) await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0)
})
