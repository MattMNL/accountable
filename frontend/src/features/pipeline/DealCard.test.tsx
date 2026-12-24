import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { Deal, Pipeline } from '../../api/types'
import { STAGE_IDS } from '../../lib/meta'
import { chooseLanguage } from '../../test/language'
import { makeDeal } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { Board } from './Board'
import { boardTotals, totals } from './moves'

function pipelineOf(deals: Deal[]): Pipeline {
  const columns = STAGE_IDS.map((stage) => {
    const cards = deals.filter((deal) => deal.stage === stage)
    return { stage, deals: cards, ...totals(cards) }
  })
  return { columns, totals: boardTotals(columns) }
}

const NORTHWIND = makeDeal({ id: 7, name: 'Northwind renewal', stage: 'proposal' })
const LATE = makeDeal({
  id: 8,
  name: 'Harbour expansion',
  stage: 'negotiation',
  probability: 35,
  probability_by_hand: true,
  is_late: true,
  close_date: '2026-11-30',
  main_contact_id: null,
  main_contact_name: null,
})

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

function renderBoard() {
  const actions = { open: vi.fn(), edit: vi.fn(), remove: vi.fn() }
  renderWithProviders(
    <>
      <Where />
      <Board pipeline={pipelineOf([NORTHWIND, LATE])} actions={actions} onAdd={vi.fn()} />
    </>,
    { route: '/pipeline' },
  )
  return actions
}

function heard(): string {
  return document.querySelector('[id^="DndLiveRegion"]')?.textContent ?? ''
}

/** The copy of a card that follows the pointer while it's dragged. */
function liftedCard(): Element | null {
  return document.querySelector('[class~="lifted"]')
}

describe('DealCard', () => {
  it('follows its link with Enter (Decision 18)', async () => {
    const user = userEvent.setup()
    renderBoard()
    screen.getByRole('link', { name: 'Northwind renewal' }).focus()
    await user.keyboard('{Enter}')
    expect(screen.getByTestId('where')).toHaveTextContent('/deals/7')
  })

  it('keeps the ⋯ button beside the link, not inside it', () => {
    renderBoard()
    const link = screen.getByRole('link', { name: 'Northwind renewal' })
    const button = screen.getByRole('button', { name: 'Actions for Northwind renewal' })
    expect(link).not.toContainElement(button)
    expect(button.closest('a')).toBeNull()
    expect(link.parentElement?.closest('[class*="card"]')).toContainElement(button)
  })

  it('opens the menu with Space on the ⋯ button without picking the card up', async () => {
    const user = userEvent.setup()
    renderBoard()
    screen.getByRole('button', { name: 'Actions for Northwind renewal' }).focus()
    await user.keyboard(' ')
    const menu = await screen.findByRole('menu', { name: 'Actions for Northwind renewal' })
    expect(within(menu).getByRole('menuitem', { name: 'Edit' })).toBeInTheDocument()
    expect(liftedCard()).toBeNull()
    expect(heard()).not.toMatch(/Picked up/)
  })

  it('picks the card up with Space on its link, and Escape puts it back', async () => {
    const user = userEvent.setup()
    renderBoard()
    screen.getByRole('link', { name: 'Northwind renewal' }).focus()
    await user.keyboard(' ')
    expect(liftedCard()).toHaveTextContent('Northwind renewal')
    await user.keyboard('{Escape}')
    expect(heard()).toBe('Cancelled. Northwind renewal is back in Proposal, position 1 of 1.')
    expect(screen.getByTestId('where')).toHaveTextContent('/pipeline')
  })

  it('shows Late, a probability set by hand and no main contact (PIPE-7)', () => {
    renderBoard()
    const card = screen.getByRole('link', { name: 'Harbour expansion' }).closest('li')!
    expect(within(card).getByText('Late')).toBeInTheDocument()
    expect(within(card).getByText('35% probability')).toBeInTheDocument()
    expect(within(card).getByText('No main contact')).toBeInTheDocument()
    const plain = screen.getByRole('link', { name: 'Northwind renewal' }).closest('li')!
    expect(within(plain).queryByText('Late')).toBeNull()
    expect(within(plain).queryByText(/probability/)).toBeNull()
    expect(within(plain).getByText('Grace Liu')).toBeInTheDocument()
  })

  it('changes language on the board as it is: the columns, the cards and what a screen reader hears', () => {
    renderBoard()
    chooseLanguage('nl')
    const proposal = screen.getByRole('region', { name: 'Offerte' })
    expect(proposal).toHaveTextContent(/1 deal/)
    expect(within(proposal).getByRole('button', { name: 'Deal toevoegen aan Offerte' })).toBeInTheDocument()
    expect(within(proposal).getByRole('button', { name: 'Acties voor Northwind renewal' })).toBeInTheDocument()
    expect(within(proposal).getByRole('listitem')).toHaveTextContent('Sluit op 14 jan 2027')
    expect(within(proposal).getByRole('link', { name: 'Northwind renewal' })).toHaveAccessibleDescription(/^Druk op de spatiebalk/)
    const late = within(screen.getByRole('region', { name: 'Onderhandeling' })).getByRole('listitem')
    expect(late).toHaveTextContent('Te laat35% kans')
    expect(late).toHaveTextContent('Geen hoofdcontact')
  })
})
