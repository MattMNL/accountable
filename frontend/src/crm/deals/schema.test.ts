// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { problemText } from '../../lib/problems'
import { makeDeal } from '../../test/records'
import { dealDefaults, dealSchema, defaultCloseDate, editedDealPayload, newDealPayload } from './schema'

const VALID = {
  name: 'Pilot project',
  organization_id: '3',
  main_contact_id: '',
  stage: 'new',
  value: '48500',
  probability: '',
  close_date: '2027-01-14',
}

function errors(values: Record<string, string>): Record<string, string> {
  const result = dealSchema.safeParse({ ...VALID, ...values })
  if (result.success) return {}
  return Object.fromEntries(result.error.issues.map((issue) => [issue.path.join('.'), problemText(issue.message)]))
}

describe('the deal form', () => {
  it('needs a name, an organization, a value and a close date', () => {
    expect(errors({ name: '' })).toEqual({ name: 'Enter a name.' })
    expect(errors({ organization_id: '' })).toEqual({ organization_id: 'Choose an organization.' })
    expect(errors({ value: '' })).toEqual({ value: 'Enter a whole number of dollars from $0 to $100,000,000.' })
    expect(errors({ close_date: '' })).toEqual({ close_date: 'Enter a date.' })
  })

  it('takes whole dollars from $0 to $100,000,000', () => {
    expect(errors({ value: '0' })).toEqual({})
    expect(errors({ value: '$100,000,000' })).toEqual({})
    expect(errors({ value: '100000001' })).toEqual({ value: 'Enter a whole number of dollars from $0 to $100,000,000.' })
    expect(errors({ value: '12.50' })).toEqual({ value: 'Enter a whole number of dollars from $0 to $100,000,000.' })
    expect(dealSchema.parse({ ...VALID, value: '$48,500' }).value).toBe(48500)
  })

  it('takes a whole percentage, or none for the usual one', () => {
    expect(errors({ probability: '101' })).toEqual({ probability: 'Enter a whole percentage from 0 to 100.' })
    expect(errors({ probability: 'most' })).toEqual({ probability: 'Enter a whole percentage from 0 to 100.' })
    expect(dealSchema.parse({ ...VALID, probability: '35' }).probability).toBe(35)
    expect(dealSchema.parse({ ...VALID, probability: '35%' }).probability).toBe(35)
    expect(dealSchema.parse(VALID).probability).toBeNull()
  })

  it('never sends a probability on Won or Lost', () => {
    expect(dealSchema.parse({ ...VALID, stage: 'won', probability: '35' }).probability).toBeNull()
  })

  it('takes a stage only from the list', () => {
    expect(errors({ stage: 'maybe' })).toEqual({ stage: 'Choose one from the list.' })
  })

  it('closes a new deal in 30 days, or today on Won and Lost', () => {
    expect(defaultCloseDate('new', '2026-12-15')).toBe('2027-01-14')
    expect(defaultCloseDate('won', '2026-12-15')).toBe('2026-12-15')
  })

  it('sends a probability for a new deal only when one was set', () => {
    expect(newDealPayload(dealSchema.parse(VALID))).not.toHaveProperty('probability')
    expect(newDealPayload(dealSchema.parse({ ...VALID, probability: '40' }))).toHaveProperty('probability', 40)
  })

  it('sends only what an edit changed', () => {
    const deal = makeDeal({ stage: 'proposal', probability: 35, probability_by_hand: true })
    const input = dealDefaults(deal)
    expect(input.probability).toBe('35')
    const moved = dealSchema.parse({ ...input, stage: 'negotiation' })
    expect(editedDealPayload(moved, { stage: true })).toEqual({ stage: 'negotiation' })
    const cleared = dealSchema.parse({ ...input, probability: '' })
    expect(editedDealPayload(cleared, { probability: true })).toEqual({ probability: null })
    const won = dealSchema.parse({ ...input, stage: 'won', probability: '80' })
    expect(editedDealPayload(won, { stage: true, probability: true })).toEqual({ stage: 'won' })
  })
})
