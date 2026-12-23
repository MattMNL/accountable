// The board's maths: the totals, and moving a card in the cached board so the board and its
// figures change the moment a card is dropped, before the server answers (PIPE-3, PIPE-6).
import type { Deal, Pipeline, PipelineColumn, StageId, Totals } from '../../api/types'
import { CLOSED_STAGES, OPEN_STAGES, usualProbability } from '../../lib/meta'

/** Decision 16: (the sum of value × probability + 50) ÷ 100, rounded down. The server works it
 * out the same way, so the board's figure and the server's never differ by $1. */
export function expectedRevenue(pairs: readonly (readonly [value: number, probability: number])[]): number {
  const total = pairs.reduce((sum, [value, probability]) => sum + value * probability, 0)
  return Math.floor((total + 50) / 100)
}

export function totals(deals: readonly Deal[]): Totals {
  return {
    count: deals.length,
    value: deals.reduce((sum, deal) => sum + deal.value, 0),
    expected: expectedRevenue(deals.map((deal) => [deal.value, deal.probability] as const)),
  }
}

/** The board's own figures count the open deals only (PIPE-6). */
export function boardTotals(columns: readonly PipelineColumn[]): Totals {
  return totals(columns.filter((column) => OPEN_STAGES.includes(column.stage)).flatMap((column) => column.deals))
}

export function isClosed(stage: StageId): boolean {
  return CLOSED_STAGES.includes(stage)
}

/** A place on the board. `index` counts the column's cards without the one being moved. */
export type Place = { stage: StageId; index: number }

/** The moves a card's menu has within its stage, in the menu's order (PIPE-4). */
export const DIRECTIONS = [
  { id: 'up', label: 'Move up' },
  { id: 'down', label: 'Move down' },
  { id: 'top', label: 'Move to top' },
  { id: 'bottom', label: 'Move to bottom' },
] as const

export type Direction = (typeof DIRECTIONS)[number]['id']

/** The place a move within a stage takes a card to, or null when the card is there already. */
export function placeWithin({ index, count }: { index: number; count: number }, direction: Direction): number | null {
  const last = count - 1
  const target = { up: index - 1, down: index + 1, top: 0, bottom: last }[direction]
  return target === index || target < 0 || target > last ? null : target
}

/** What the move endpoint takes: the card goes just before `before_id`, or just after
 * `after_id`, or to the top of an empty column (Decision 1). */
export type MoveBody = { stage: StageId; before_id: number | null; after_id: number | null }

export function findCard(board: Pipeline, dealId: number): (Place & { deal: Deal }) | null {
  for (const column of board.columns) {
    const index = column.deals.findIndex((deal) => deal.id === dealId)
    const deal = column.deals[index]
    if (deal) return { stage: column.stage, index, deal }
  }
  return null
}

/** Names the cards on either side of `index` in a column that no longer holds the moved card. */
export function placement(rest: readonly Deal[], index: number): Pick<MoveBody, 'before_id' | 'after_id'> {
  const before = rest[index]
  if (before) return { before_id: before.id, after_id: null }
  const after = rest[rest.length - 1]
  return { before_id: null, after_id: after ? after.id : null }
}

/** A deal as BR-1 leaves it in a new stage: the stage's usual probability, today's close date
 * in Won or Lost, and Late worked out again. Within its own stage a deal doesn't change. */
export function movedDeal(deal: Deal, stage: StageId, today: string): Deal {
  if (deal.stage === stage) return deal
  const closed = isClosed(stage)
  const close_date = closed ? today : deal.close_date
  return {
    ...deal,
    stage,
    probability: usualProbability(stage),
    probability_by_hand: false,
    close_date,
    is_late: !closed && close_date < today,
  }
}

export type Moved = { board: Pipeline; body: MoveBody; deal: Deal }

/** Moves a card in the board, with every total worked out again. Columns the move doesn't touch
 * keep their place in memory, so they don't draw again. Returns null when the card wouldn't
 * move, so nothing is sent. */
