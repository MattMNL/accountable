import { describe, expect, it } from 'vitest'
import { t } from '../../lib/language'
import { makeContact, makeDeal } from '../../test/records'
import type { Contact } from '../api/types'
import { matchesStage, matchesStatus, stageFilterOptions, statusFilterOptions } from './filters'

describe('the filter buttons', () => {
  const contacts: Contact[] = [
    makeContact({ id: 1, status: 'lead' }),
    makeContact({ id: 2, status: 'lead' }),
    makeContact({ id: 3, status: 'customer' }),
  ]

  it('counts contacts by status', () => {
    expect(statusFilterOptions(contacts, t)).toEqual([
      { id: 'all', label: 'All', count: 3 },
      { id: 'lead', label: 'Lead', count: 2 },
      { id: 'qualified', label: 'Qualified', count: 0 },
      { id: 'customer', label: 'Customer', count: 1 },
    ])
    expect(contacts.filter((c) => matchesStatus(c, 'lead'))).toHaveLength(2)
    expect(contacts.filter((c) => matchesStatus(c, 'all'))).toHaveLength(3)
  })

  it('counts deals by stage, with Open for the four open stages', () => {
    const deals = [
      makeDeal({ id: 1, stage: 'new' }),
      makeDeal({ id: 2, stage: 'proposal' }),
      makeDeal({ id: 3, stage: 'proposal' }),
      makeDeal({ id: 4, stage: 'won' }),
      makeDeal({ id: 5, stage: 'lost' }),
    ]
    const counts = Object.fromEntries(stageFilterOptions(deals, t).map((o) => [o.id, o.count]))
    expect(counts).toEqual({ all: 5, open: 3, new: 1, qualified: 0, proposal: 2, negotiation: 0, won: 1, lost: 1 })
    expect(stageFilterOptions(deals, t).map((o) => o.label)).toEqual([
      'All',
      'Open',
      'New',
      'Qualified',
      'Proposal',
      'Negotiation',
      'Won',
      'Lost',
    ])
    expect(deals.filter((d) => matchesStage(d, 'open')).map((d) => d.id)).toEqual([1, 2, 3])
    expect(deals.filter((d) => matchesStage(d, 'won')).map((d) => d.id)).toEqual([4])
  })
})
