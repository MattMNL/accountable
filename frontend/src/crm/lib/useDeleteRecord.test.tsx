import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serveApi } from '../../test/fetch'
import { makeDeal } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { useDeal, useDeals } from '../deals/api'
import { useDeleteRecord } from './useDeleteRecord'

afterEach(() => vi.unstubAllGlobals())

function Harness({ onDeleted }: { onDeleted: (id: number) => void }) {
  const { ask, dialog } = useDeleteRecord('deal', onDeleted)
  return (
    <>
      <button type="button" onClick={() => ask({ id: 3, name: 'Support renewal' })}>
        Delete Support renewal
      </button>
      {dialog}
    </>
  )
}

/** A deal's page and the list of deals, as far as what they ask for goes. */
function OpenDeal() {
  useDeal(3)
  return null
}

function DealCount() {
  useDeals()
  return null
}

function serveDeal() {
  return serveApi((url, init) => {
    if (url === '/api/deals') return { body: [] }
    if (url.endsWith('/api/deals/3/delete-impact')) return { body: { activities: 2 } }
    if (url.endsWith('/api/deals/3')) return init?.method === 'DELETE' ? { status: 204 } : { body: makeDeal({ id: 3 }) }
    return undefined
  })
}

function deletes(fetch: ReturnType<typeof serveApi>) {
  return fetch.mock.calls.filter(([, init]) => init?.method === 'DELETE')
}

describe('useDeleteRecord', () => {
  it('asks first, with what goes with the record, then deletes it and says so (DEL-1)', async () => {
    const user = userEvent.setup()
    const fetch = serveDeal()
    const onDeleted = vi.fn()
    renderWithProviders(<Harness onDeleted={onDeleted} />)
    await user.click(screen.getByRole('button', { name: 'Delete Support renewal' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Support renewal?' })
    expect(await within(dialog).findByText('This also deletes its 2 activities.')).toBeInTheDocument()
    expect(within(dialog).getByText("You can't undo this.")).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Delete deal' }))
    expect(await screen.findByText('Deal deleted')).toBeInTheDocument()
    expect(onDeleted).toHaveBeenCalledWith(3)
    expect(deletes(fetch)).toHaveLength(1)
  })

  it('deletes nothing when the question is cancelled', async () => {
    const user = userEvent.setup()
    const fetch = serveDeal()
    const onDeleted = vi.fn()
    renderWithProviders(<Harness onDeleted={onDeleted} />)
    await user.click(screen.getByRole('button', { name: 'Delete Support renewal' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(deletes(fetch)).toHaveLength(0)
    expect(onDeleted).not.toHaveBeenCalled()
  })

  it("doesn't ask for the deleted record again while its page is still open", async () => {
    const user = userEvent.setup()
    const fetch = serveDeal()
    renderWithProviders(
      <>
        <OpenDeal />
        <DealCount />
        <Harness onDeleted={() => {}} />
      </>,
    )
    const asked = (url: string) => fetch.mock.calls.filter(([input, init]) => input === url && init?.method === 'GET').length
    await waitFor(() => expect(asked('/api/deals')).toBe(1))
    await user.click(screen.getByRole('button', { name: 'Delete Support renewal' }))
    await user.click(await screen.findByRole('button', { name: 'Delete deal' }))
    // The list is refreshed at the same moment as the record would be.
    await waitFor(() => expect(asked('/api/deals')).toBe(2))
    expect(asked('/api/deals/3')).toBe(1)
  })
})