export function moveCard(board: Pipeline, dealId: number, to: Place, today: string): Moved | null {
  const from = findCard(board, dealId)
  const target = board.columns.find((column) => column.stage === to.stage)
  if (!from || !target) return null
  const rest = target.deals.filter((deal) => deal.id !== dealId)
  const index = Math.max(0, Math.min(to.index, rest.length))
  if (from.stage === to.stage && from.index === index) return null

  const deal = movedDeal(from.deal, to.stage, today)
  const columns = board.columns.map((column) => {
    if (column.stage === to.stage) return withTotals(column, [...rest.slice(0, index), deal, ...rest.slice(index)])
    if (column.stage === from.stage)
      return withTotals(
        column,
        column.deals.filter((card) => card.id !== dealId),
      )
    return column
  })
  return { board: { columns, totals: boardTotals(columns) }, body: { stage: to.stage, ...placement(rest, index) }, deal }
}

function withTotals(column: PipelineColumn, deals: Deal[]): PipelineColumn {
  return { ...column, deals, ...totals(deals) }
}

// --- While a card is dragged ----------------------------------------------------------------

/** The card ids in each column while a card is dragged: the board shows the card in the column
 * under it before it's dropped. */
export type Layout = Record<StageId, number[]>

export function layoutOf(board: Pipeline): Layout {
  return Object.fromEntries(board.columns.map((column) => [column.stage, column.deals.map((deal) => deal.id)])) as Layout
}

export function columnOf(layout: Layout, id: number): StageId | null {
  for (const [stage, ids] of Object.entries(layout) as [StageId, number[]][]) {
    if (ids.includes(id)) return stage
  }
  return null
}

/** Moves a card id to another column of the layout, at `index`. The other columns are kept. */
export function moveInLayout(layout: Layout, id: number, stage: StageId, index: number): Layout {
  const from = columnOf(layout, id)
  if (!from) return layout
  const next: Layout = { ...layout, [from]: layout[from].filter((card) => card !== id) }
  const target = next[stage]
  const at = Math.max(0, Math.min(index, target.length))
  next[stage] = [...target.slice(0, at), id, ...target.slice(at)]
  return next
}

// --- Keeping cards that haven't changed -----------------------------------------------------

function sameDeal(a: Deal, b: Deal): boolean {
  const keys = Object.keys(b) as (keyof Deal)[]
  return keys.length === Object.keys(a).length && keys.every((key) => a[key] === b[key])
}

function sameColumn(a: PipelineColumn, b: PipelineColumn, deals: Deal[]): boolean {
  return (
    a.stage === b.stage &&
    a.count === b.count &&
    a.value === b.value &&
    a.expected === b.expected &&
    a.deals.length === deals.length &&
    deals.every((deal, index) => deal === a.deals[index])
  )
}

/** The board's own structural sharing. TanStack Query's compares lists place by place, so a card
 * moving up or down a column would make every card after it new, and draw again. This keeps each
 * deal that hasn't changed by its id, and each column whose cards and totals haven't changed. */
export function shareCards(old: Pipeline | undefined, next: Pipeline): Pipeline {
  if (!old) return next
  const before = new Map(old.columns.flatMap((column) => column.deals.map((deal) => [deal.id, deal] as const)))
  let same = old.columns.length === next.columns.length
  const columns = next.columns.map((column, index) => {
    const deals = column.deals.map((deal) => {
      const previous = before.get(deal.id)
      return previous && sameDeal(previous, deal) ? previous : deal
    })
    const previous = old.columns[index]
    if (previous && sameColumn(previous, column, deals)) return previous
    same = false
    return { ...column, deals }
  })
  const totalsSame = (Object.keys(next.totals) as (keyof Totals)[]).every((key) => old.totals[key] === next.totals[key])
  if (same && totalsSame) return old
  return { columns, totals: totalsSame ? old.totals : next.totals }
}
