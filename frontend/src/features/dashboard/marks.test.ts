// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { FollowUp } from '../../api/types'
import { followUpCounts, followUpList, withMark, type Marks } from './marks'

function followUp(id: number, due: string, overdue = false): FollowUp {
  return {
    id,
    type: 'call',
    description: `Follow-up ${id}`,
    follow_up_on: due,
    done: false,
    is_overdue: overdue,
    record: { kind: 'deal', id: 1, name: 'Renewal' },
    organization: null,
  }
}

const a = followUp(1, '2026-12-11', true)
const b = followUp(2, '2026-12-15')
const c = followUp(3, '2026-12-15')
const d = followUp(4, '2026-12-18')
const ALL = [a, b, c, d]
const COUNTS = { overdue: 1, due: 3 }
const NONE: Marks = new Map()

describe('follow-ups marked on the dashboard', () => {
  it('shows one marked done at once, then keeps it in its place once the server leaves it out', () => {
    const marks = withMark(NONE, ALL, c, true)
    expect(followUpList(ALL, marks).map((f) => [f.id, f.done])).toEqual([
      [1, false],
      [2, false],
      [3, true],
      [4, false],
    ])
    expect(followUpCounts(COUNTS, ALL, marks)).toEqual({ overdue: 1, due: 2 })

    const server = [a, b, d]
    expect(followUpList(server, marks).map((f) => [f.id, f.done])).toEqual([
      [1, false],
      [2, false],
      [3, true],
      [4, false],
    ])
    expect(followUpCounts({ overdue: 1, due: 2 }, server, marks)).toEqual({ overdue: 1, due: 2 })
  })

  it('brings one back with Undo, before and after the server has it again', () => {
    const done = withMark(NONE, ALL, a, true)
    const shown = followUpList([b, c, d], done)
    expect(shown.map((f) => f.id)).toEqual([1, 2, 3, 4])
    expect(followUpCounts({ overdue: 0, due: 3 }, [b, c, d], done)).toEqual({ overdue: 0, due: 3 })

    const undone = withMark(done, shown, shown[0]!, false)
    expect(followUpList([b, c, d], undone).map((f) => [f.id, f.done])).toEqual([
      [1, false],
      [2, false],
      [3, false],
      [4, false],
    ])
    expect(followUpCounts({ overdue: 0, due: 3 }, [b, c, d], undone)).toEqual({ overdue: 1, due: 3 })
    expect(followUpCounts(COUNTS, ALL, undone)).toEqual(COUNTS)
    expect(followUpList(ALL, undone)).toEqual(ALL)
  })

  it('keeps several marked ones in order, by date when their neighbour has gone too', () => {
    let marks = withMark(NONE, ALL, b, true)
    marks = withMark(marks, followUpList(ALL, marks), c, true)
    expect(followUpList([a, d], marks).map((f) => f.id)).toEqual([1, 2, 3, 4])
    const first = withMark(NONE, ALL, a, true)
    expect(followUpList([b, c, d], first).map((f) => f.id)).toEqual([1, 2, 3, 4])
  })
})
