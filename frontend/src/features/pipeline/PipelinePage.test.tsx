import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Deal, Pipeline } from '../../api/types'
import { formatMoney } from '../../lib/format'
import { STAGE_IDS, usualProbability } from '../../lib/meta'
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

const NORTHWIND = makeDeal({ id: 7, name: 'Northwind renewal', stage: 'proposal', value: 48_500, probability: 50 })
const HARBOUR = makeDeal({ id: 8, name: 'Harbour expansion', stage: 'negotiation', value: 20_000, probability: 75 })
const PILOT = makeDeal({ id: 9, name: 'Pilot project', stage: 'new', value: 5_000, probability: 10 })
const BOARD = pipelineOf([NORTHWIND, HARBOUR, PILOT])

type Reply = { status?: number; body?: unknown }
type Sent = { method: string; url: string; body: unknown }

/** Serves the board, and the moves and deletes the page sends. A saved move changes the board
 * that the next load gets; `move` replaces the server's answer to a move. */
function serveBoard({ move }: { move?: Reply } = {}) {
  let board = BOARD
  const sent: Sent[] = []
  serveApi((url, init) => {
    const method = init?.method ?? 'GET'
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
    if (method !== 'GET') sent.push({ method, url, body })
    if (url === '/api/pipeline') return { body: board }
    if (method === 'POST' && url.endsWith('/move')) {
      if (move) return move
      const stage = (body as { stage: Deal['stage'] }).stage
      // As the server does, the deal takes the stage's usual probability.
      const moved = { ...NORTHWIND, stage, probability: usualProbability(stage) }
      board = pipelineOf([moved, HARBOUR, PILOT])
      return { body: { deal: moved, column: [] } }
    }
    if (url.endsWith('/delete-impact')) return { body: { activities: 2 } }
    if (method === 'DELETE') return { status: 204 }
    if (url === '/api/organizations' || url === '/api/contacts') return { body: [] }
    return undefined
  })
  return sent
}

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

function renderPage() {
  renderWithProviders(
    <>
      <Where />
      <PipelinePage />
    </>,
    { route: '/pipeline' },
  )
}

function column(name: string): HTMLElement {
  return screen.getByRole('region', { name })
}

function cardNames(name: string): string[] {
  return within(column(name))
    .queryAllByRole('link')
    .map((link) => link.textContent ?? '')
}

/** Opens a card's menu as a pointer does: it reaches the ⋯ button, then presses it. */
async function openMenu(user: ReturnType<typeof userEvent.setup>, deal: string) {
  const name = `Actions for ${deal}`
  await user.hover(await screen.findByRole('button', { name }))
  await user.click(screen.getByRole('button', { name }))
  return screen.findByRole('menu', { name })
}

function figure(label: string): string {
  return screen.getByText(label, { selector: 'dt' }).nextElementSibling?.textContent ?? ''
}

