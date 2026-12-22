import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { TimelineEntry } from '../../api/types'
import { formatAgo, formatFullMoment } from '../../lib/dates'
import { renderWithProviders } from '../../test/render'
import { RecentActivity } from './RecentActivity'

const RECORDED = '2026-12-15T10:05:00Z'

function entry(overrides: Partial<TimelineEntry>): TimelineEntry {
  return {
    key: 'activity-1',
    kind: 'activity',
    id: 1,
    type: 'call',
    description: 'Called Grace about the renewal',
    from_value: null,
    to_value: null,
    occurred_at: RECORDED,
    recorded_at: RECORDED,
    follow_up_on: null,
    done: false,
    is_overdue: false,
    is_upcoming: false,
    editable: true,
    by_name: 'Sample data',
    record: { kind: 'deal', id: 41, name: 'Annual platform subscription' },
    organization: { kind: 'organization', id: 7, name: 'Halcyon Bank' },
    ...overrides,
  }
}

const ENTRIES = [
  entry({}),
  entry({ key: 'stage-2', kind: 'stage_changed', id: 2, type: null, description: null, from_value: 'proposal', to_value: 'negotiation' }),
  entry({
    key: 'status-3',
    kind: 'status_changed',
    id: 3,
    type: null,
    description: null,
    from_value: 'lead',
    to_value: 'qualified',
    record: { kind: 'contact', id: 12, name: 'Grace Liu' },
  }),
  entry({
    key: 'activity-4',
    id: 4,
    type: 'note',
    description: 'Sent the security questionnaire',
    record: { kind: 'organization', id: 7, name: 'Halcyon Bank' },
    organization: null,
  }),
]

function items() {
  return within(screen.getByRole('region', { name: 'Recent activity' })).getAllByRole('listitem')
}

describe('RecentActivity', () => {
  it('lists each entry with what happened and the record it happened to, linked', () => {
    renderWithProviders(<RecentActivity entries={ENTRIES} />)
    const [call, stage, status, note] = items()
    expect(call).toHaveTextContent('Called Grace about the renewal')
    expect(call).toHaveTextContent('Deal Annual platform subscription · Halcyon Bank')
    expect(within(call!).getByRole('link', { name: 'Annual platform subscription' })).toHaveAttribute('href', '/deals/41')
    expect(stage).toHaveTextContent('Moved from Proposal to Negotiation')
    expect(status).toHaveTextContent('Status changed from Lead to Qualified')
    expect(within(status!).getByRole('link', { name: 'Grace Liu' })).toHaveAttribute('href', '/contacts/12')
    expect(note).toHaveTextContent('Sent the security questionnaire')
    expect(note).toHaveTextContent('Organization Halcyon Bank')
    expect(note).not.toHaveTextContent('·')
  })

  it('says how long ago each entry was recorded, and gives the full date and time on hover', async () => {
    const user = userEvent.setup()
    renderWithProviders(<RecentActivity entries={[entry({})]} />)
    await user.hover(screen.getByText(formatAgo(RECORDED)))
    expect(await screen.findByRole('tooltip')).toHaveTextContent(formatFullMoment(RECORDED))
  })

  it('says when nothing has been logged yet', () => {
    renderWithProviders(<RecentActivity entries={[]} />)
    expect(within(screen.getByRole('region', { name: 'Recent activity' })).getByText('Nothing logged yet.')).toBeInTheDocument()
  })
})
