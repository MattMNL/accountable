import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addDaysISO, todayISO } from '../../lib/dates'
import type { RecordKind } from '../../lib/paths'
import { serveApi } from '../../test/fetch'
import { chooseLanguage } from '../../test/language'
import { renderWithProviders } from '../../test/render'
import type { TimelineEntry } from '../api/types'
import { useEarlyTimeline } from './api'
import { Timeline } from './Timeline'

afterEach(() => vi.unstubAllGlobals())

const GRACE = { kind: 'contact', id: 5, name: 'Grace Liu' } as const

function entry(overrides: Partial<TimelineEntry> = {}): TimelineEntry {
  const id = overrides.id ?? 1
  return {
    key: `activity-${id}`,
    kind: 'activity',
    id,
    type: 'call',
    description: 'Called Grace about the renewal',
    from_value: null,
    to_value: null,
    occurred_at: '2026-12-10T14:30:00Z',
    recorded_at: '2026-12-10T14:30:00Z',
    follow_up_on: null,
    done: false,
    is_overdue: false,
    is_upcoming: false,
    editable: true,
    by_name: 'Sample data',
    record: GRACE,
    organization: null,
    ...overrides,
  }
}

type Sent = { method: string; url: string; body: unknown }
type Refusal = { method: string; status: number; body: unknown }

/** A server holding one timeline. It keeps what the page changes, notes every request, and
 * refuses requests with `refuse.method` if asked to. */
function serveTimeline(start: TimelineEntry[], refuse?: Refusal): Sent[] {
  const sent: Sent[] = []
  let entries = [...start]
  serveApi((url, init) => {
    const method = init?.method ?? 'GET'
    const body: unknown = init?.body ? JSON.parse(String(init.body)) : undefined
    sent.push({ method, url, body })
    if (refuse?.method === method) return { status: refuse.status, body: refuse.body }
    const id = Number(url.split('/').pop())
    if (method === 'GET' && url.includes('/timeline')) return { body: { entries, next_before: null } }
    if (method === 'PATCH') {
      entries = entries.map((e) => (e.id === id ? overdueOrNot({ ...e, ...(body as Partial<TimelineEntry>) }) : e))
      return { body: {} }
    }
    if (method === 'DELETE') {
      entries = entries.filter((e) => e.id !== id)
      return { status: 204 }
    }
    if (method === 'POST') return { status: 201, body: {} }
    return undefined
  })
  return sent
}

/** As the server works it out: a follow-up not done whose date has passed is overdue. */
function overdueOrNot(e: TimelineEntry): TimelineEntry {
  return { ...e, is_overdue: !e.done && e.follow_up_on !== null && e.follow_up_on < todayISO() }
}

function sentWith(sent: Sent[], method: string): Sent[] {
  return sent.filter((request) => request.method === method)
}

function showTimeline(kind: RecordKind = 'contact', id = 5) {
  return renderWithProviders(<Timeline kind={kind} id={id} logOn={kind === 'organization' ? undefined : { contact_id: id }} />)
}

const BUSY = { status: 500, body: { detail: 'The database is busy.' } }