describe('PipelinePage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("shows the open deals' totals above a column for each stage (PIPE-1, PIPE-6)", async () => {
    serveBoard()
    renderPage()
    expect(await screen.findByRole('region', { name: 'Proposal' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'New',
      'Qualified',
      'Proposal',
      'Negotiation',
      'Won',
      'Lost',
    ])
    expect(figure('Open value')).toBe(formatMoney(73_500))
    expect(figure('Open deals')).toBe('3')
    expect(figure('Expected revenue')).toBe(formatMoney(BOARD.totals.expected))
    expect(document.title).toBe('Pipeline · Accountable')
  })

  it('shows grey shapes while the board is slow to load', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    )
    renderPage()
    expect(await screen.findByRole('status', { name: 'Loading the pipeline' })).toBeInTheDocument()
    expect(screen.queryByText('Open value')).toBeNull()
  })

  it("says the board couldn't be loaded, in the server's words", async () => {
    serveApi(() => ({ status: 500, body: { detail: 'The database is busy.' } }))
    renderPage()
    expect(await screen.findByText("Couldn't load the pipeline. The database is busy.")).toBeInTheDocument()
  })

  it('moves a card to the top of another stage from its menu, saves it and says so (PIPE-4)', async () => {
    const sent = serveBoard()
    const user = userEvent.setup()
    renderPage()
    const menu = await openMenu(user, 'Northwind renewal')
    // Move to lists the other stages, not the card's own.
    expect(within(menu).queryByRole('menuitem', { name: 'Proposal' })).toBeNull()
    await user.click(within(menu).getByRole('menuitem', { name: 'Negotiation' }))
    expect(cardNames('Negotiation')).toEqual(['Northwind renewal', 'Harbour expansion'])
    expect(cardNames('Proposal')).toEqual([])
    expect(await screen.findByText('Moved Northwind renewal to Negotiation')).toBeInTheDocument()
    expect(sent).toContainEqual({ method: 'POST', url: '/api/deals/7/move', body: expect.objectContaining({ stage: 'negotiation' }) })
    await waitFor(() => expect(figure('Expected revenue')).toBe(formatMoney(BOARD.totals.expected + 48_500 * 0.25)))
  })

  it('puts a card back and says so when saving its move fails', async () => {
    serveBoard({ move: { status: 409, body: { detail: 'This deal has changed.' } } })
    const user = userEvent.setup()
    renderPage()
    const menu = await openMenu(user, 'Northwind renewal')
    await user.click(within(menu).getByRole('menuitem', { name: 'Won' }))
    const message = await screen.findByText("Couldn't move Northwind renewal. It's back where it was.")
    expect(message.closest('[data-tone]')).toHaveAttribute('data-tone', 'error')
    expect(screen.queryByText(/^Moved /)).toBeNull()
    expect(cardNames('Proposal')).toEqual(['Northwind renewal'])
    expect(cardNames('Won')).toEqual([])
  })

  it("opens a card's deal from its menu", async () => {
    serveBoard()
    const user = userEvent.setup()
    renderPage()
    const menu = await openMenu(user, 'Harbour expansion')
    await user.click(within(menu).getByRole('menuitem', { name: 'Open' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/deals/8')
  })

  it("edits a card's deal from its menu, in the deal's form", async () => {
    serveBoard()
    const user = userEvent.setup()
    renderPage()
    const menu = await openMenu(user, 'Pilot project')
    await user.click(within(menu).getByRole('menuitem', { name: 'Edit' }))
    expect(await screen.findByRole('dialog', { name: 'Edit Pilot project' })).toBeInTheDocument()
  })

  it('asks before deleting a deal from its menu, then deletes it (DEL-1)', async () => {
    const sent = serveBoard()
    const user = userEvent.setup()
    renderPage()
    const menu = await openMenu(user, 'Northwind renewal')
    await user.click(within(menu).getByRole('menuitem', { name: 'Delete deal' }))
    const question = await screen.findByRole('alertdialog', { name: 'Delete Northwind renewal?' })
    await user.click(await within(question).findByRole('button', { name: 'Delete deal' }))
    expect(await screen.findByText('Deal deleted')).toBeInTheDocument()
    expect(sent).toContainEqual({ method: 'DELETE', url: '/api/deals/7', body: undefined })
  })

  it("adds a deal from the header, or from a column's own button at that stage (PIPE-5)", async () => {
    serveBoard()
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Add deal to Won' }))
    let dialog = await screen.findByRole('dialog', { name: 'Add deal' })
    expect(within(dialog).getByRole('combobox', { name: /^Stage/ })).toHaveValue('won')
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    dialog = await screen.findByRole('dialog', { name: 'Add deal' })
    expect(within(dialog).getByRole('combobox', { name: /^Stage/ })).toHaveValue('new')
  })
})

describe("a card's menu", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('opens from the keyboard on its first item', async () => {
    serveBoard()
    const user = userEvent.setup()
    renderPage()
    ;(await screen.findByRole('button', { name: 'Actions for Pilot project' })).focus()
    await user.keyboard('{ArrowDown}')
    const menu = await screen.findByRole('menu', { name: 'Actions for Pilot project' })
    await waitFor(() => expect(within(menu).getByRole('menuitem', { name: 'Open' })).toHaveFocus())
  })

  it('stays shut for other keys, a right click and a Ctrl click, and opens on a press', async () => {
    serveBoard()
    const user = userEvent.setup()
    renderPage()
    const button = await screen.findByRole('button', { name: 'Actions for Pilot project' })
    button.focus()
    await user.keyboard('a')
    fireEvent.pointerDown(button, { button: 2 })
    fireEvent.pointerDown(button, { button: 0, ctrlKey: true })
    expect(screen.queryByRole('menu')).toBeNull()
    fireEvent.pointerDown(button, { button: 0 })
    expect(await screen.findByRole('menu', { name: 'Actions for Pilot project' })).toBeInTheDocument()
  })
})
