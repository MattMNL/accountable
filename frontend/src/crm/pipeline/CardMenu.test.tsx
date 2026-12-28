import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makeDeal } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { CardMenu } from './CardMenu'
import type { CardActions } from './types'

const DEAL = makeDeal({ id: 7, name: 'Northwind renewal', stage: 'proposal' })
const NAME = 'Actions for Northwind renewal'

/** The menu of a card at a place in its stage, and what it asks the board to do. */
function renderMenu({ index = 1, count = 3 }: { index?: number; count?: number } = {}) {
  const actions = {
    open: vi.fn(),
    edit: vi.fn(),
    remove: vi.fn(),
    moveTo: vi.fn(),
    moveWithin: vi.fn(),
    placeOf: () => ({ stage: DEAL.stage, index, count }),
  } satisfies CardActions
  renderWithProviders(<CardMenu deal={DEAL} actions={actions} />)
  return actions
}

function button() {
  return screen.getByRole('button', { name: NAME })
}

async function openMenu(user = userEvent.setup()) {
  await user.hover(button())
  await user.click(button())
  return screen.getByRole('menu', { name: NAME })
}

/** The menu's group of moves within the card's stage, if it has one. */
function movesWithin(menu: HTMLElement): (string | null)[] {
  const group = within(menu).queryByRole('group', { name: 'In Proposal' })
  return group
    ? within(group)
        .getAllByRole('menuitem')
        .map((item) => item.textContent)
    : []
}

describe("a card's menu", () => {
  it('has the moves within its stage, then the other stages', async () => {
    renderMenu()
    const menu = await openMenu()
    expect(movesWithin(menu)).toEqual(['Move up', 'Move down', 'Move to top', 'Move to bottom'])
    const stages = within(within(menu).getByRole('group', { name: 'Move to' })).getAllByRole('menuitem')
    expect(stages.map((item) => item.textContent)).toEqual(['New', 'Qualified', 'Negotiation', 'Won', 'Lost'])
  })

  it.each([
    ['the top card', { index: 0, count: 3 }, ['Move down', 'Move to bottom']],
    ['the bottom card', { index: 2, count: 3 }, ['Move up', 'Move to top']],
    ['the only card', { index: 0, count: 1 }, []],
  ])('leaves out the moves that would change nothing for %s', async (_name, place, expected) => {
    renderMenu(place)
    expect(movesWithin(await openMenu())).toEqual(expected)
  })

  it('asks the board for the move that is chosen', async () => {
    const user = userEvent.setup()
    const actions = renderMenu()
    await user.click(within(await openMenu(user)).getByRole('menuitem', { name: 'Move to top' }))
    expect(actions.moveWithin).toHaveBeenCalledExactlyOnceWith(DEAL, 'top')
    await user.click(within(await openMenu(user)).getByRole('menuitem', { name: 'Won' }))
    expect(actions.moveTo).toHaveBeenCalledExactlyOnceWith(DEAL, 'won')
  })

  it('opens on a tap when the finger lifts, and not as it lands, so a swipe can start on it (Decision 40)', async () => {
    const user = userEvent.setup()
    const actions = renderMenu()
    const target = button()
    await user.pointer({ keys: '[TouchA>]', target })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(target).toBeInTheDocument()
    await user.pointer({ keys: '[/TouchA]', target })
    const menu = await screen.findByRole('menu', { name: NAME })
    await user.pointer({ keys: '[TouchA]', target: within(menu).getByRole('menuitem', { name: 'Move down' }) })
    expect(actions.moveWithin).toHaveBeenCalledExactlyOnceWith(DEAL, 'down')

    // The same the second time, once the card has its real menu.
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
    await user.pointer({ keys: '[TouchA>]', target: button() })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await user.pointer({ keys: '[/TouchA]', target: button() })
    expect(screen.getByRole('menu', { name: NAME })).toBeInTheDocument()
  })
})
