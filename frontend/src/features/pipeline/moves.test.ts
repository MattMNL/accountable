import { describe, expect, it } from 'vitest'
import type { Deal, Pipeline, StageId } from '../../api/types'
import { STAGE_IDS } from '../../lib/meta'
import { makeDeal } from '../../test/records'
import {
  boardTotals,
  DIRECTIONS,
  expectedRevenue,
  layoutOf,
  moveCard,
  moveInLayout,
  placement,
  placeWithin,
  shareCards,
  totals,
  type Direction,
} from './moves'

const TODAY = '2026-12-15'

function board(cards: Partial<Record<StageId, Deal[]>>): Pipeline {
  const columns = STAGE_IDS.map((stage) => {
    const deals = cards[stage] ?? []
    return { stage, deals, ...totals(deals) }
  })
  return { columns, totals: boardTotals(columns) }
}

function deal(id: number, stage: StageId, value: number, probability: number, extra: Partial<Deal> = {}): Deal {
  return makeDeal({ id, name: `Deal ${id}`, stage, value, probability, ...extra })
}

function ids(pipeline: Pipeline, stage: StageId): number[] {
  return pipeline.columns.find((column) => column.stage === stage)!.deals.map((card) => card.id)
}

function column(pipeline: Pipeline, stage: StageId) {
  return pipeline.columns.find((c) => c.stage === stage)!
}

describe('expectedRevenue', () => {
  // The same cases as test_expected_revenue_rounds_half_up in pytest (Decision 16).
  it.each([
    [[], 0],
    [[[10_000, 10]], 1_000],
    [[[10_001, 50]], 5_001],
    [[[10_003, 50]], 5_002],
    [[[1, 50]], 1],
    [[[5, 10]], 1],
    [[[4, 10]], 0],
    [
      [
        [3, 50],
        [3, 50],
      ],
      3,
    ],
    [
      [
        [12_345, 35],
        [9_999, 75],
      ],
      11_820,
    ],
    [
      [
        [48_500, 25],
        [125_000, 50],
        [17_500, 75],
      ],
      87_750,
    ],
  ] as [[number, number][], number][])('%j gives %i', (pairs, expected) => {
    expect(expectedRevenue(pairs)).toBe(expected)
  })
})

describe('totals', () => {
  it('counts each column, and the board counts the open deals only (PIPE-6)', () => {
    const pipeline = board({
      new: [deal(1, 'new', 10_000, 10), deal(2, 'new', 5_000, 30)],
      negotiation: [deal(3, 'negotiation', 20_000, 75)],
      won: [deal(4, 'won', 50_000, 100)],
      lost: [deal(5, 'lost', 7_000, 0)],
    })
    expect(column(pipeline, 'new')).toMatchObject({ count: 2, value: 15_000, expected: 2_500 })
    expect(column(pipeline, 'won')).toMatchObject({ count: 1, value: 50_000 })
    expect(pipeline.totals).toEqual({ count: 3, value: 35_000, expected: 17_500 })
  })
})

describe('placement', () => {
  const rest = [deal(1, 'new', 1, 10), deal(2, 'new', 1, 10)]
  it('names the card it goes before, or after the last card, or neither in an empty column', () => {
    expect(placement(rest, 0)).toEqual({ before_id: 1, after_id: null })
    expect(placement(rest, 1)).toEqual({ before_id: 2, after_id: null })
    expect(placement(rest, 2)).toEqual({ before_id: null, after_id: 2 })
    expect(placement([], 0)).toEqual({ before_id: null, after_id: null })
  })
})

