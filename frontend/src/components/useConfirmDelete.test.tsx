import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serveApi } from '../test/fetch'
import { renderWithProviders } from '../test/render'
import { useConfirmDelete } from './useConfirmDelete'

afterEach(() => vi.unstubAllGlobals())

type Impact = { invoices: number }
type Props = { refresh: () => Promise<void>; onDeleted: () => void }

function Harness({ refresh, onDeleted }: Props) {
  const { ask, dialog } = useConfirmDelete<Impact>('deal', {
    question: (name, impact) => ({
      title: `Remove ${name}?`,
      body: impact ? [`It takes ${impact.invoices} invoices with it.`] : null,
      confirm: 'Remove it',
      done: 'Removed',
    }),
    refresh,
    onDeleted,
  })
  return (
    <>
      <button type="button" onClick={() => ask({ id: 3, name: 'Support renewal' })}>
        Remove
      </button>
      {dialog}
    </>
  )
}

describe('useConfirmDelete', () => {
  it("asks in the area's own words, with its counts, then deletes, lets the page leave and refreshes, in that order", async () => {
    const user = userEvent.setup()
    const steps: string[] = []
    serveApi((url, init) => {
      if (url === '/api/deals/3/delete-impact') return { body: { invoices: 2 } }
      if (url !== '/api/deals/3' || init?.method !== 'DELETE') return undefined
      steps.push('deleted')
      return { status: 204 }
    })
    const refresh = async () => void steps.push('refreshed')
    renderWithProviders(<Harness refresh={refresh} onDeleted={() => steps.push('left')} />)
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Remove Support renewal?' })
    expect(await within(dialog).findByText('It takes 2 invoices with it.')).toBeInTheDocument()
    expect(steps).toEqual([])

    await user.click(within(dialog).getByRole('button', { name: 'Remove it' }))
    expect(await screen.findByText('Removed')).toBeInTheDocument()
    expect(steps).toEqual(['deleted', 'left', 'refreshed'])
  })
})
