// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { problemText } from '../../lib/problems'
import { activitySchema } from './schema'

const VALID = { type: 'call', description: 'Call Grace about the renewal', occurred_at: '2026-12-15T15:30', follow_up_on: '' }

function errors(values: Record<string, string>): Record<string, string> {
  const result = activitySchema.safeParse({ ...VALID, ...values })
  if (result.success) return {}
  return Object.fromEntries(result.error.issues.map((issue) => [issue.path.join('.'), problemText(issue.message)]))
}

describe('the activity form', () => {
  it('takes a type only from the list', () => {
    expect(errors({ type: 'lunch' })).toEqual({ type: 'Choose one from the list.' })
    for (const type of ['note', 'call', 'email', 'meeting']) expect(errors({ type })).toEqual({})
  })

  it('needs a description of at most 5,000 characters', () => {
    expect(errors({ description: ' ' })).toEqual({ description: 'Enter a description.' })
    expect(errors({ description: 'x'.repeat(5001) })).toEqual({ description: 'Use 5,000 characters or fewer.' })
  })

  it('needs when it happened', () => {
    expect(errors({ occurred_at: '' })).toEqual({ occurred_at: 'Enter a date and time.' })
    expect(errors({ occurred_at: 'soon' })).toEqual({ occurred_at: 'Enter a date and time.' })
  })

  it('takes an optional follow-up date', () => {
    expect(errors({ follow_up_on: '2026-12-18' })).toEqual({})
    expect(errors({ follow_up_on: '18/12' })).toEqual({ follow_up_on: 'Enter a date.' })
    expect(activitySchema.parse(VALID).follow_up_on).toBeNull()
  })

  it('sends the time in UTC', () => {
    expect(activitySchema.parse(VALID).occurred_at).toMatch(/^2026-12-1\dT\d\d:30:00Z$/)
  })
})
