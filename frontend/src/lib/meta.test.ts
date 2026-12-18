// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { ActivityType, StageId, StatusId } from '../api/types'
import { activityTypeName, isOpenStage, stageName, statusName, usualProbability } from './meta'

describe('the fixed lists', () => {
  it('name the stages, statuses and activity types', () => {
    expect(stageName('negotiation')).toBe('Negotiation')
    expect(statusName('customer')).toBe('Customer')
    expect(activityTypeName('meeting')).toBe('Meeting')
  })

  it('give each stage its usual probability, and say which are open', () => {
    expect(usualProbability('proposal')).toBe(50)
    expect(usualProbability('won')).toBe(100)
    expect(isOpenStage('qualified')).toBe(true)
    expect(isOpenStage('lost')).toBe(false)
  })

  it('fall back to the id itself for a value the lists do not know', () => {
    expect(stageName('archived' as StageId)).toBe('archived')
    expect(usualProbability('archived' as StageId)).toBe(0)
    expect(statusName('former' as StatusId)).toBe('former')
    expect(activityTypeName('letter' as ActivityType)).toBe('letter')
  })
})
