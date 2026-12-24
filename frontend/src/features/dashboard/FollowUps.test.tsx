import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Dashboard, FollowUp } from '../../api/types'
import { serveApi } from '../../test/fetch'
import { chooseLanguage } from '../../test/language'
import { renderWithProviders } from '../../test/render'
import { useFollowUps } from './api'
import { FollowUps } from './FollowUps'

afterEach(() => vi.unstubAllGlobals())

const TODAY = '2026-12-15'

function followUp(id: number, due: string, description: string, overdue: boolean): FollowUp {
  return {
    id,
    type: 'call',
    description,
    follow_up_on: due,
    done: false,
    is_overdue: overdue,
    record: { kind: 'deal', id: 40 + id, name: `Deal ${id}` },
    organization: { kind: 'organization', id: 7, name: 'Halcyon Bank' },
  }
}

// As the server sends them: soonest first.
const ITEMS = [
  followUp(1, '2026-12-11', 'Call Aisha about the revised support terms', true),
  followUp(2, '2026-12-15', 'Final terms review with Julia', false),
  followUp(3, '2026-12-17', 'Send Ravi the revised licence quote', false),
]

function dashboard(items: FollowUp[]): Dashboard {
  return {
    today: TODAY,
    figures: {
      open_value: 0,
      open_count: 0,
      expected: 0,
      won_this_month_value: 0,
      won_this_month_count: 0,
      won_last_month_value: 0,
      won_last_month_count: 0,
      follow_ups_overdue: items.filter((f) => f.is_overdue).length,
      follow_ups_due: items.filter((f) => !f.is_overdue).length,
    },
    months: [],
    stages: [],
    funnel: [],
    follow_ups: items,
    recent: [],
    late_count: 0,
  }
}

function Harness({ data }: { data: Dashboard }) {
  const state = useFollowUps(data)
  return <FollowUps {...state} today={data.today} />
}

function rows() {
  return within(screen.getByRole('region', { name: 'Follow-ups' })).getAllByRole('listitem')
}

describe('FollowUps', () => {
  it("lists them soonest first, with the overdue ones and today's marked", () => {
    renderWithProviders(<Harness data={dashboard(ITEMS)} />)
    const [overdue, today, later] = rows()
    expect(rows().map((row) => row.querySelector('p')?.textContent)).toEqual(ITEMS.map((f) => f.description))
    expect(within(overdue!).getByText('Overdue')).toBeInTheDocument()
    expect(within(overdue!).getByText('Due Dec 11')).toBeInTheDocument()
    expect(within(today!).getByText('Today')).toBeInTheDocument()
    expect(within(later!).queryByText(/Overdue|Today/)).toBeNull()
    expect(within(overdue!).getByRole('link', { name: 'Deal 1' })).toHaveAttribute('href', '/deals/41')
    expect(screen.getByText('1 overdue · 2 due in the next 7 days, soonest first')).toBeInTheDocument()
  })

  it('strikes one through with Mark done, and brings it back with Undo', async () => {
    const fetch = serveApi((_url, init) => (init?.method === 'PATCH' ? { body: { id: 1 } } : undefined))
    const user = userEvent.setup()
    const { rerender } = renderWithProviders(<Harness data={dashboard(ITEMS)} />)
    const first = () => rows()[0]!

    await user.click(within(first()).getByRole('button', { name: 'Mark done' }))
    expect(first()).toHaveClass('done')
    expect(within(first()).getByText('Done')).toBeInTheDocument()
    expect(within(first()).queryByText('Overdue')).toBeNull()
    expect(within(first()).getByRole('button', { name: 'Undo' })).toHaveAccessibleDescription(ITEMS[0]!.description)
    expect(screen.getByText('0 overdue · 2 due in the next 7 days, soonest first')).toBeInTheDocument()
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        '/api/activities/1',
        expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ done: true }) }),
      ),
    )

    // The server leaves it out once it's done. It stays here, in its place, until the next visit.
    rerender(<Harness data={dashboard(ITEMS.slice(1))} />)
    expect(rows()).toHaveLength(3)
    expect(first()).toHaveClass('done')
    expect(screen.getByText('0 overdue · 2 due in the next 7 days, soonest first')).toBeInTheDocument()

    await user.click(within(first()).getByRole('button', { name: 'Undo' }))
    expect(first()).not.toHaveClass('done')
    expect(within(first()).getByText('Overdue')).toBeInTheDocument()
    expect(within(first()).getByRole('button', { name: 'Mark done' })).toBeInTheDocument()
    expect(screen.getByText('1 overdue · 2 due in the next 7 days, soonest first')).toBeInTheDocument()
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith('/api/activities/1', expect.objectContaining({ body: JSON.stringify({ done: false }) })),
    )
  })

  it('puts it back and says so when the save fails', async () => {
    serveApi((_url, init) => (init?.method === 'PATCH' ? { status: 500, body: { detail: 'Something went wrong.' } } : undefined))
    const user = userEvent.setup()
    renderWithProviders(<Harness data={dashboard(ITEMS)} />)
    await user.click(within(rows()[0]!).getByRole('button', { name: 'Mark done' }))
    await waitFor(() => expect(rows()[0]).not.toHaveClass('done'))
    expect(await screen.findByText(/^Couldn't save that follow-up\./)).toBeInTheDocument()
    expect(screen.getByText('1 overdue · 2 due in the next 7 days, soonest first')).toBeInTheDocument()
  })

  it('says when there is nothing to follow up', () => {
    renderWithProviders(<Harness data={dashboard([])} />)
    expect(screen.getByText('Nothing to follow up in the next 7 days.')).toBeInTheDocument()
  })

  it('agrees with the number that is overdue in Spanish', () => {
    renderWithProviders(<Harness data={dashboard(ITEMS)} />)
    chooseLanguage('es')
    expect(screen.getByText('1 vencido · 2 en los próximos 7 días, los más próximos primero')).toBeInTheDocument()
    const first = within(within(screen.getByRole('region', { name: 'Seguimientos' })).getAllByRole('listitem')[0]!)
    expect(first.getByText('Para el 11 dic')).toBeInTheDocument()
    expect(first.getByRole('button', { name: 'Marcar como hecho' })).toBeInTheDocument()
  })
})