describe('moveCard', () => {
  const start = () =>
    board({
      new: [deal(1, 'new', 10_000, 10), deal(2, 'new', 20_000, 10), deal(3, 'new', 30_000, 10)],
      qualified: [deal(4, 'qualified', 40_000, 25), deal(5, 'qualified', 50_000, 25)],
      proposal: [deal(6, 'proposal', 60_000, 35, { probability_by_hand: true, close_date: '2026-12-01', is_late: true })],
    })

  it('moves a card to another column with the usual probability, and updates every total', () => {
    const before = start()
    const moved = moveCard(before, 6, { stage: 'qualified', index: 1 }, TODAY)!
    expect(ids(moved.board, 'qualified')).toEqual([4, 6, 5])
    expect(ids(moved.board, 'proposal')).toEqual([])
    expect(moved.deal).toMatchObject({ stage: 'qualified', probability: 25, probability_by_hand: false, is_late: true })
    expect(column(moved.board, 'qualified')).toMatchObject({ count: 3, value: 150_000, expected: 37_500 })
    expect(column(moved.board, 'proposal')).toMatchObject({ count: 0, value: 0, expected: 0 })
    expect(moved.board.totals).toEqual({ count: 6, value: 210_000, expected: 43_500 })
    expect(moved.body).toEqual({ stage: 'qualified', before_id: 5, after_id: null })
    expect(column(moved.board, 'new')).toBe(column(before, 'new'))
  })

  it('moves a card within its column without changing the deal', () => {
    const before = start()
    const moved = moveCard(before, 1, { stage: 'new', index: 2 }, TODAY)!
    expect(ids(moved.board, 'new')).toEqual([2, 3, 1])
    expect(moved.body).toEqual({ stage: 'new', before_id: null, after_id: 3 })
    expect(moved.deal).toBe(column(before, 'new').deals[0])
    expect(moved.board.totals).toEqual(before.totals)
  })

  it('moves a card to the top, and before or after a card', () => {
    expect(moveCard(start(), 3, { stage: 'new', index: 0 }, TODAY)!.body).toEqual({ stage: 'new', before_id: 1, after_id: null })
    expect(ids(moveCard(start(), 3, { stage: 'new', index: 1 }, TODAY)!.board, 'new')).toEqual([1, 3, 2])
    const last = moveCard(start(), 1, { stage: 'qualified', index: 2 }, TODAY)!
    expect(ids(last.board, 'qualified')).toEqual([4, 5, 1])
    expect(last.body).toEqual({ stage: 'qualified', before_id: null, after_id: 5 })
    const empty = moveCard(start(), 1, { stage: 'negotiation', index: 0 }, TODAY)!
    expect(empty.body).toEqual({ stage: 'negotiation', before_id: null, after_id: null })
  })

  it('closes a deal moved to Won or Lost today, with its fixed probability', () => {
    const won = moveCard(start(), 6, { stage: 'won', index: 0 }, TODAY)!
    expect(won.deal).toMatchObject({ stage: 'won', probability: 100, close_date: TODAY, is_late: false })
    expect(won.board.totals).toEqual({ count: 5, value: 150_000, expected: 28_500 })
    const lost = moveCard(start(), 1, { stage: 'lost', index: 0 }, TODAY)!
    expect(lost.deal).toMatchObject({ stage: 'lost', probability: 0, close_date: TODAY })
  })

  it('changes nothing when the card stays where it is', () => {
    expect(moveCard(start(), 2, { stage: 'new', index: 1 }, TODAY)).toBeNull()
    expect(moveCard(start(), 99, { stage: 'new', index: 0 }, TODAY)).toBeNull()
  })
})

describe('moveInLayout', () => {
  it('moves an id between columns and keeps the others', () => {
    const layout = layoutOf(board({ new: [deal(1, 'new', 1, 10), deal(2, 'new', 1, 10)], qualified: [deal(3, 'qualified', 1, 25)] }))
    const next = moveInLayout(layout, 2, 'qualified', 0)
    expect(next.new).toEqual([1])
    expect(next.qualified).toEqual([2, 3])
    expect(next.won).toBe(layout.won)
  })
})

describe('shareCards', () => {
  const old = board({
    new: [deal(1, 'new', 10_000, 10), deal(2, 'new', 20_000, 10), deal(3, 'new', 30_000, 10)],
    qualified: [deal(4, 'qualified', 40_000, 25)],
  })
  const copy = (pipeline: Pipeline): Pipeline => JSON.parse(JSON.stringify(pipeline)) as Pipeline

  it('keeps the whole board when nothing changed', () => {
    expect(shareCards(old, copy(old))).toBe(old)
  })

  it('keeps each unchanged deal by its id, even when it moved up a column', () => {
    const next = copy(moveCard(old, 1, { stage: 'qualified', index: 1 }, TODAY)!.board)
    const shared = shareCards(old, next)
    const newColumn = column(shared, 'new')
    expect(newColumn.deals[0]).toBe(column(old, 'new').deals[1])
    expect(newColumn.deals[1]).toBe(column(old, 'new').deals[2])
    expect(column(shared, 'qualified').deals[1]).not.toBe(column(old, 'new').deals[0])
    expect(column(shared, 'won')).toBe(column(old, 'won'))
    expect(shared.totals).toEqual(next.totals)
  })
})

describe('placeWithin, a move within a stage (PIPE-4)', () => {
  const start = board({ proposal: [1, 2, 3, 4].map((id) => deal(id, 'proposal', 1_000, 50)) })

  /** Moves a card the way its menu does, and says where every card is and what's sent. */
  function moveWithin(id: number, direction: Direction) {
    const index = ids(start, 'proposal').indexOf(id)
    const to = placeWithin({ index, count: 4 }, direction)
    const moved = to === null ? null : moveCard(start, id, { stage: 'proposal', index: to }, TODAY)
    return moved && { order: ids(moved.board, 'proposal'), body: moved.body }
  }

  it.each<[Direction, number[], object]>([
    ['up', [1, 3, 2, 4], { stage: 'proposal', before_id: 2, after_id: null }],
    ['down', [1, 2, 4, 3], { stage: 'proposal', before_id: null, after_id: 4 }],
    ['top', [3, 1, 2, 4], { stage: 'proposal', before_id: 1, after_id: null }],
    ['bottom', [1, 2, 4, 3], { stage: 'proposal', before_id: null, after_id: 4 }],
  ])('moves the third of four cards %s', (direction, order, body) => {
    expect(moveWithin(3, direction)).toEqual({ order, body })
  })

  it('sends nothing for a card that is there already', () => {
    expect(moveWithin(1, 'up')).toBeNull()
    expect(moveWithin(1, 'top')).toBeNull()
    expect(moveWithin(4, 'down')).toBeNull()
    expect(moveWithin(4, 'bottom')).toBeNull()
  })

  it('has nowhere to go for the only card in its stage', () => {
    expect(DIRECTIONS.filter((direction) => placeWithin({ index: 0, count: 1 }, direction) !== null)).toEqual([])
  })
})