describe('a timeline', () => {
  it("describes each entry's Edit, Delete and Done by its own text, since their names are the same", async () => {
    serveTimeline([
      entry({ id: 1, description: 'Called Grace about the renewal', follow_up_on: '2026-12-20' }),
      entry({ id: 2, description: 'Called Grace about the invoice', follow_up_on: '2026-12-21' }),
    ])
    showTimeline()
    await screen.findByRole('list', { name: 'Timeline entries' })
    for (const [role, name] of [
      ['button', 'Edit this call'],
      ['button', 'Delete this call'],
      ['checkbox', 'Done'],
    ] as const) {
      const [first, second] = screen.getAllByRole(role, { name })
      expect(first).toHaveAccessibleDescription('Called Grace about the renewal')
      expect(second).toHaveAccessibleDescription('Called Grace about the invoice')
    }
  })

  it('shows each entry with what it says, and the record it is on when that is another record', async () => {
    serveTimeline([
      entry({ id: 1, description: 'Called Grace about the renewal' }),
      entry({
        id: 2,
        key: 'stage-2',
        kind: 'stage_changed',
        type: null,
        description: null,
        from_value: 'proposal',
        to_value: 'negotiation',
        editable: false,
        by_name: 'Dana Ortiz',
        record: { kind: 'deal', id: 40, name: 'Annual platform subscription' },
      }),
      entry({ id: 3, key: 'status-3', kind: 'status_changed', type: null, from_value: 'lead', to_value: 'qualified', editable: false }),
      entry({ id: 4, key: 'status-4', kind: 'status_changed', type: null, from_value: null, to_value: 'customer', editable: false }),
    ])
    showTimeline()
    const items = within(await screen.findByRole('list', { name: 'Timeline entries' })).getAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(items[0]).toHaveTextContent('Called Grace about the renewal')
    expect(items[0]).toHaveTextContent('Call')
    expect(items[1]).toHaveTextContent('Moved from Proposal to Negotiation')
    expect(items[1]).toHaveTextContent('Stage change')
    // Who made each entry (WHO-2).
    expect(items[0]).toHaveTextContent('by Sample data')
    expect(items[1]).toHaveTextContent('by Dana Ortiz')
    expect(within(items[1]!).getByRole('link', { name: 'Annual platform subscription' })).toHaveAttribute('href', '/deals/40')
    expect(items[2]).toHaveTextContent('Status changed from Lead to Qualified')
    expect(items[2]).toHaveTextContent('Status change')
    expect(items[3]).toHaveTextContent('Status changed to Customer')
    // Only logged activities can be edited or deleted, and Grace's own entries don't name her.
    expect(within(items[0]!).getByRole('button', { name: 'Edit this call' })).toBeInTheDocument()
    expect(within(items[1]!).queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument()
    expect(within(items[0]!).queryByRole('link')).not.toBeInTheDocument()
  })

  it('says so when nothing has been logged yet', async () => {
    serveTimeline([])
    showTimeline()
    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
  })

  it("says why when the timeline couldn't be loaded", async () => {
    serveTimeline([], { method: 'GET', ...BUSY })
    showTimeline()
    expect(await screen.findByText("Couldn't load the timeline. The database is busy.")).toBeInTheDocument()
  })

  it('shows the next entries with "Show more", until there are none left', async () => {
    const fetch = serveApi((url) =>
      url.includes('before=')
        ? { body: { entries: [entry({ id: 2, description: 'An older note' })], next_before: null } }
        : { body: { entries: [entry({ id: 1 })], next_before: '2026-12-01T00:00:00Z|7' } },
    )
    showTimeline()
    await screen.findByText('Called Grace about the renewal')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Show more' }))
    expect(await screen.findByText('An older note')).toBeInTheDocument()
    expect(String(fetch.mock.calls.at(-1)?.[0])).toBe('/api/contacts/5/timeline?limit=50&before=2026-12-01T00%3A00%3A00Z%7C7')
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
  })

  it("names the record each entry is on in an organization's timeline, which has no form to log on", async () => {
    serveTimeline([entry({ record: GRACE })])
    showTimeline('organization', 7)
    expect(await screen.findByRole('link', { name: 'Grace Liu' })).toHaveAttribute('href', '/contacts/5')
    expect(screen.getByText(/on contact/)).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Log activity' })).not.toBeInTheDocument()
  })
})

describe("a timeline's follow-ups", () => {
  it('are marked overdue, due today or upcoming', async () => {
    serveTimeline([
      entry({ id: 1, description: 'Late one', follow_up_on: '2026-12-01', is_overdue: true }),
      entry({ id: 2, description: 'Due today', follow_up_on: todayISO() }),
      entry({ id: 3, description: 'Done today', follow_up_on: todayISO(), done: true }),
      entry({ id: 4, description: 'Next week', occurred_at: `${addDaysISO(todayISO(), 7)}T10:00:00Z`, is_upcoming: true }),
    ])
    showTimeline()
    const items = within(await screen.findByRole('list', { name: 'Timeline entries' })).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Overdue')
    expect(items[1]).toHaveTextContent('Today')
    expect(items[2]).not.toHaveTextContent('Today')
    expect(within(items[2]!).getByRole('checkbox', { name: 'Done' })).toBeChecked()
    expect(items[3]).toHaveTextContent('Upcoming')
  })

  it('are saved as done when ticked, and stay ticked', async () => {
    const sent = serveTimeline([entry({ follow_up_on: todayISO() })])
    showTimeline()
    const done = await screen.findByRole('checkbox', { name: 'Done' })
    await userEvent.setup().click(done)
    expect(done).toBeChecked()
    await waitFor(() => expect(sentWith(sent, 'PATCH')).toEqual([{ method: 'PATCH', url: '/api/activities/1', body: { done: true } }]))
    await waitFor(() => expect(sentWith(sent, 'GET').length).toBeGreaterThan(1))
    expect(screen.getByRole('checkbox', { name: 'Done' })).toBeChecked()
  })

  it('show a follow-up whose date has passed as overdue again, at once, when it is unticked', async () => {
    const sent = serveTimeline([
      entry({ id: 1, follow_up_on: addDaysISO(todayISO(), -10), done: true }),
      entry({ id: 2, description: 'Another call' }),
    ])
    showTimeline()
    const done = await screen.findByRole('checkbox', { name: 'Done' })
    expect(screen.queryByText('Overdue')).not.toBeInTheDocument()
    await userEvent.setup().click(done)
    expect(await screen.findByText('Overdue')).toBeInTheDocument()
    expect(done).not.toBeChecked()
    await waitFor(() => expect(sentWith(sent, 'PATCH')[0]?.body).toEqual({ done: false }))
    expect(screen.getByText('Another call')).toBeInTheDocument()
  })

  it("go back to not done when ticking one couldn't be saved", async () => {
    const sent = serveTimeline([entry({ follow_up_on: '2026-12-01', is_overdue: true })], { method: 'PATCH', ...BUSY })
    showTimeline()
    await userEvent.setup().click(await screen.findByRole('checkbox', { name: 'Done' }))
    await waitFor(() => expect(sentWith(sent, 'PATCH')).toHaveLength(1))
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Done' })).not.toBeChecked())
    expect(screen.getByText('Overdue')).toBeInTheDocument()
  })
})

describe('logging an activity', () => {
  function logForm() {
    return within(screen.getByRole('form', { name: 'Log activity' }))
  }

  it('saves it on the contact as happening now, says so, and clears the form for the next one', async () => {
    const sent = serveTimeline([])
    showTimeline()
    const user = userEvent.setup()
    await user.click(logForm().getByRole('radio', { name: 'Meeting' }))
    await user.type(logForm().getByLabelText(/^Description/), 'Met Grace at the conference')
    await user.click(logForm().getByRole('button', { name: 'Log activity' }))
    expect(await screen.findByText('Activity logged')).toBeInTheDocument()
    const [post] = sentWith(sent, 'POST')
    expect(post?.url).toBe('/api/activities')
    expect(post?.body).toEqual({
      type: 'meeting',
      description: 'Met Grace at the conference',
      occurred_at: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/),
      follow_up_on: null,
      contact_id: 5,
    })
    const description = logForm().getByLabelText(/^Description/)
    expect(description).toHaveValue('')
    expect(description).toHaveFocus()
    // The next activity is likely to be of the same type.
    expect(logForm().getByRole('radio', { name: 'Meeting' })).toBeChecked()
  })

  it('saves the time and follow-up date typed in', async () => {
    const sent = serveTimeline([])
    showTimeline()
    const user = userEvent.setup()
    await user.type(logForm().getByLabelText(/^Description/), 'Sent the quote')
    fireEvent.change(logForm().getByLabelText(/^When/), { target: { value: '2026-12-01T09:15' } })
    fireEvent.change(logForm().getByLabelText('Follow up on'), { target: { value: '2026-12-20' } })
    await user.click(logForm().getByRole('button', { name: 'Log activity' }))
    await waitFor(() => expect(sentWith(sent, 'POST')).toHaveLength(1))
    expect(sentWith(sent, 'POST')[0]?.body).toMatchObject({
      type: 'note',
      occurred_at: new Date(2026, 11, 1, 9, 15).toISOString().replace('.000Z', 'Z'),
      follow_up_on: '2026-12-20',
    })
  })

  it('asks for a description before sending anything', async () => {
    const sent = serveTimeline([])
    showTimeline()
    await screen.findByText('Nothing logged yet.')
    await userEvent.setup().click(logForm().getByRole('button', { name: 'Log activity' }))
    expect(await logForm().findByText('Enter a description.')).toBeInTheDocument()
    expect(sentWith(sent, 'POST')).toHaveLength(0)
  })

  it('saves with Ctrl+Enter, and with ⌘+Enter, while a plain Enter starts a new line', async () => {
    const sent = serveTimeline([])
    showTimeline()
    const user = userEvent.setup()
    const description = logForm().getByLabelText(/^Description/)
    await user.type(description, 'First line{Enter}second line')
    expect(sentWith(sent, 'POST')).toHaveLength(0)
    await user.keyboard('{Control>}{Enter}{/Control}')
    await waitFor(() => expect(sentWith(sent, 'POST')).toHaveLength(1))
    expect(sentWith(sent, 'POST')[0]?.body).toMatchObject({ description: 'First line\nsecond line' })
    await screen.findByText('Activity logged')
    await user.type(logForm().getByLabelText(/^Description/), 'Another one')
    await user.keyboard('{Meta>}{Enter}{/Meta}')
    await waitFor(() => expect(sentWith(sent, 'POST')).toHaveLength(2))
  })

  it('names the shortcut with Ctrl, or with ⌘ on a Mac', () => {
    serveTimeline([])
    const { unmount } = showTimeline()
    expect(logForm().getByText('Ctrl+Enter saves')).toBeInTheDocument()
    unmount()
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
    showTimeline()
    expect(logForm().getByText('⌘+Enter saves')).toBeInTheDocument()
  })

  it("puts the server's error under its field, or above the button when it isn't about one", async () => {
    serveTimeline([], { method: 'POST', status: 422, body: { errors: { description: 'Use 5,000 characters or fewer.' } } })
    showTimeline()
    const user = userEvent.setup()
    await user.type(logForm().getByLabelText(/^Description/), 'A very long story')
    await user.click(logForm().getByRole('button', { name: 'Log activity' }))
    await waitFor(() => expect(logForm().getByLabelText(/^Description/)).toHaveAccessibleDescription('Use 5,000 characters or fewer.'))
  })

  it("says why it couldn't be saved, and keeps what was typed", async () => {
    serveTimeline([], { method: 'POST', ...BUSY })
    showTimeline()
    const user = userEvent.setup()
    await user.type(logForm().getByLabelText(/^Description/), 'Called Grace')
    await user.click(logForm().getByRole('button', { name: 'Log activity' }))
    expect(await logForm().findByRole('alert')).toHaveTextContent('The database is busy.')
    expect(logForm().getByLabelText(/^Description/)).toHaveValue('Called Grace')
  })
})

