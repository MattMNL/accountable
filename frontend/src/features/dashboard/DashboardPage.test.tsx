import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Dashboard } from '../../api/types'
import { serveApi } from '../../test/fetch'
import { renderWithProviders } from '../../test/render'
import { DashboardPage } from './DashboardPage'

afterEach(() => vi.unstubAllGlobals())

function dashboard(openValue: number): Dashboard {
  return {
    today: '2026-12-15',
    figures: {
      open_value: openValue,
      open_count: 2,
      expected: 12_250,
      won_this_month_value: 9_000,
      won_this_month_count: 1,
      won_last_month_value: 0,
      won_last_month_count: 0,
      follow_ups_overdue: 1,
      follow_ups_due: 0,
    },
    months: [
      { month: '2026-11', value: 0, count: 0 },
      { month: '2026-12', value: 9_000, count: 1 },
    ],
    stages: [
      { stage: 'new', count: 1, value: 20_000, expected: 2_000 },
      { stage: 'proposal', count: 1, value: 20_500, expected: 10_250 },
    ],
    funnel: [
      { stage: 'new', count: 3, value: 49_500, carried: null },
      { stage: 'won', count: 1, value: 9_000, carried: 18 },
    ],
    follow_ups: [
      {
        id: 5,
        type: 'call',
        description: 'Call Aisha about the revised support terms',
        follow_up_on: '2026-12-11',
        done: false,
        is_overdue: true,
        record: { kind: 'deal', id: 41, name: 'Support renewal' },
        organization: null,
      },
    ],
    recent: [],
    late_count: 0,
  }
}

function hero() {
  return screen.findByRole('region', { name: 'Key figures and revenue won' })
}

/** A fetch that answers when the test says so. An answer given before the request is made
 * waits for it, as the client first fetches the session's token. */
function heldFetch() {
  const requests: ((response: Response) => void)[] = []
  const answers: Response[] = []
  const fetch = vi.fn(
    () =>
      new Promise<Response>((resolve) => {
        const ready = answers.shift()
        if (ready) resolve(ready)
        else requests.push(resolve)
      }),
  )
  vi.stubGlobal('fetch', fetch)
  function answer(body: Dashboard) {
    const response = new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })
    const waiting = requests.shift()
    if (waiting) waiting(response)
    else answers.push(response)
  }
  return { fetch, answer }
}

describe('DashboardPage', () => {
  it('shows the key figures and every panel once the figures arrive', async () => {
    serveApi((url) => (url.endsWith('/api/dashboard') ? { body: dashboard(40_500) } : undefined))
    renderWithProviders(<DashboardPage />)
    expect(screen.getByRole('heading', { level: 1, name: /^Dashboard/ })).toBeInTheDocument()
    expect(within(await hero()).getByText('$40,500')).toBeInTheDocument()
    for (const name of [
      'Follow-ups',
      'Open pipeline by stage',
      'Deals won, last 12 months',
      'Funnel, deals added in the last 12 months',
      'Recent activity',
    ]) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument()
    }
    expect(screen.getByText('Call Aisha about the revised support terms')).toBeInTheDocument()
  })

  it('shows that it is loading while the figures are on their way', async () => {
    heldFetch()
    renderWithProviders(<DashboardPage />)
    expect(await screen.findByRole('status', { name: 'Loading the dashboard' })).toBeInTheDocument()
  })

  it("says the dashboard couldn't load, and why, when the server refuses", async () => {
    serveApi(() => ({ status: 500, body: { detail: 'The database is locked.' } }))
    renderWithProviders(<DashboardPage />)
    expect(await screen.findByText("Couldn't load the dashboard. The database is locked.")).toBeInTheDocument()
  })

  it('waits for new figures when opened again, instead of showing the ones from before (DASH-8)', async () => {
    const server = heldFetch()
    const { rerender } = renderWithProviders(<DashboardPage />)
    server.answer(dashboard(40_500))
    expect(within(await hero()).getByText('$40,500')).toBeInTheDocument()

    rerender(<p>Another page</p>)
    rerender(<DashboardPage />)
    expect(screen.queryByText('$40,500')).toBeNull()
    expect(await screen.findByRole('status', { name: 'Loading the dashboard' })).toBeInTheDocument()
    server.answer(dashboard(61_000))
    expect(within(await hero()).getByText('$61,000')).toBeInTheDocument()
    expect(server.fetch).toHaveBeenCalledTimes(2)
  })
})
