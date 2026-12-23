import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Deal, Pipeline, StageId } from '../../api/types'
import { STAGE_IDS } from '../../lib/meta'
import { serveApi } from '../../test/fetch'
import { makeDeal } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { PHONE_SIZE, setWindowSize, TABLET_SIZE } from '../../test/screen'
import { boardTotals, totals } from './moves'
import { PipelinePage } from './PipelinePage'

function pipelineOf(deals: Deal[]): Pipeline {
  const columns = STAGE_IDS.map((stage) => {
    const cards = deals.filter((deal) => deal.stage === stage)
    return { stage, deals: cards, ...totals(cards) }
  })
  return { columns, totals: boardTotals(columns) }
}

const PILOT = makeDeal({ id: 1, name: 'Pilot project', stage: 'new' })
const ATLAS = makeDeal({ id: 2, name: 'Atlas renewal', stage: 'proposal' })
const BEACON = makeDeal({ id: 3, name: 'Beacon licences', stage: 'proposal' })
const CEDAR = makeDeal({ id: 4, name: 'Cedar upgrade', stage: 'proposal' })

type Move = { stage: StageId; before_id: number | null; after_id: number | null }

/** Serves the board, and puts a moved deal where the server would. */
function serveBoard(start = [PILOT, ATLAS, BEACON, CEDAR], { fails = false } = {}) {
  let deals = start
  const moves: Move[] = []
  serveApi((url, init) => {
    if (url === '/api/pipeline') return { body: pipelineOf(deals) }
    const moving = /^\/api\/deals\/(\d+)\/move$/.exec(url)
    if (init?.method === 'POST' && moving) {
      if (fails) return { status: 409, body: { detail: 'This deal has changed.' } }
      const move = JSON.parse(String(init.body)) as Move
      moves.push(move)
      const id = Number(moving[1])
      const moved = { ...deals.find((deal) => deal.id === id)!, stage: move.stage }
      const rest = deals.filter((deal) => deal.id !== id)
      const after = rest.findIndex((deal) => deal.id === move.after_id) + 1
      const at = move.before_id === null ? after : rest.findIndex((deal) => deal.id === move.before_id)
      deals = [...rest.slice(0, at), moved, ...rest.slice(at)]
      return { body: { deal: moved, column: [] } }
    }
    if (url === '/api/organizations' || url === '/api/contacts') return { body: [] }
    return undefined
  })
  return moves
}

function renderPage(route = '/pipeline') {
  renderWithProviders(
    <>
      <Address />
      <PipelinePage />
    </>,
    { route },
  )
}

function Address() {
  return <p data-testid="address">{useLocation().search}</p>
}

function stageButtons(): HTMLElement[] {
  return within(screen.getByRole('group', { name: 'Stage' })).getAllByRole('button')
}

function cardNames(): (string | null)[] {
  return screen.queryAllByRole('listitem').flatMap((item) =>
    within(item)
      .queryAllByRole('heading')
      .map((name) => name.textContent),
  )
}

/** Taps an item in a card's menu, as on a phone. */
async function chooseFromMenu(user: ReturnType<typeof userEvent.setup>, deal: string, item: string) {
  await user.pointer({ keys: '[TouchA]', target: await screen.findByRole('button', { name: `Actions for ${deal}` }) })
  const menu = await screen.findByRole('menu', { name: `Actions for ${deal}` })
  await user.pointer({ keys: '[TouchA]', target: within(menu).getByRole('menuitem', { name: item }) })
}

