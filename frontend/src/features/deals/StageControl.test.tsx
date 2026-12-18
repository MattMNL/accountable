import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serveApi } from '../../test/fetch'
import { makeDeal } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { StageControl } from './StageControl'

afterEach(() => vi.unstubAllGlobals())

const DEAL = makeDeal({ id: 4, name: 'Pilot project', stage: 'proposal' })

describe('StageControl', () => {
  it("shows the six stages as one radio group, with the deal's stage checked and focusable", () => {
    serveApi(() => undefined)
    renderWithProviders(<StageControl deal={DEAL} />)
    const group = screen.getByRole('radiogroup', { name: 'Stage' })
    expect(
      within(group)
        .getAllByRole('radio')
        .map((radio) => radio.textContent),
    ).toEqual(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'])
    expect(screen.getByRole('radio', { name: 'Proposal' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Proposal' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('radio', { name: 'New' })).toHaveAttribute('tabindex', '-1')
  })

  it('moves the deal to the stage clicked, and says so', async () => {
    const fetch = serveApi((_url, init) => (init?.method === 'PATCH' ? { body: { ...DEAL, stage: 'won' } } : undefined))
    const user = userEvent.setup()
    renderWithProviders(<StageControl deal={DEAL} />)
    await user.click(screen.getByRole('radio', { name: 'Won' }))
    expect(await screen.findByText('Moved to Won')).toBeInTheDocument()
    const patch = fetch.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(patch?.[0]).toBe('/api/deals/4')
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ stage: 'won' })
  })

  it("says why when the move couldn't be saved", async () => {
    serveApi((_url, init) => (init?.method === 'PATCH' ? { status: 409, body: { detail: 'This deal was deleted.' } } : undefined))
    const user = userEvent.setup()
    renderWithProviders(<StageControl deal={DEAL} />)
    await user.click(screen.getByRole('radio', { name: 'Lost' }))
    expect(await screen.findByText("Couldn't move Pilot project. This deal was deleted.")).toBeInTheDocument()
  })

  it('sends nothing when the stage the deal is already at is clicked', async () => {
    const fetch = serveApi(() => undefined)
    const user = userEvent.setup()
    renderWithProviders(<StageControl deal={DEAL} />)
    await user.click(screen.getByRole('radio', { name: 'Proposal' }))
    expect(fetch).not.toHaveBeenCalled()
  })

  it('moves the focus with the arrow keys, Home and End, and wraps round, without changing the stage', async () => {
    const fetch = serveApi(() => undefined)
    const user = userEvent.setup()
    renderWithProviders(<StageControl deal={DEAL} />)
    await user.tab()
    expect(screen.getByRole('radio', { name: 'Proposal' })).toHaveFocus()
    const steps: [string, string][] = [
      ['{ArrowRight}', 'Negotiation'],
      ['{ArrowDown}', 'Won'],
      ['{ArrowLeft}', 'Negotiation'],
      ['{ArrowUp}', 'Proposal'],
      ['{End}', 'Lost'],
      ['{ArrowRight}', 'New'],
      ['{ArrowLeft}', 'Lost'],
      ['{Home}', 'New'],
      ['a', 'New'],
    ]
    for (const [key, stage] of steps) {
      await user.keyboard(key)
      expect(screen.getByRole('radio', { name: stage })).toHaveFocus()
    }
    expect(screen.getByRole('radio', { name: 'New' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('radio', { name: 'Proposal' })).toBeChecked()
    expect(fetch).not.toHaveBeenCalled()
  })
})
