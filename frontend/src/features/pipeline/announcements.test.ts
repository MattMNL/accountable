import { describe, expect, it } from 'vitest'
import { cancelled, dropped, movedOver, pickedUp } from './announcements'

describe('announcements', () => {
  it('say where the card is at each step (PIPE-4)', () => {
    const spot = { name: 'Northwind renewal', stage: 'proposal', position: 3, count: 12 } as const
    expect(pickedUp(spot)).toBe('Picked up Northwind renewal. Proposal, position 3 of 12.')
    expect(movedOver({ ...spot, stage: 'negotiation', position: 1, count: 7 })).toBe('Negotiation, position 1 of 7.')
    expect(dropped({ ...spot, stage: 'won', position: 1, count: 5 })).toBe('Dropped Northwind renewal. Won, position 1 of 5.')
    expect(cancelled(spot)).toBe('Cancelled. Northwind renewal is back in Proposal, position 3 of 12.')
  })
})
