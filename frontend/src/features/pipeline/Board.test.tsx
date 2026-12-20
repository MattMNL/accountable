import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Deal, Pipeline, StageId } from '../../api/types'
import { STAGE_IDS } from '../../lib/meta'
import { serveApi } from '../../test/fetch'
import { makeDeal } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { boardTotals, totals } from './moves'
import { PipelinePage } from './PipelinePage'

function pipelineOf(deals: Deal[]): Pipeline {
  const columns = STAGE_IDS.map((stage) => {
    const cards = deals.filter((deal) => deal.stage === stage)
    return { stage, deals: cards, ...totals(cards) }
  })
  return { columns, totals: boardTotals(columns) }
}

const COLUMN_WIDTH = 300
const CARD_HEIGHT = 140
const CARD_GAP = 10
const CARDS_TOP = 100
/** A column's height in a laptop-sized window. */
const COLUMN_HEIGHT = 560
/** A column's height in a window 1800 px tall. */
const TALL_COLUMN_HEIGHT = 1610
let columnHeight = COLUMN_HEIGHT

function box(left: number, top: number, width: number, height: number): DOMRect {
  return DOMRect.fromRect({ x: left, y: top, width, height })
}

function px(value: string): number {
  return Number.parseFloat(value) || 0
}

/** jsdom lays nothing out. This lays the board out as a browser would: the columns side by side,
 * each card under the one before it, and the copy that follows a dragged card where its style
 * and its transform put it. */
