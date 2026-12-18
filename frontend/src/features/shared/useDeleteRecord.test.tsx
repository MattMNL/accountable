import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serveApi } from '../../test/fetch'
import { renderWithProviders } from '../../test/render'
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

function serveDeal() {
  return serveApi((url, init) => {
    if (url.endsWith('/api/deals/3/delete-impact')) return { body: { activities: 2 } }
    if (url.endsWith('/api/deals/3') && init?.method === 'DELETE') return { status: 204 }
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
})