describe('the pipeline on a phone (PIPE-8)', () => {
  beforeEach(() => {
    setWindowSize(...PHONE_SIZE)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows one stage, New at first, with a button for each and its count', async () => {
    serveBoard()
    renderPage()
    expect(await screen.findByRole('region', { name: 'New' })).toBeInTheDocument()
    expect(screen.getAllByRole('region').filter((region) => region.hasAttribute('data-stage'))).toHaveLength(1)
    const names = ['New, 1 deal', 'Qualified, 0 deals', 'Proposal, 3 deals', 'Negotiation, 0 deals', 'Won, 0 deals', 'Lost, 0 deals']
    expect(stageButtons()).toHaveLength(names.length)
    stageButtons().forEach((button, index) => expect(button).toHaveAccessibleName(names[index]))
    expect(screen.getByRole('button', { name: 'New, 1 deal', pressed: true })).toBeInTheDocument()
    expect(cardNames()).toEqual(['Pilot project'])
  })

  it('shows the stage chosen, which the address keeps', async () => {
    serveBoard()
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Proposal, 3 deals' }))
    expect(cardNames()).toEqual(['Atlas renewal', 'Beacon licences', 'Cedar upgrade'])
    expect(screen.getByRole('button', { name: 'Proposal, 3 deals' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('region', { name: 'New' })).not.toBeInTheDocument()
    expect(screen.getByTestId('address')).toHaveTextContent('?stage=proposal')
  })

  it('opens on the stage in the address', async () => {
    serveBoard()
    renderPage('/pipeline?stage=proposal')
    expect(await screen.findByRole('region', { name: 'Proposal' })).toBeInTheDocument()
  })

  it('opens on New when the address names no stage there is', async () => {
    serveBoard()
    renderPage('/pipeline?stage=toString')
    expect(await screen.findByRole('region', { name: 'New' })).toBeInTheDocument()
  })

  it('lets a card leave for another stage, changes the counts, says so and moves the focus to the next card', async () => {
    const moves = serveBoard()
    const user = userEvent.setup()
    renderPage('/pipeline?stage=proposal')
    await chooseFromMenu(user, 'Atlas renewal', 'Won')
    expect(cardNames()).toEqual(['Beacon licences', 'Cedar upgrade'])
    expect(screen.getByRole('button', { name: 'Proposal, 2 deals' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Won, 1 deal' })).toBeInTheDocument()
    expect(await screen.findByText('Moved Atlas renewal to Won')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('link', { name: 'Beacon licences' })).toHaveFocus())
    expect(moves).toEqual([{ stage: 'won', before_id: null, after_id: null }])
  })

  it('gives the focus to the card above when the last one leaves, and to "Add deal" when none is left', async () => {
    serveBoard([ATLAS, BEACON])
    const user = userEvent.setup()
    renderPage('/pipeline?stage=proposal')
    await chooseFromMenu(user, 'Beacon licences', 'New')
    await waitFor(() => expect(screen.getByRole('link', { name: 'Atlas renewal' })).toHaveFocus())
    await chooseFromMenu(user, 'Atlas renewal', 'New')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add deal to Proposal' })).toHaveFocus())
    expect(screen.getByText('No deals')).toBeInTheDocument()
  })

  it('moves a card within its stage, says its place and keeps the focus on it', async () => {
    const moves = serveBoard()
    const user = userEvent.setup()
    renderPage('/pipeline?stage=proposal')
    await chooseFromMenu(user, 'Atlas renewal', 'Move down')
    expect(cardNames()).toEqual(['Beacon licences', 'Atlas renewal', 'Cedar upgrade'])
    expect(await screen.findByText('Moved Atlas renewal to 2 of 3 in Proposal')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('link', { name: 'Atlas renewal' })).toHaveFocus())
    expect(moves).toEqual([{ stage: 'proposal', before_id: 4, after_id: null }])
  })

  it('puts a card back when its move could not be saved', async () => {
    serveBoard(undefined, { fails: true })
    const user = userEvent.setup()
    renderPage('/pipeline?stage=proposal')
    await chooseFromMenu(user, 'Atlas renewal', 'Won')
    expect(await screen.findByText("Couldn't move Atlas renewal. It's back where it was.")).toBeInTheDocument()
    expect(screen.queryByText(/^Moved /)).toBeNull()
    expect(cardNames()).toEqual(['Atlas renewal', 'Beacon licences', 'Cedar upgrade'])
  })

  it("adds a deal at the stage shown, with the stage's own button and none in the header", async () => {
    serveBoard()
    const user = userEvent.setup()
    renderPage('/pipeline?stage=proposal')
    const add = await screen.findByRole('button', { name: 'Add deal to Proposal' })
    expect(screen.queryByRole('button', { name: 'Add deal' })).not.toBeInTheDocument()
    await user.click(add)
    const dialog = await screen.findByRole('dialog', { name: 'Add deal' })
    expect(within(dialog).getByRole('combobox', { name: /^Stage/ })).toHaveValue('proposal')
  })

  it("doesn't tell a screen reader that its cards can be picked up", async () => {
    serveBoard()
    renderPage()
    expect(await screen.findByRole('link', { name: 'Pilot project' })).not.toHaveAccessibleDescription()
  })

  it('gives way to the board when the window gets as wide as a tablet, and keeps an open form', async () => {
    const resize = setWindowSize(...PHONE_SIZE)
    serveBoard()
    const user = userEvent.setup()
    renderPage('/pipeline?stage=proposal')
    await user.click(await screen.findByRole('button', { name: 'Add deal to Proposal' }))
    const name = within(await screen.findByRole('dialog', { name: 'Add deal' })).getByRole('textbox', { name: /^Name/ })
    await user.type(name, 'Harbour expansion')
    resize(...TABLET_SIZE)
    expect(screen.queryByRole('group', { name: 'Stage', hidden: true })).not.toBeInTheDocument()
    expect(screen.getAllByRole('region', { hidden: true }).filter((region) => region.hasAttribute('data-stage'))).toHaveLength(6)
    expect(name).toBeInTheDocument()
    expect(name).toHaveValue('Harbour expansion')
  })
})