function layOut(element: Element): DOMRect {
  const overlay = element.closest<HTMLElement>('[style*="position: fixed"]')
  if (overlay) {
    const moved = /translate3d\((-?[\d.]+)px, (-?[\d.]+)px/.exec(overlay.style.transform)
    const [x, y] = moved ? [px(moved[1]!), px(moved[2]!)] : [0, 0]
    return box(px(overlay.style.left) + x, px(overlay.style.top) + y, px(overlay.style.width), px(overlay.style.height))
  }
  const column = element.closest('section[data-stage]')
  if (!column) return box(0, 0, 0, 0)
  const left = STAGE_IDS.indexOf(column.getAttribute('data-stage') as StageId) * COLUMN_WIDTH
  const card = element.closest('li')
  if (card?.parentElement) {
    const index = Array.from(card.parentElement.children).indexOf(card)
    return box(left + 10, CARDS_TOP + index * (CARD_HEIGHT + CARD_GAP), COLUMN_WIDTH - 20, CARD_HEIGHT)
  }
  return element === column ? box(left, 0, COLUMN_WIDTH - 20, columnHeight) : box(left, 0, COLUMN_WIDTH - 20, 40)
}

const A = makeDeal({ id: 1, name: 'Atlas pilot', stage: 'proposal' })
const B = makeDeal({ id: 2, name: 'Beacon licences', stage: 'proposal' })
const C = makeDeal({ id: 3, name: 'Cedar renewal', stage: 'proposal' })
const D = makeDeal({ id: 4, name: 'Delta upgrade', stage: 'negotiation' })

type Move = { stage: StageId; before_id: number | null; after_id: number | null }

/** Puts the moved deal where the server would: after `after_id`, before `before_id`, or alone. */
function applyMove(deals: Deal[], id: number, move: Move): Deal[] {
  const moved = { ...deals.find((deal) => deal.id === id)!, stage: move.stage }
  const rest = deals.filter((deal) => deal.id !== id)
  const at =
    move.after_id !== null
      ? rest.findIndex((deal) => deal.id === move.after_id) + 1
      : move.before_id !== null
        ? rest.findIndex((deal) => deal.id === move.before_id)
        : rest.length
  return [...rest.slice(0, at), moved, ...rest.slice(at)]
}

function serveBoard(start = [A, B, C, D]) {
  let deals = start
  const moves: Move[] = []
  serveApi((url, init) => {
    if (url === '/api/pipeline') return { body: pipelineOf(deals) }
    const moving = /^\/api\/deals\/(\d+)\/move$/.exec(url)
    if (init?.method === 'POST' && moving) {
      const move = JSON.parse(String(init.body)) as Move
      moves.push(move)
      deals = applyMove(deals, Number(moving[1]), move)
      return { body: { deal: deals.find((deal) => deal.id === Number(moving[1])), column: [] } }
    }
    return undefined
  })
  return moves
}

function cardNames(stage: string): string[] {
  return within(screen.getByRole('region', { name: stage }))
    .queryAllByRole('link')
    .map((link) => link.textContent ?? '')
}

function heard(): string {
  return document.querySelector('[id^="DndLiveRegion"]')?.textContent ?? ''
}

async function pickUp(user: ReturnType<typeof userEvent.setup>, name: string) {
  ;(await screen.findByRole('link', { name })).focus()
  await user.keyboard(' ')
}

describe('moving a card with the keyboard (PIPE-4)', () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return layOut(this)
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    columnHeight = COLUMN_HEIGHT
  })

  it('moves a card down its column with the arrow keys, says where it is, and saves where Space drops it', async () => {
    const moves = serveBoard()
    const user = userEvent.setup()
    renderWithProviders(<PipelinePage />, { route: '/pipeline' })
    await pickUp(user, 'Atlas pilot')
    expect(heard()).toBe('Picked up Atlas pilot. Proposal, position 1 of 3.')
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(heard()).toBe('Proposal, position 2 of 3.'))
    await user.keyboard(' ')
    await waitFor(() => expect(moves).toHaveLength(1))
    expect(cardNames('Proposal')).toEqual(['Beacon licences', 'Atlas pilot', 'Cedar renewal'])
    expect(moves[0]).toEqual({ stage: 'proposal', before_id: 3, after_id: null })
  })

  it('moves a card to the same place in the next column with the right arrow', async () => {
    const moves = serveBoard()
    const user = userEvent.setup()
    renderWithProviders(<PipelinePage />, { route: '/pipeline' })
    await pickUp(user, 'Atlas pilot')
    await user.keyboard('{ArrowRight}')
    await waitFor(() => expect(heard()).toBe('Negotiation, position 1 of 2.'))
    await user.keyboard(' ')
    await waitFor(() => expect(moves).toEqual([{ stage: 'negotiation', before_id: 4, after_id: null }]))
    expect(heard()).toBe('Dropped Atlas pilot. Negotiation, position 1 of 2.')
    expect(cardNames('Negotiation')).toEqual(['Atlas pilot', 'Delta upgrade'])
    expect(cardNames('Proposal')).toEqual(['Beacon licences', 'Cedar renewal'])
  })

  it('moves a card below the last card of a shorter column', async () => {
    const moves = serveBoard()
    const user = userEvent.setup()
    renderWithProviders(<PipelinePage />, { route: '/pipeline' })
    await pickUp(user, 'Cedar renewal')
    await user.keyboard('{ArrowRight}')
    await waitFor(() => expect(heard()).toBe('Negotiation, position 2 of 2.'))
    await user.keyboard(' ')
    await waitFor(() => expect(moves).toEqual([{ stage: 'negotiation', before_id: null, after_id: 4 }]))
    expect(cardNames('Negotiation')).toEqual(['Delta upgrade', 'Cedar renewal'])
  })

  it('moves the only card on the board into the empty column beside it', async () => {
    const moves = serveBoard([A])
    const user = userEvent.setup()
    renderWithProviders(<PipelinePage />, { route: '/pipeline' })
    await pickUp(user, 'Atlas pilot')
    await user.keyboard('{ArrowLeft}')
    await waitFor(() => expect(heard()).toBe('Qualified, position 1 of 1.'))
    await user.keyboard(' ')
    await waitFor(() => expect(moves).toEqual([{ stage: 'qualified', before_id: null, after_id: null }]))
    expect(cardNames('Qualified')).toEqual(['Atlas pilot'])
    expect(cardNames('Proposal')).toEqual([])
  })

  it('moves a card into the empty column beside it in a tall window, rather than passing over it', async () => {
    columnHeight = TALL_COLUMN_HEIGHT
    const moves = serveBoard([makeDeal({ id: 5, name: 'Echo audit', stage: 'new' }), A, B])
    const user = userEvent.setup()
    renderWithProviders(<PipelinePage />, { route: '/pipeline' })
    await pickUp(user, 'Atlas pilot')
    await user.keyboard('{ArrowLeft}')
    await waitFor(() => expect(heard()).toBe('Qualified, position 1 of 1.'))
    await user.keyboard(' ')
    await waitFor(() => expect(moves).toEqual([{ stage: 'qualified', before_id: null, after_id: null }]))
    expect(cardNames('Qualified')).toEqual(['Atlas pilot'])
  })

  it('stays put at the edges of the board, and saves nothing when dropped where it started', async () => {
    const moves = serveBoard([makeDeal({ id: 5, name: 'Echo audit', stage: 'new' }), A])
    const user = userEvent.setup()
    renderWithProviders(<PipelinePage />, { route: '/pipeline' })
    await pickUp(user, 'Echo audit')
    // Nothing above it, nothing below it and no column to its left.
    await user.keyboard('{ArrowUp}{ArrowDown}{ArrowLeft}')
    expect(heard()).toBe('Picked up Echo audit. New, position 1 of 1.')
    await user.keyboard(' ')
    await waitFor(() => expect(heard()).toBe('Dropped Echo audit. New, position 1 of 1.'))
    expect(moves).toEqual([])
    expect(screen.getByRole('link', { name: 'Echo audit' })).toHaveFocus()
  })

  it('moves a card back up, and Escape puts it back where it started without saving', async () => {
    const moves = serveBoard()
    const user = userEvent.setup()
    renderWithProviders(<PipelinePage />, { route: '/pipeline' })
    await pickUp(user, 'Beacon licences')
    await user.keyboard('{ArrowUp}')
    await waitFor(() => expect(heard()).toBe('Proposal, position 1 of 3.'))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(heard()).toBe('Cancelled. Beacon licences is back in Proposal, position 2 of 3.'))
    expect(cardNames('Proposal')).toEqual(['Atlas pilot', 'Beacon licences', 'Cedar renewal'])
    expect(moves).toEqual([])
  })
})