describe('editing an activity', () => {
  async function openEdit(start = [entry({ follow_up_on: '2026-12-20' })], refuse?: Refusal) {
    const sent = serveTimeline(start, refuse)
    showTimeline()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Edit this call' }))
    return { sent, user, dialog: within(screen.getByRole('dialog', { name: 'Edit call' })) }
  }

  it('starts from what was logged, sends only what changed, and says so', async () => {
    const { sent, user, dialog } = await openEdit()
    const description = dialog.getByLabelText(/^Description/)
    expect(description).toHaveValue('Called Grace about the renewal')
    expect(dialog.getByRole('radio', { name: 'Call' })).toBeChecked()
    expect(dialog.getByLabelText('Follow up on')).toHaveValue('2026-12-20')
    await user.clear(description)
    await user.type(description, 'Called Grace about the two-year renewal')
    await user.click(dialog.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Activity saved')).toBeInTheDocument()
    expect(sentWith(sent, 'PATCH')).toEqual([
      { method: 'PATCH', url: '/api/activities/1', body: { description: 'Called Grace about the two-year renewal' } },
    ])
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('sends nothing when nothing changed, and closes', async () => {
    const { sent, user, dialog } = await openEdit([entry()])
    expect(dialog.getByLabelText('Follow up on')).toHaveValue('')
    await user.click(dialog.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Activity saved')).toBeInTheDocument()
    expect(sentWith(sent, 'PATCH')).toHaveLength(0)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it("says why a change couldn't be saved, and stays open", async () => {
    const { user, dialog } = await openEdit(undefined, { method: 'PATCH', ...BUSY })
    await user.type(dialog.getByLabelText(/^Description/), ' again')
    await user.click(dialog.getByRole('button', { name: 'Save' }))
    expect(await dialog.findByRole('alert')).toHaveTextContent('The database is busy.')
    expect(screen.getByRole('dialog', { name: 'Edit call' })).toBeInTheDocument()
  })

  it('closes with Cancel without saving', async () => {
    const { sent, user, dialog } = await openEdit()
    await user.type(dialog.getByLabelText(/^Description/), ' again')
    await user.click(dialog.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sentWith(sent, 'PATCH')).toHaveLength(0)
  })
})

describe('deleting an activity', () => {
  it('asks first, then deletes it and says so', async () => {
    const sent = serveTimeline([entry()])
    showTimeline()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Delete this call' }))
    const question = within(screen.getByRole('alertdialog', { name: 'Delete this call?' }))
    await user.click(question.getByRole('button', { name: 'Delete activity' }))
    expect(await screen.findByText('Activity deleted')).toBeInTheDocument()
    expect(sentWith(sent, 'DELETE')).toEqual([{ method: 'DELETE', url: '/api/activities/1', body: undefined }])
    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
  })

  it('keeps it when the question is cancelled', async () => {
    const sent = serveTimeline([entry()])
    showTimeline()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Delete this call' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(sentWith(sent, 'DELETE')).toHaveLength(0)
    expect(screen.getByText('Called Grace about the renewal')).toBeInTheDocument()
  })
})

describe('the timeline in another language', () => {
  it('changes language with a half-written activity still there (LANG-2)', async () => {
    serveTimeline([])
    showTimeline()
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText(/^Description/), 'Called about the')
    chooseLanguage('nl')
    expect(screen.getByLabelText(/^Beschrijving/)).toHaveValue('Called about the')
    expect(screen.getByRole('button', { name: 'Activiteit vastleggen' })).toBeInTheDocument()
    expect(screen.getByText('Nog niets vastgelegd.')).toBeInTheDocument()
  })

  it('says what each entry is, its changes and the record it is about, whatever that is called', async () => {
    const acme = { kind: 'deal', id: 7, name: 'A <b> & Co' } as const
    serveTimeline([
      entry({ id: 1, record: acme, follow_up_on: '2027-01-05' }),
      entry({
        id: 2,
        key: 'stage-2',
        kind: 'stage_changed',
        type: null,
        from_value: 'proposal',
        to_value: 'won',
        editable: false,
        record: acme,
      }),
      entry({ id: 3, key: 'status-3', kind: 'status_changed', type: null, from_value: 'lead', to_value: 'customer', editable: false }),
    ])
    showTimeline()
    await screen.findByText('Called Grace about the renewal')
    chooseLanguage('nl')
    const [call, stage, status] = within(screen.getByRole('list', { name: 'Items op de tijdlijn' })).getAllByRole('listitem')
    expect(call).toHaveTextContent('Gesprek')
    expect(call).toHaveTextContent('bij deal A <b> & Co')
    expect(within(call!).getByRole('link', { name: 'A <b> & Co' })).toHaveAttribute('href', '/deals/7')
    expect(call).toHaveTextContent('Vervolgactie op 5 jan 2027')
    expect(stage).toHaveTextContent('Verplaatst van Offerte naar Gewonnen')
    expect(status).toHaveTextContent('Status gewijzigd van Lead naar Klant')
    expect(screen.getByRole('button', { name: 'Dit gesprek bewerken' })).toBeInTheDocument()
  })
})

describe('a timeline that its page asked for early (PERF-4)', () => {
  it('is drawn when it arrives and when it changes, without the page being drawn again', async () => {
    let done = false
    const fetch = serveApi((url, init) => {
      if (init?.method === 'PATCH') done = true
      return url.includes('/timeline')
        ? { body: { entries: [entry({ follow_up_on: todayISO(), done })], next_before: null } }
        : { body: {} }
    })
    const drawn = vi.fn()
    function Page() {
      useEarlyTimeline('contact', 5)
      drawn()
      return <Timeline kind="contact" id={5} />
    }
    renderWithProviders(<Page />)
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Done' }))
    await waitFor(() => expect(fetch.mock.calls.filter(([url]) => String(url).includes('/timeline'))).toHaveLength(2))
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Done' })).toBeChecked())
    expect(drawn).toHaveBeenCalledTimes(1)
  })
})
